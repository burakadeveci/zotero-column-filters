import { getString } from "../utils/locale";

const HTML_NS = "http://www.w3.org/1999/xhtml";
/** Deliberately not a Zotero class name (Zotero queries .cell, .label, .resizer…). */
export const BUTTON_CLASS = "cf-header-button";

export interface HeaderButtonsOptions {
  isFilterable(dataKey: string): boolean;
  isActive(dataKey: string): boolean;
  onPress(dataKey: string, button: HTMLElement): void;
}

/**
 * Keeps a filter button in the header cell of every filterable column.
 *
 * The header is rendered by React (virtualized-table.js). React keeps foreign
 * children appended at the end of a cell, but creates a fresh cell when a
 * column is shown, so a MutationObserver re-adds missing buttons. Buttons are
 * never put inside span.label (React owns its text) and never prepended (the
 * first column's padding rule targets :first-child).
 */
export class HeaderButtons {
  private readonly root: HTMLElement;
  private readonly options: HeaderButtonsOptions;
  private header?: HTMLElement;
  private rootObserver?: MutationObserver;
  private headerObserver?: MutationObserver;
  private readonly MutationObserver: typeof MutationObserver;

  constructor(
    win: Window,
    itemsTreeRoot: HTMLElement,
    options: HeaderButtonsOptions,
  ) {
    this.root = itemsTreeRoot;
    this.options = options;
    // The plugin sandbox has no DOM globals; use the window's constructor
    this.MutationObserver = (win as any).MutationObserver;
  }

  mount(): void {
    // The table (and its header) may not exist yet, or be remounted later
    this.rootObserver = new this.MutationObserver(() => this.attachToHeader());
    this.rootObserver.observe(this.root, { childList: true, subtree: false });
    this.attachToHeader();
  }

  unmount(): void {
    this.rootObserver?.disconnect();
    this.headerObserver?.disconnect();
    this.root
      .querySelectorAll(`.${BUTTON_CLASS}`)
      .forEach((button: Element) => button.remove());
  }

  /** Re-reads active state for all buttons (after a filter change). */
  update(): void {
    this.attachToHeader();
  }

  private attachToHeader() {
    const header = this.root.querySelector(
      ".virtualized-table-header",
    ) as HTMLElement | null;
    if (header !== this.header) {
      this.headerObserver?.disconnect();
      this.header = header ?? undefined;
      if (header) {
        this.headerObserver = new this.MutationObserver(() => this.sync());
        // childList only: rows live outside the header, so scrolling is quiet
        this.headerObserver.observe(header, { childList: true, subtree: true });
      }
    }
    this.sync();
  }

  private sync() {
    const header = this.header;
    if (!header?.isConnected) return;
    for (const cell of Array.from(header.children) as HTMLElement[]) {
      if (!cell.classList.contains("cell")) continue;
      const dataKey = this.dataKeyOf(cell);
      let button = cell.querySelector(
        `:scope > .${BUTTON_CLASS}`,
      ) as HTMLElement | null;

      if (!dataKey || !this.options.isFilterable(dataKey)) {
        button?.remove();
        continue;
      }
      if (!button) {
        button = this.createButton(cell);
        cell.append(button);
      }
      button.dataset.dataKey = dataKey;
      const active = this.options.isActive(dataKey);
      if (button.hasAttribute("active") !== active) {
        button.toggleAttribute("active", active);
      }
      const tooltip = getString(
        active ? "header-filter-tooltip-active" : "header-filter-tooltip",
      );
      if (button.title !== tooltip) button.title = tooltip;
    }
  }

  /** Header cells carry their column's dataKey as a class (virtualized-table.js). */
  private dataKeyOf(cell: HTMLElement): string | undefined {
    return (Array.from(cell.classList) as string[]).find((c) =>
      this.options.isFilterable(c),
    );
  }

  private createButton(cell: HTMLElement): HTMLElement {
    const button = cell.ownerDocument!.createElementNS(
      HTML_NS,
      "span",
    ) as HTMLElement;
    button.className = BUTTON_CLASS;
    button.setAttribute("role", "button");

    // mousedown on a header cell starts a column drag and mouseup sorts; the
    // header's React handlers only listen in the bubble phase at the tree root,
    // so stopping propagation here is enough.
    button.addEventListener("mousedown", (e) => {
      e.stopPropagation();
      e.preventDefault();
      if ((e as MouseEvent).button === 0) {
        this.options.onPress(button.dataset.dataKey!, button);
      }
    });
    for (const type of ["mouseup", "click", "dblclick"]) {
      button.addEventListener(type, (e: Event) => e.stopPropagation());
    }
    return button;
  }
}
