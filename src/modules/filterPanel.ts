import { config } from "../../package.json";
import { debugLog } from "../utils/debugLog";
import { getString } from "../utils/locale";

const PANEL_ID = `${config.addonRef}-panel`;
const HTML_NS = "http://www.w3.org/1999/xhtml";

/** Rendering thousands of checkboxes makes the panel sluggish; typing narrows it down. */
const MAX_RENDERED_VALUES = 300;

export interface ValueOption {
  /** Value used by the filter ("" for items without a value). */
  value: string;
  /** Text shown in the list. */
  label: string;
  /** Items in the current view with this value. */
  count: number;
  color?: string;
}

export type TagMode = "all" | "any";

export interface ValuesPanelSpec {
  kind: "values";
  load(): Promise<ValueOption[]>;
  selected(): Set<string>;
  onChange(next: Set<string>): Promise<void>;
  /** Only for tags: match all ticked tags, or any of them. */
  mode?: { get(): TagMode; set(mode: TagMode): Promise<void> };
}

export interface DateRange {
  /** Inclusive local dates, "YYYY-MM-DD". */
  from?: string;
  to?: string;
}

export interface DateRangePanelSpec {
  kind: "dateRange";
  presets: Array<{ label: string; range: DateRange }>;
  range(): DateRange;
  onChange(range: DateRange): Promise<void>;
}

export type PanelSpec = ValuesPanelSpec | DateRangePanelSpec;

/** One popup per main window, filled for whichever column header opened it. */
export class FilterPanel {
  private readonly doc: Document;
  private panel?: XULPopupElement;
  private body?: HTMLElement;
  private spec?: PanelSpec;
  private options: ValueOption[] = [];
  private searchText = "";
  private loadGeneration = 0;
  private openKey?: string;
  private openCount = 0;
  private anchor?: Element;
  private lastClosed = { key: undefined as string | undefined, at: 0 };

  constructor(win: Window) {
    this.doc = win.document;
  }

  mount(): void {
    this.doc.getElementById(PANEL_ID)?.remove();
    const panel = this.doc.createXULElement("panel") as XULPopupElement;
    panel.id = PANEL_ID;
    // animate=false like Zotero's lookup panel. With the fade animation the
    // panel can sit in "showing"/"hiding" for a long time when the window is
    // covered (Firefox throttles hidden windows).
    panel.setAttribute("type", "arrow");
    panel.setAttribute("animate", "false");
    panel.addEventListener("popupshown", () => {
      (panel.querySelector("input") as HTMLInputElement | null)?.focus();
    });
    panel.addEventListener("popuphidden", () => {
      debugLog(`popuphidden ${this.openKey}`);
      this.spec = undefined;
      this.lastClosed = { key: this.openKey, at: Date.now() };
      this.openKey = undefined;
      this.anchor?.removeAttribute("open");
      this.anchor = undefined;
    });

    this.body = this.html("div", "cf-panel");
    panel.append(this.body);
    (this.doc.querySelector("popupset") ?? this.doc.documentElement)!.append(
      panel,
    );
    this.panel = panel;
  }

  unmount(): void {
    this.panel?.hidePopup();
    this.panel?.remove();
    this.panel = undefined;
  }

  get isOpen(): boolean {
    return !!this.panel && this.panel.state !== "closed";
  }

  /** The key of the column whose filter is open, if any. */
  get openFor(): string | undefined {
    return this.isOpen ? this.openKey : undefined;
  }

  /**
   * Opens the panel for a column. Pressing the same column's button again
   * closes it: depending on the platform, that press either reaches us while
   * the panel is open, or first closes the panel as an outside click.
   */
  async toggle(key: string, anchor: Element, spec: PanelSpec): Promise<void> {
    if (!this.panel) return;
    debugLog(
      `toggle ${key} state=${this.panel.state} open=${this.openKey} lastClosed=${this.lastClosed.key}@${Date.now() - this.lastClosed.at}ms`,
    );
    if (this.openFor === key) {
      this.panel.hidePopup();
      return;
    }
    if (this.lastClosed.key === key && Date.now() - this.lastClosed.at < 100) {
      return;
    }
    // Switching columns: wait until popuphidden has reset the old column's state
    if (this.isOpen) await this.hide();
    this.openKey = key;
    this.spec = spec;
    this.searchText = "";
    this.options = [];
    if (spec.kind === "values") await this.loadValues();
    else this.render();
    debugLog(
      `openPopup ${key} spec=${spec === this.spec} anchorConnected=${anchor.isConnected}`,
    );
    // Which column the panel was last filled for; tests wait on these
    this.panel.setAttribute("column", key);
    this.panel.setAttribute("open-count", String(++this.openCount));
    // Firefox closes a panel whose anchor becomes invisible. The header icons
    // are only visible while the header is hovered, so without this the panel
    // closed as soon as the mouse moved from the icon into it. The stylesheet
    // keeps an [open] anchor visible.
    anchor.setAttribute("open", "true");
    this.anchor = anchor;
    this.panel.openPopup(anchor, "after_start", 0, 0, false, false);
    debugLog(`after openPopup ${key} state=${this.panel.state}`);
  }

  /** Called after the items list refreshes, so counts and ticks stay current. */
  async refresh(): Promise<void> {
    if (!this.isOpen || !this.spec) return;
    if (this.spec.kind === "values") await this.loadValues();
    else this.render();
  }

  close(): void {
    this.panel?.hidePopup();
  }

  private hide(): Promise<void> {
    const panel = this.panel;
    if (!panel || panel.state === "closed") return Promise.resolve();
    return new Promise((resolve) => {
      const done = () => {
        panel.removeEventListener("popuphidden", done);
        resolve();
      };
      panel.addEventListener("popuphidden", done);
      panel.hidePopup();
      // Don't hang if the event never comes (e.g. window closing)
      void Zotero.Promise.delay(500).then(done);
    });
  }

  private async loadValues() {
    const spec = this.spec;
    if (spec?.kind !== "values") return;
    const generation = ++this.loadGeneration;
    const options = await spec.load();
    // A newer load started while this one was waiting on the database
    if (generation !== this.loadGeneration || spec !== this.spec) return;
    this.options = options;
    this.render();
  }

  private render() {
    const body = this.body;
    const spec = this.spec;
    if (!body || !spec) return;
    const scrollTop =
      (body.querySelector(".cf-list") as HTMLElement | null)?.scrollTop ?? 0;
    // Rebuilding replaces the focused element; keyboard users must not lose
    // their place (a ticked value or the search box).
    const focused = this.doc.activeElement as HTMLElement | null;
    const focusedValue = body.contains(focused)
      ? focused?.dataset?.value
      : undefined;
    const searchFocused =
      body.contains(focused) && !!focused?.classList.contains("cf-search");
    body.replaceChildren();
    if (spec.kind === "values") this.renderValues(body, spec, focusedValue);
    else this.renderDateRange(body, spec);
    const list = body.querySelector(".cf-list") as HTMLElement | null;
    if (list) list.scrollTop = scrollTop;
    if (searchFocused) {
      (body.querySelector(".cf-search") as HTMLInputElement | null)?.focus();
    }
  }

  private renderValues(
    body: HTMLElement,
    spec: ValuesPanelSpec,
    focusedValue: string | undefined,
  ) {
    const selected = spec.selected();

    const search = this.html("input", "cf-search") as HTMLInputElement;
    search.type = "search";
    search.placeholder = getString("panel-search-placeholder");
    search.value = this.searchText;
    body.append(search);

    if (spec.mode) {
      const mode = spec.mode.get();
      const modes = this.html("div", "cf-modes");
      for (const value of ["all", "any"] as TagMode[]) {
        const label = this.html("label", "cf-mode");
        const radio = this.html("input") as HTMLInputElement;
        radio.type = "radio";
        radio.name = `${config.addonRef}-mode`;
        radio.checked = mode === value;
        radio.addEventListener("change", () => void spec.mode!.set(value));
        label.append(radio, getString(`panel-mode-${value}`));
        modes.append(label);
      }
      body.append(modes);
    }

    const list = this.html("div", "cf-list");
    // Attached first: focus() on an element outside the document does nothing
    body.append(list);
    this.renderValueList(list, spec, selected, focusedValue);
    // Typing only rebuilds the list, so the search box keeps focus and caret
    search.addEventListener("input", () => {
      this.searchText = search.value;
      this.renderValueList(list, spec, spec.selected(), undefined);
    });

    body.append(
      this.footer(
        selected.size
          ? getString("panel-selected", { args: { count: selected.size } })
          : "",
        selected.size > 0,
        () => spec.onChange(new Set()),
      ),
    );
  }

  private renderValueList(
    list: HTMLElement,
    spec: ValuesPanelSpec,
    selected: Set<string>,
    focusedValue: string | undefined,
  ) {
    const query = this.searchText.trim().toLocaleLowerCase();
    const matches = query
      ? this.options.filter((o) => o.label.toLocaleLowerCase().includes(query))
      : this.options;

    list.replaceChildren();
    for (const option of matches.slice(0, MAX_RENDERED_VALUES)) {
      const row = this.html("label", "cf-row");
      const checkbox = this.html("input") as HTMLInputElement;
      checkbox.type = "checkbox";
      checkbox.checked = selected.has(option.value);
      checkbox.dataset.value = option.value;
      checkbox.addEventListener("change", () => {
        const next = new Set(spec.selected());
        if (checkbox.checked) next.add(option.value);
        else next.delete(option.value);
        void spec.onChange(next);
      });
      row.append(checkbox);

      if (option.color) {
        const swatch = this.html("span", "cf-swatch");
        swatch.style.backgroundColor = option.color;
        row.append(swatch);
      }

      const name = this.html("span", "cf-name");
      name.textContent = option.label;
      name.title = option.label;
      if (!option.value) name.classList.add("cf-empty");
      const count = this.html("span", "cf-count");
      count.textContent = String(option.count);
      row.append(name, count);

      list.append(row);
      if (option.value === focusedValue) checkbox.focus();
    }

    const message = !this.options.length
      ? getString("panel-empty")
      : !matches.length
        ? getString("panel-no-match")
        : matches.length > MAX_RENDERED_VALUES
          ? getString("panel-truncated", {
              args: { shown: MAX_RENDERED_VALUES, total: matches.length },
            })
          : "";
    if (message) {
      const note = this.html("div", "cf-message");
      note.textContent = message;
      list.append(note);
    }
  }

  private renderDateRange(body: HTMLElement, spec: DateRangePanelSpec) {
    const range = spec.range();

    const presets = this.html("div", "cf-presets");
    for (const preset of spec.presets) {
      const button = this.html("button", "cf-preset") as HTMLButtonElement;
      button.textContent = preset.label;
      button.addEventListener("click", () => void spec.onChange(preset.range));
      presets.append(button);
    }
    body.append(presets);

    const inputs = this.html("div", "cf-range");
    for (const edge of ["from", "to"] as const) {
      const label = this.html("label", "cf-range-edge");
      const input = this.html("input") as HTMLInputElement;
      input.type = "date";
      input.value = range[edge] ?? "";
      input.addEventListener("change", () => {
        void spec.onChange({
          ...spec.range(),
          [edge]: input.value || undefined,
        });
      });
      label.append(getString(`panel-date-${edge}`), input);
      inputs.append(label);
    }
    body.append(inputs);

    body.append(
      this.footer("", !!(range.from || range.to), () => spec.onChange({})),
    );
  }

  private footer(text: string, canClear: boolean, clear: () => Promise<void>) {
    const footer = this.html("div", "cf-footer");
    const label = this.html("span", "cf-selected");
    label.textContent = text;
    const button = this.html("button", "cf-clear") as HTMLButtonElement;
    button.textContent = getString("panel-clear");
    button.disabled = !canClear;
    button.addEventListener("click", () => void clear());
    footer.append(label, button);
    return footer;
  }

  private html(tag: string, className?: string): HTMLElement {
    const element = this.doc.createElementNS(HTML_NS, tag) as HTMLElement;
    if (className) element.className = className;
    return element;
  }
}
