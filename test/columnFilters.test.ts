import { assert } from "chai";
import { config } from "../package.json";

// Tests run in a separate bundle, so they talk to the plugin only through the
// DOM, like a user would.
const PANEL_ID = `${config.addonRef}-panel`;
const TAGS_COLUMN_PLUGIN_ID = "tags-column@burakadeveci.github.io";

describe("column filters", function () {
  this.timeout(30000);

  let win: _ZoteroTypes.MainWindow;
  let doc: Document;
  let pane: any;
  let view: any;
  let collection: Zotero.Collection;
  let collection2: Zotero.Collection;
  let itemA: Zotero.Item;
  let noteA: Zotero.Item;

  const panel = () => doc.getElementById(PANEL_ID) as XULPopupElement;
  const header = () =>
    doc.querySelector("#zotero-items-tree .virtualized-table-header")!;
  const headerCell = (dataKey: string) =>
    (Array.from(header().children) as HTMLElement[]).find((cell) =>
      cell.classList.contains(dataKey),
    );
  const headerButton = (dataKey: string) =>
    headerCell(dataKey)?.querySelector(":scope > .cf-header-button") as
      HTMLElement | null | undefined;

  /** Titles of the top-level item rows, sorted. */
  const titles = () => {
    const result: string[] = [];
    for (let i = 0; i < view.rowCount; i++) {
      const row = view.getRow(i);
      // Skip the section header rows Zotero 10 adds to a multi-selection
      if (row.level === 0 && row.isObjectRow) {
        result.push(row.ref.getField("title"));
      }
    }
    return result.sort().join(",");
  };

  const checkbox = (value: string) =>
    panel().querySelector(
      `input[type=checkbox][data-value="${value}"]`,
    ) as HTMLInputElement | null;
  const listedValues = () =>
    (
      Array.from(
        panel().querySelectorAll("input[type=checkbox]"),
      ) as HTMLInputElement[]
    ).map((c) => c.dataset.value);

  async function waitFor(
    condition: () => boolean,
    what: string | (() => string),
    timeout = 5000,
  ) {
    const start = Date.now();
    while (!condition()) {
      // assert.fail: the scaffold reporter shows a plain Error's message as "undefined"
      if (Date.now() - start > timeout)
        assert.fail(
          `Timed out waiting for ${typeof what === "string" ? what : what()}`,
        );
      await Zotero.Promise.delay(50);
    }
  }

  const diagnostics = () => {
    const active = (
      Array.from(
        header().querySelectorAll(".cf-header-button[active]"),
      ) as HTMLElement[]
    ).map((b) => b.dataset.dataKey);
    // @ts-expect-error - Plugin instance is not typed
    const log: string[] = Zotero[config.addonInstance].data.debugLog ?? [];
    const rows = (view.collectionTreeRows ?? []).map((r: any) => r.id);
    return `view=${rows} panel=${panel()?.state} active=[${active}] LOG: ${log.slice(-14).join(" || ")}`;
  };

  const waitForTitles = (expected: string) =>
    waitFor(
      () => titles() === expected,
      () => `rows "${expected}" (got "${titles()}") ${diagnostics()}`,
    );

  async function showColumn(dataKey: string) {
    const index = () =>
      (view.tree._getColumns() as any[]).findIndex(
        (c) => c.dataKey === dataKey,
      );
    // Newly registered plugin columns arrive through an async notifier refresh
    await waitFor(() => index() !== -1, `column ${dataKey}`);
    if (view.tree._getColumns()[index()].hidden) {
      view.tree._columns.toggleHidden(index());
    }
    await waitFor(() => !!headerButton(dataKey), `filter button on ${dataKey}`);
  }

  async function openFilter(dataKey: string) {
    await showColumn(dataKey);
    const opened = () => Number(panel().getAttribute("open-count") ?? 0);
    const before = opened();
    headerButton(dataKey)!.dispatchEvent(
      new win.MouseEvent("mousedown", { button: 0, bubbles: true }),
    );
    // Wait for the panel to be filled for this column. Whether it is visible
    // depends on the window; tests that care check panel().state themselves.
    await waitFor(
      () => opened() > before && panel().getAttribute("column") === dataKey,
      () => `filter panel for ${dataKey} ${diagnostics()}`,
    );
  }

  /** Switches the view and waits until the items list shows it. */
  async function selectView(rowId: string, expected: string) {
    if (rowId.startsWith("C")) {
      await pane.collectionsView.selectCollection(collection.id);
    } else {
      await pane.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
    }
    // Selection changes are handled asynchronously
    await waitFor(
      () =>
        view.collectionTreeRows?.length === 1 &&
        view.collectionTreeRows[0].id === rowId,
      () => `view ${rowId} ${diagnostics()}`,
    );
    await waitForTitles(expected);
  }

  async function reopenFilter(dataKey: string) {
    panel().hidePopup();
    await waitFor(() => panel().state === "closed", "panel to close");
    await Zotero.Promise.delay(150); // past the panel's "just closed" guard
    await openFilter(dataKey);
  }

  async function tick(value: string) {
    await waitFor(() => !!checkbox(value), `value "${value}" in the panel`);
    checkbox(value)!.click();
  }

  async function createItem(
    type: _ZoteroTypes.Item.ItemType,
    fields: Record<string, string>,
    creator: string | undefined,
    tags: string[],
  ) {
    const item = new Zotero.Item(type);
    for (const [name, value] of Object.entries(fields)) {
      item.setField(name as any, value);
    }
    if (creator) {
      item.setCreators([
        { firstName: "A.", lastName: creator, creatorType: "author" },
      ]);
    }
    tags.forEach((tag) => item.addTag(tag));
    await item.saveTx();
    return item;
  }

  before(async function () {
    win = Zotero.getMainWindow();
    doc = win.document;
    pane = (win as any).ZoteroPane;
    view = pane.itemsView;

    collection = new Zotero.Collection();
    collection.name = "Column Filters test";
    await collection.saveTx();
    collection2 = new Zotero.Collection();
    collection2.name = "Column Filters test 2";
    await collection2.saveTx();

    itemA = await createItem(
      "journalArticle",
      {
        title: "A",
        publicationTitle: "Caries Research",
        language: "en",
        date: "2021-03-15",
      },
      "Smith",
      ["caries", "qlf"],
    );
    itemA.setCollections([collection.key]);
    await itemA.saveTx();

    noteA = new Zotero.Item("note");
    noteA.parentID = itemA.id;
    noteA.setNote("child note");
    await noteA.saveTx();

    const itemB = await createItem(
      "journalArticle",
      {
        title: "B",
        publicationTitle: "Journal of Dentistry",
        language: "tr",
        date: "2019",
      },
      "Yılmaz",
      ["composite"],
    );
    itemB.setCollections([collection2.key]);
    await itemB.saveTx();
    await createItem("book", { title: "C" }, "Smith", []);

    await pane.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
    await waitForTitles("A,B,C");
  });

  afterEach(async function () {
    panel()?.hidePopup();
    await waitFor(() => panel().state === "closed", "panel to close");
    // Switching views clears all filters (tested below)
    await selectView(`C${collection.id}`, "A");
    await selectView(`L${Zotero.Libraries.userLibraryID}`, "A,B,C");
    // Past the panel's "just closed" guard
    await Zotero.Promise.delay(150);
  });

  it("adds filter buttons to filterable columns only", async function () {
    await showColumn("firstCreator");
    assert.exists(headerButton("firstCreator"));
    assert.notExists(headerButton("title"));
  });

  it("opening a filter neither sorts nor drags the column", async function () {
    const sortField = view.getSortField();
    const sortDirection = view.getSortDirection();
    await openFilter("publicationTitle");
    const button = headerButton("publicationTitle")!;
    for (const type of ["mouseup", "click"]) {
      button.dispatchEvent(
        new win.MouseEvent(type, { button: 0, bubbles: true }),
      );
    }
    await Zotero.Promise.delay(600); // past the column drag delay (500ms)
    assert.equal(view.getSortField(), sortField);
    assert.equal(view.getSortDirection(), sortDirection);
    assert.isFalse(
      headerCell("publicationTitle")!.classList.contains("dragging"),
    );
  });

  it("keeps the panel open when the mouse leaves the header", async function () {
    // Reported bug: the icon is only visible while the header is hovered; moving
    // the mouse from the icon to the panel hid the icon (the panel's anchor) and
    // Firefox closed the panel. Simulate the hover with a pseudo-class lock.
    const inspector =
      (win as any).InspectorUtils ?? (globalThis as any).InspectorUtils;
    const headerElement = header();
    inspector.addPseudoClassLock(headerElement, ":hover");
    try {
      await openFilter("publicationTitle");
      await waitFor(
        () => panel().state === "open",
        () => `panel open (state ${panel().state})`,
        10000,
      );
      // Control: while the header is hovered the panel must stay open,
      // otherwise this environment closes popups for another reason
      await Zotero.Promise.delay(1500);
      assert.equal(
        panel().state,
        "open",
        `control failed: panel closed while hovered ${diagnostics()}`,
      );
    } finally {
      // The mouse moves from the icon down into the panel
      inspector.removePseudoClassLock(headerElement, ":hover");
    }
    // Windows in the background repaint slowly; give layout time to catch up
    await Zotero.Promise.delay(3000);
    assert.equal(
      panel().state,
      "open",
      `panel closed after the header lost hover ${diagnostics()}`,
    );
    assert.equal(
      win.getComputedStyle(headerButton("publicationTitle")!).visibility,
      "visible",
    );

    // Values can be picked one after another: each pick refreshes the list and
    // re-renders the header, and the panel has to survive that
    await tick("Caries Research");
    await waitForTitles("A");
    await Zotero.Promise.delay(1500);
    assert.equal(
      panel().state,
      "open",
      `panel closed after a pick ${diagnostics()}`,
    );
    await tick("Journal of Dentistry");
    await waitForTitles("A,B");
    await Zotero.Promise.delay(1500);
    assert.equal(
      panel().state,
      "open",
      `panel closed after a pick ${diagnostics()}`,
    );
    assert.isTrue(checkbox("Caries Research")!.checked);
    assert.isTrue(checkbox("Journal of Dentistry")!.checked);
  });

  it("filters by ticked values (any of them) and shows counts", async function () {
    await openFilter("publicationTitle");
    await waitFor(() => listedValues().length === 3, "3 values");
    assert.sameMembers(listedValues(), [
      "Caries Research",
      "Journal of Dentistry",
      "",
    ]);
    const count = (value: string) =>
      checkbox(value)!.parentElement!.querySelector(".cf-count")!.textContent;
    assert.equal(count("Caries Research"), "1");
    assert.equal(count(""), "1");

    await tick("Caries Research");
    await waitForTitles("A");
    assert.isTrue(headerButton("publicationTitle")!.hasAttribute("active"));

    await tick("Journal of Dentistry");
    await waitForTitles("A,B");
    // A freshly rendered panel
    await reopenFilter("publicationTitle");
    const clear = () => panel().querySelector(".cf-clear") as HTMLButtonElement;
    await waitFor(() => !clear().disabled, "Clear enabled");
    clear().click();
    await waitForTitles("A,B,C");
    assert.isFalse(headerButton("publicationTitle")!.hasAttribute("active"));
  });

  it("combines columns and lists only values left by other filters", async function () {
    await openFilter("language");
    await tick("en");
    await waitForTitles("A");

    await openFilter("publicationTitle");
    await waitFor(
      () => listedValues().join() === "Caries Research",
      () => `only "Caries Research" listed (got ${listedValues().join()})`,
    );
  });

  it("filters creators by what the Creator column shows", async function () {
    await openFilter("firstCreator");
    await tick("Smith");
    await waitForTitles("A,C");
  });

  it("filters dates by range; a year-only date covers its whole year", async function () {
    await openFilter("date");
    const dateInputs = () =>
      Array.from(
        panel().querySelectorAll("input[type=date]"),
      ) as HTMLInputElement[];
    const setDate = async (index: number, value: string) => {
      await waitFor(() => dateInputs().length === 2, "date inputs");
      const input = dateInputs()[index];
      input.value = value;
      input.dispatchEvent(new win.Event("change", { bubbles: true }));
    };

    await setDate(0, "2019-06-01");
    await waitForTitles("A,B");
    await setDate(1, "2019-12-31");
    await waitForTitles("B");
    await setDate(1, "");
    await setDate(0, "2020-01-01");
    await waitForTitles("A");
  });

  it("offers date presets", async function () {
    await openFilter("dateAdded");
    const today = panel().querySelector(".cf-preset") as HTMLButtonElement;
    today.click();
    await waitFor(
      () => !!headerButton("dateAdded")?.hasAttribute("active"),
      "dateAdded filter active",
    );
    assert.equal(titles(), "A,B,C");
  });

  it("keeps child items of matching items visible and not gray", async function () {
    await openFilter("language");
    await tick("en");
    await waitForTitles("A");
    assert.isTrue(view.collectionTreeRows[0].isSearchMode());
    assert.isTrue(view._searchItemIDs.has(noteA.id), "note is a match");
  });

  it("narrows the Tag Selector to the filtered items", async function () {
    await openFilter("language");
    await tick("tr");
    await waitForTitles("B");
    const tags = (await view.collectionTreeRows[0].getTags()).map(
      (t: { tag: string }) => t.tag,
    );
    assert.sameMembers(tags, ["composite"]);
  });

  it("filters the Tags Column plugin's column by all or any ticked tags", async function () {
    const key = Zotero.ItemTreeManager.registerColumn({
      dataKey: "tags",
      label: "Tags",
      pluginID: TAGS_COLUMN_PLUGIN_ID,
      dataProvider: () => "",
    } as any) as unknown as string;
    try {
      await openFilter(key);
      await tick("caries");
      await waitForTitles("A");
      await tick("composite");
      await waitForTitles(""); // all ticked tags: none has both

      const radios = Array.from(
        panel().querySelectorAll("input[type=radio]"),
      ) as HTMLInputElement[];
      for (const radio of radios) {
        // Zotero's panel styles once flattened these into unreadable ovals
        assert.notEqual(
          win.getComputedStyle(radio).appearance,
          "none",
          "mode option drawn as a radio button",
        );
      }
      radios[1].click(); // any
      await waitForTitles("A,B");
    } finally {
      Zotero.ItemTreeManager.unregisterColumn(key);
    }
  });

  it("drops a filter whose column goes away", async function () {
    // Removing the Tags Column plugin while its column is filtered
    const register = () =>
      Zotero.ItemTreeManager.registerColumn({
        dataKey: "tags",
        label: "Tags",
        pluginID: TAGS_COLUMN_PLUGIN_ID,
        dataProvider: () => "",
      } as any) as unknown as string;
    let key: string | false = register();
    try {
      await openFilter(key);
      await tick("caries");
      await waitForTitles("A");
      panel().hidePopup();

      Zotero.ItemTreeManager.unregisterColumn(key);
      key = false;
      await waitForTitles("A,B,C");
      // Not left in search mode, as if a filter were still active
      await waitFor(
        () => !view.collectionTreeRows[0].isSearchMode(),
        () => `view out of search mode ${diagnostics()}`,
      );

      // Installing Tags Column again must not bring the old filter back
      key = register();
      await showColumn(key);
      await Zotero.Promise.delay(500);
      assert.equal(titles(), "A,B,C");
      assert.isFalse(headerButton(key)!.hasAttribute("active"));
    } finally {
      if (key) Zotero.ItemTreeManager.unregisterColumn(key);
    }
  });

  it("filters a view of several collections selected together", async function () {
    // Zotero 10 shows the items of all selected collections in one list. Set
    // the rows directly, as the pane does for a multi-selection.
    const rowOf = (c: Zotero.Collection) =>
      new (Zotero as any).CollectionTreeRow(
        pane.collectionsView,
        "collection",
        c,
      );
    await view.changeCollectionTreeRows([
      rowOf(collection),
      rowOf(collection2),
    ]);
    await waitForTitles("A,B");

    await openFilter("language");
    await waitFor(
      () => listedValues().sort().join() === "en,tr",
      () => `values of both collections (got ${listedValues().join()})`,
    );
    // Item A is in the first collection, B in the second: both are filtered
    await tick("en");
    await waitForTitles("A");
    const tags = (
      await (Zotero as any).CollectionTreeRow.getTagsAcrossRows(
        view.collectionTreeRows,
      )
    ).map((t: { tag: string }) => t.tag);
    assert.sameMembers(tags, ["caries", "qlf"]);
  });

  it("keeps keyboard focus on a value ticked with the keyboard", async function () {
    await openFilter("publicationTitle");
    await waitFor(() => listedValues().length === 3, "3 values");
    const box = checkbox("Caries Research")!;
    box.focus();
    // Space on a focused checkbox: toggles it like a click
    box.click();
    await waitForTitles("A");
    // The panel re-renders with the new counts; focus must follow the value
    await waitFor(
      () =>
        !!checkbox("Caries Research") && checkbox("Caries Research") !== box,
      "the list to be rebuilt",
    );
    await waitFor(
      () => doc.activeElement === checkbox("Caries Research"),
      () =>
        `focus on the ticked value (active: ${(doc.activeElement as HTMLElement)?.outerHTML?.slice(0, 80)})`,
      1000,
    );
  });

  it("clears filters when switching to another view", async function () {
    await openFilter("language");
    await tick("en");
    await waitForTitles("A");
    panel().hidePopup();

    await selectView(`C${collection.id}`, "A");
    await selectView(`L${Zotero.Libraries.userLibraryID}`, "A,B,C");
    assert.isFalse(headerButton("language")!.hasAttribute("active"));
  });
});
