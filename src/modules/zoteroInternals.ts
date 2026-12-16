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
 * Zotero 10 can show several collections at once (multi-selection), so a view
 * is a list of rows, and the global CollectionTreeCache of Zotero 7-9 became a
 * cache on each row. This module only supports the Zotero 10 structure.
 *
 * Verified against Zotero 10.0.10 (app/omni.ja):
 *  - xpcom/collectionTreeRow.js
 *      CollectionTreeRow(view, type, ref, …); row.view is the owning collection tree
 *      getSearchResults(asTempTable, { unfiltered }): runs getSearchObject().search()
 *        once into row._cachedResults, builds row._cachedTempTable from it lazily;
 *        `unfiltered` skips quick search/tags and the cache
 *      clearCache(): drops _cachedResults/_cachedTempTable/_cachedSearch
 *      getItems(), getTags() and CollectionTreeRow.getTagsAcrossRows() (Tag
 *        Selector) all go through getSearchResults
 *      isSearchMode(): true for quick search / tag filter (gray context rows,
 *        auto-expanded parents, Select All only selects matches)
 *  - collectionViewItemTree.js
 *      collectionTreeRows: the rows of the current view (getter)
 *      changeCollectionTreeRows(rows): called for every view switch, before the
 *        refresh; the pane calls it directly, changeCollectionTreeRow(row) is a
 *        wrapper around it. A quick switch away and back may never finish the
 *        intermediate refresh, so onRefresh alone can miss a view change.
 *      refresh: clears each row's cache, then merges row.getItems() of all rows
 *  - itemTree.js  refreshAndMaintainSelection(), onRefresh event binding
 *  - components/virtualized-table.js  header markup, see headerButtons.ts
 *  - data/item.js  getItemLastRead(): latest attachmentLastRead (unix seconds)
 */

interface SearchResultsOptions {
  unfiltered?: boolean;
}

export interface CollectionTreeRowLike {
  id: string;
  type: string;
  view?: unknown;
  _cachedResults?: number[] | null;
  isFeedsOrFeed?(): boolean;
  clearCache?(): void;
  getSearchObject(): Promise<{ search(): Promise<number[]> }>;
}

interface EventBinding {
  addListener(listener: () => void): void;
  removeListener(listener: () => void): void;
}

export interface ItemTreeLike {
  collectionTreeRows?: CollectionTreeRowLike[];
  changeCollectionTreeRows(rows: CollectionTreeRowLike[]): Promise<void>;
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

/** The rows the items list currently shows (several with multi-selection). */
export function getCurrentRows(pane: ZoteroPaneLike): CollectionTreeRowLike[] {
  return (pane.itemsView && pane.itemsView.collectionTreeRows) || [];
}

/** Re-runs the view's search, so a changed filter takes effect. */
export async function refreshItems(pane: ZoteroPaneLike): Promise<void> {
  if (!pane.itemsView) return;
  getCurrentRows(pane).forEach((row) => row.clearCache?.());
  await pane.itemsView.refreshAndMaintainSelection();
}

/**
 * Calls `listener` whenever this items tree is about to show another view.
 * Returns a function that removes the hook.
 */
export function onViewChange(
  view: ItemTreeLike,
  listener: (rows: CollectionTreeRowLike[]) => void,
): () => void {
  const target = view as any;
  const name = "changeCollectionTreeRows";
  const hadOwn = Object.prototype.hasOwnProperty.call(target, name);
  const original = target[name];
  const wrapped = function (
    this: ItemTreeLike,
    rows: CollectionTreeRowLike[],
    ...rest: unknown[]
  ) {
    try {
      listener(rows || []);
    } catch (e) {
      Zotero.logError(e as Error);
    }
    return original.call(this, rows, ...rest);
  };
  target[name] = wrapped;
  return () => {
    if (target[name] !== wrapped) return;
    if (hadOwn) target[name] = original;
    else delete target[name];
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
  rows: CollectionTreeRowLike[],
): Promise<Zotero.Item[]> {
  const ids = new Set<number>();
  for (const row of rows) {
    const search = await row.getSearchObject();
    for (const id of await search.search()) ids.add(id);
  }
  await Zotero.Items.getAsync([...ids]);
  const items = new Map<number, Zotero.Item>();
  for (const id of ids) {
    const top = getTopLevelItem(Zotero.Items.get(id));
    if (top) items.set(top.id, top);
  }
  return [...items.values()];
}

type Proto = {
  getSearchResults(
    this: CollectionTreeRowLike,
    asTempTable?: boolean,
    options?: SearchResultsOptions,
  ): any;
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
    async getSearchResults(
      asTempTable?: boolean,
      options: SearchResultsOptions = {},
    ) {
      const filter =
        state.enabled && !options?.unfiltered ? getFilter(this) : undefined;
      if (!filter) {
        return originals.getSearchResults.call(this, asTempTable, options);
      }
      // Retry if a concurrent refresh cleared the row's cache while we waited
      for (let attempt = 0; attempt < 3; attempt++) {
        const ids: number[] = await originals.getSearchResults.call(
          this,
          false,
          options,
        );
        if (!ids || this._cachedResults !== ids) continue;
        // Filter synchronously right after the search, before anyone builds
        // the temp table from the unfiltered list
        if (!filtered.has(ids)) {
          const kept = filterResultIDs(ids, filter);
          filtered.add(kept);
          this._cachedResults = kept;
        }
        return originals.getSearchResults.call(this, asTempTable, options);
      }
      return originals.getSearchResults.call(this, asTempTable, options);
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
