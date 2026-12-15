/**
 * Everything that relies on Zotero internals rather than a public plugin API.
 * If a Zotero update breaks the plugin, start looking here.
 *
 * How filtering works: Zotero runs the view's search as usual (collection,
 * quick search, Tag Selector). We wrap CollectionTreeRow.getSearchResults and
 * drop the result IDs whose top-level item fails the column filters, before
 * anything reads them. The items list and the Tag Selector both read that
 * cached result, so both follow the filter.
 *
 * Why not add search conditions instead: several columns have no matching
 * condition (firstCreator), a broken one ("lastRead" isBefore never matches and
 * tests attachments) or one that also matches child items (dates, tags). Values
 * computed in JS match exactly what the column shows.
 *
 * Verified against Zotero 9.0.6 (app/omni.ja):
 *  - xpcom/collectionTreeRow.js
 *      CollectionTreeRow(view, type, ref, …); row.view is the owning collection tree
 *      getSearchResults(asTempTable): runs getSearchObject().search() into
 *        CollectionTreeCache.lastResults, builds lastTempTable from lastResults lazily
 *      getItems() and getTags() (Tag Selector) both go through getSearchResults
 *      isSearchMode(): true for quick search / tag filter (gray context rows,
 *        auto-expanded parents, Select All only selects matches)
 *  - itemTree.js
 *      refresh() clears CollectionTreeCache, then calls collectionTreeRow.getItems()
 *      refreshAndMaintainSelection(), onRefresh event binding
 *      changeCollectionTreeRow(row): called synchronously for every view switch,
 *        before the refresh. A quick switch away and back may never finish the
 *        intermediate refresh, so onRefresh alone can miss a view change.
 *  - components/virtualized-table.js  header markup, see headerButtons.ts
 *  - data/item.js  getItemLastRead(): latest attachmentLastRead (unix seconds)
 */

export interface CollectionTreeRowLike {
  id: string;
  type: string;
  view?: unknown;
  isFeedsOrFeed?(): boolean;
  getSearchObject(): Promise<{ search(): Promise<number[]> }>;
}

interface EventBinding {
  addListener(listener: () => void): void;
  removeListener(listener: () => void): void;
}

export interface ItemTreeLike {
  collectionTreeRow?: CollectionTreeRowLike;
  changeCollectionTreeRow(row: CollectionTreeRowLike): Promise<void>;
  refreshAndMaintainSelection(): Promise<void>;
  onRefresh: EventBinding;
}

export interface ZoteroPaneLike {
  itemsView: ItemTreeLike | false;
  collectionsView: unknown;
}

export type ItemPredicate = (item: Zotero.Item) => boolean;

export function getPane(win: Window): ZoteroPaneLike | undefined {
  return (win as any).ZoteroPane as ZoteroPaneLike | undefined;
}

export function getItemsTreeRoot(win: Window): HTMLElement | null {
  return win.document.getElementById("zotero-items-tree") as HTMLElement | null;
}

export function getCurrentRow(
  pane: ZoteroPaneLike,
): CollectionTreeRowLike | undefined {
  return (pane.itemsView && pane.itemsView.collectionTreeRow) || undefined;
}

/** Re-runs the view's search, so a changed filter takes effect. */
export async function refreshItems(pane: ZoteroPaneLike): Promise<void> {
  if (!pane.itemsView) return;
  (Zotero as any).CollectionTreeCache.clear();
  await pane.itemsView.refreshAndMaintainSelection();
}

/**
 * Calls `listener` whenever this items tree is about to show another view.
 * Returns a function that removes the hook.
 */
export function onViewChange(
  view: ItemTreeLike,
  listener: (row: CollectionTreeRowLike | undefined) => void,
): () => void {
  const target = view as any;
  const hadOwn = Object.prototype.hasOwnProperty.call(
    target,
    "changeCollectionTreeRow",
  );
  const original = target.changeCollectionTreeRow;
  const wrapped = function (this: ItemTreeLike, row: CollectionTreeRowLike) {
    try {
      listener(row);
    } catch (e) {
      Zotero.logError(e as Error);
    }
    return original.call(this, row);
  };
  target.changeCollectionTreeRow = wrapped;
  return () => {
    if (target.changeCollectionTreeRow !== wrapped) return;
    if (hadOwn) target.changeCollectionTreeRow = original;
    else delete target.changeCollectionTreeRow;
  };
}

/** Attachments, notes and annotations are filtered by their top-level item. */
export function getTopLevelItem(
  item: Zotero.Item | false | undefined,
): Zotero.Item | undefined {
  while (item && item.parentItemID) {
    item = Zotero.Items.get(item.parentItemID);
  }
  return item || undefined;
}

/**
 * Top-level items of the view as Zotero shows it without our filters (quick
 * search and Tag Selector still apply). Used to list the values a column
 * can be filtered by.
 */
export async function getUnfilteredItems(
  row: CollectionTreeRowLike,
): Promise<Zotero.Item[]> {
  const search = await row.getSearchObject();
  const ids = await search.search();
  await Zotero.Items.getAsync(ids);
  const items = new Map<number, Zotero.Item>();
  for (const id of ids) {
    const top = getTopLevelItem(Zotero.Items.get(id));
    if (top) items.set(top.id, top);
  }
  return [...items.values()];
}

type Proto = {
  getSearchResults(this: CollectionTreeRowLike, asTempTable?: boolean): any;
  isSearchMode(this: CollectionTreeRowLike): boolean;
};

let patch:
  | {
      proto: Proto;
      originals: Proto;
      patched: Proto;
      state: { enabled: boolean };
    }
  | undefined;

/**
 * Installs the result filter. `getFilter(row)` returns a predicate for rows
 * that currently have column filters, or undefined.
 */
export function installResultsFilter(
  getFilter: (row: CollectionTreeRowLike) => ItemPredicate | undefined,
): void {
  if (patch) return;
  const proto = (Zotero as any).CollectionTreeRow.prototype as Proto;
  const originals: Proto = {
    getSearchResults: proto.getSearchResults,
    isSearchMode: proto.isSearchMode,
  };
  const filtered = new WeakSet<number[]>();
  const state = { enabled: true };

  const patched: Proto = {
    async getSearchResults(asTempTable?: boolean) {
      const filter = state.enabled ? getFilter(this) : undefined;
      if (!filter) return originals.getSearchResults.call(this, asTempTable);

      const cache = (Zotero as any).CollectionTreeCache;
      // Retry if a concurrent refresh cleared the cache while we waited
      for (let attempt = 0; attempt < 3; attempt++) {
        await originals.getSearchResults.call(this, false);
        const ids: number[] | null = cache.lastResults;
        if (!ids || cache.lastTreeRow?.id !== this.id) continue;
        // Filter synchronously right after the search, before anyone builds
        // lastTempTable from the unfiltered list
        if (!filtered.has(ids)) {
          const kept = filterResultIDs(ids, filter);
          filtered.add(kept);
          cache.lastResults = kept;
        }
        return originals.getSearchResults.call(this, asTempTable);
      }
      return originals.getSearchResults.call(this, asTempTable);
    },
    isSearchMode() {
      return (
        (state.enabled && !!getFilter(this)) ||
        originals.isSearchMode.call(this)
      );
    },
  };

  proto.getSearchResults = patched.getSearchResults;
  proto.isSearchMode = patched.isSearchMode;
  patch = { proto, originals, patched, state };
}

export function uninstallResultsFilter(): void {
  if (!patch) return;
  const { proto, originals, patched } = patch;
  // If another plugin wrapped these after us, restoring would drop its wrapper,
  // so leave ours in place as a pass-through instead.
  for (const name of ["getSearchResults", "isSearchMode"] as const) {
    if (proto[name] === patched[name]) {
      (proto as any)[name] = originals[name];
    }
  }
  patch.state.enabled = false;
  patch = undefined;
}

function filterResultIDs(ids: number[], filter: ItemPredicate): number[] {
  const verdicts = new Map<number, boolean>();
  return ids.filter((id) => {
    const top = getTopLevelItem(Zotero.Items.get(id));
    // Not loaded yet (e.g. mid-sync): keep it, like Zotero would
    if (!top) return true;
    let keep = verdicts.get(top.id);
    if (keep === undefined) {
      try {
        keep = filter(top);
      } catch (e) {
        Zotero.logError(e as Error);
        keep = true;
      }
      verdicts.set(top.id, keep);
    }
    return keep;
  });
}
