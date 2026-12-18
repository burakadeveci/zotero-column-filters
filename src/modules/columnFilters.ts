import { config } from "../../package.json";
import {
  type ColumnFilter,
  datePresets,
  getColumnDef,
  matches,
  valueOptions,
} from "./columns";
import { debugLog } from "../utils/debugLog";
import { FilterPanel, type PanelSpec, type TagMode } from "./filterPanel";
import { HeaderButtons } from "./headerButtons";
import {
  type CollectionTreeRowLike,
  getCurrentRows,
  getItemsTreeRoot,
  getPane,
  getUnfilteredItems,
  installResultsFilter,
  type ItemPredicate,
  onViewChange,
  refreshItems,
  uninstallResultsFilter,
  type ZoteroPaneLike,
} from "./zoteroInternals";

const STYLESHEET_ID = `${config.addonRef}-stylesheet`;

const controllers = new Map<Window, ColumnFilters>();

export function installFiltering(): void {
  installResultsFilter((row) => {
    for (const controller of controllers.values()) {
      const predicate = controller.predicateFor(row);
      if (predicate) return predicate;
    }
    return undefined;
  });
}

export async function uninstallFiltering(): Promise<void> {
  const filtered = [...controllers.values()].filter((c) => c.hasFilters);
  [...controllers.keys()].forEach((win) => unmountColumnFilters(win));
  uninstallResultsFilter();
  // Show the unfiltered lists again now that the plugin is gone
  await Promise.all(filtered.map((c) => c.refresh()));
}

export async function mountColumnFilters(win: Window): Promise<void> {
  if (controllers.has(win)) return;
  const pane = await waitForItemsView(win);
  const root = getItemsTreeRoot(win);
  if (!pane || !root) {
    ztoolkit.log("Items view not ready, column filters not added");
    return;
  }
  const controller = new ColumnFilters(win, pane, root);
  controller.mount();
  controllers.set(win, controller);
}

export function unmountColumnFilters(win: Window): void {
  controllers.get(win)?.unmount();
  controllers.delete(win);
}

/** A newly opened main window builds its items tree asynchronously. */
async function waitForItemsView(win: Window) {
  for (let i = 0; i < 100; i++) {
    const pane = getPane(win);
    if (pane?.itemsView) return pane;
    await Zotero.Promise.delay(100);
  }
  return undefined;
}

/** The rows of a view as one key; the order of the rows doesn't matter. */
function viewKey(rows: CollectionTreeRowLike[]): string | undefined {
  return rows.length
    ? rows
        .map((row) => row.id)
        .sort()
        .join(",")
    : undefined;
}

/**
 * Column filters of one main window. Filters belong to the view they were set
 * in: one collection, or several selected together (Zotero 10).
 */
class ColumnFilters {
  private readonly win: Window;
  private readonly pane: ZoteroPaneLike;
  private readonly panel: FilterPanel;
  private readonly header: HeaderButtons;
  private filters = new Map<string, ColumnFilter>();
  private viewKey?: string;
  private viewRowIds = new Set<string>();
  /** Tags column: "all ticked tags" or "any of them", kept while no tag is ticked. */
  private tagMode: TagMode = "all";
  private readonly onItemsRefresh = () => this.handleItemsRefresh();
  private stopWatchingViews?: () => void;

  constructor(win: Window, pane: ZoteroPaneLike, root: HTMLElement) {
    this.win = win;
    this.pane = pane;
    this.panel = new FilterPanel(win);
    this.header = new HeaderButtons(win, root, {
      isFilterable: (dataKey) => !!getColumnDef(dataKey),
      isActive: (dataKey) => this.filters.has(dataKey),
      onPress: (dataKey, button) =>
        void this.openPanel(dataKey, button).catch((e) => {
          debugLog(`openPanel ${dataKey} failed: ${e}`);
          Zotero.logError(e);
        }),
    });
  }

  get hasFilters(): boolean {
    return this.filters.size > 0;
  }

  mount(): void {
    const doc = this.win.document;
    doc.getElementById(STYLESHEET_ID)?.remove();
    const link = doc.createElementNS("http://www.w3.org/1999/xhtml", "link");
    link.id = STYLESHEET_ID;
    link.setAttribute("rel", "stylesheet");
    link.setAttribute(
      "href",
      `chrome://${config.addonRef}/content/filters.css`,
    );
    doc.documentElement!.append(link);

    this.panel.mount();
    this.header.mount();
    this.setView(getCurrentRows(this.pane));
    if (this.pane.itemsView) {
      this.pane.itemsView.onRefresh.addListener(this.onItemsRefresh);
      this.stopWatchingViews = onViewChange(this.pane.itemsView, (rows) =>
        this.handleViewChange(rows),
      );
    }
  }

  unmount(): void {
    this.filters.clear();
    this.stopWatchingViews?.();
    if (this.pane.itemsView) {
      this.pane.itemsView.onRefresh.removeListener(this.onItemsRefresh);
    }
    this.header.unmount();
    this.panel.unmount();
    this.win.document.getElementById(STYLESHEET_ID)?.remove();
  }

  refresh(): Promise<void> {
    return refreshItems(this.pane);
  }

  /** Predicate for the result filter, only for this window's current view. */
  predicateFor(row: CollectionTreeRowLike): ItemPredicate | undefined {
    if (!this.filters.size || row.view !== this.pane.collectionsView) {
      return undefined;
    }
    if (!this.viewRowIds.has(row.id) || row.isFeedsOrFeed?.()) {
      return undefined;
    }
    // Only filters on columns that still exist count. Otherwise the view
    // would stay in search mode, with every parent expanded, for nothing.
    if (!this.activeFilters().length) return undefined;
    return this.predicate();
  }

  private activeFilters(exceptDataKey?: string) {
    return [...this.filters].flatMap(([dataKey, filter]) => {
      const def = dataKey === exceptDataKey ? undefined : getColumnDef(dataKey);
      return def ? [{ def, filter }] : [];
    });
  }

  private predicate(exceptDataKey?: string): ItemPredicate {
    const active = this.activeFilters(exceptDataKey);
    return (item) =>
      active.every(({ def, filter }) => matches(def, filter, item));
  }

  private async setFilter(dataKey: string, filter: ColumnFilter | undefined) {
    if (filter) this.filters.set(dataKey, filter);
    else this.filters.delete(dataKey);
    debugLog(
      `setFilter ${dataKey} -> [${[...this.filters.keys()]}] view=${this.viewKey}`,
    );
    await this.refresh();
  }

  /**
   * Like the quick search and Tag Selector, filters don't follow you to another
   * collection. Runs before the new view is searched.
   */
  private handleViewChange(rows: CollectionTreeRowLike[]) {
    const next = viewKey(rows);
    debugLog(
      `view change ${this.viewKey} -> ${next} filters=[${[...this.filters.keys()]}]`,
    );
    if (next === this.viewKey) return;
    this.setView(rows);
    this.filters.clear();
    this.panel.close();
    this.header.update();
  }

  private setView(rows: CollectionTreeRowLike[]) {
    this.viewKey = viewKey(rows);
    this.viewRowIds = new Set(rows.map((row) => row.id));
  }

  /** After every items list refresh: filter change, view change, item edits. */
  private handleItemsRefresh() {
    debugLog(
      `refresh view=${viewKey(getCurrentRows(this.pane))} filters=[${[...this.filters.keys()]}]`,
    );
    // A plugin column (Tags Column) was removed: forget its filter, so that
    // installing the plugin again doesn't silently filter the list.
    for (const dataKey of [...this.filters.keys()]) {
      if (!getColumnDef(dataKey)) this.filters.delete(dataKey);
    }
    this.header.update();
    void this.panel.refresh();
  }

  private async openPanel(dataKey: string, button: HTMLElement) {
    debugLog(`openPanel ${dataKey} panel=${this.panel.openFor}`);
    const def = getColumnDef(dataKey);
    if (!def) return;

    let spec: PanelSpec;
    if (def.kind === "dates") {
      spec = {
        kind: "dateRange",
        presets: datePresets(def),
        range: () => {
          const f = this.filters.get(dataKey);
          return f?.kind === "dates" ? { from: f.from, to: f.to } : {};
        },
        onChange: (range) =>
          this.setFilter(
            dataKey,
            range.from || range.to ? { kind: "dates", ...range } : undefined,
          ),
      };
    } else {
      const selected = () => {
        const f = this.filters.get(dataKey);
        return f && f.kind !== "dates" ? f.values : new Set<string>();
      };
      const mode = () => {
        const f = this.filters.get(dataKey);
        return f?.kind === "tags" ? f.mode : this.tagMode;
      };
      spec = {
        kind: "values",
        selected,
        load: async () => {
          const rows = getCurrentRows(this.pane);
          if (!rows.length) return [];
          // Excel-style: values left by the other columns' filters
          const others = this.predicate(dataKey);
          const items = (await getUnfilteredItems(rows)).filter(others);
          return valueOptions(def, items, selected());
        },
        onChange: (values) =>
          this.setFilter(
            dataKey,
            !values.size
              ? undefined
              : def.kind === "tags"
                ? { kind: "tags", values, mode: mode() }
                : { kind: "values", values },
          ),
        mode:
          def.kind === "tags"
            ? {
                get: mode,
                set: async (next) => {
                  this.tagMode = next;
                  if (selected().size) {
                    await this.setFilter(dataKey, {
                      kind: "tags",
                      values: selected(),
                      mode: next,
                    });
                  }
                },
              }
            : undefined,
      };
    }
    await this.panel.toggle(dataKey, button, spec);
  }
}
