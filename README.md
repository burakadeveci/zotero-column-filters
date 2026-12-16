# Column Filters for Zotero

Excel-style filters in the column headers of the Zotero items list.

![The filter panel of the Tags column: items with both "biology" and "classic" tags](docs/screenshot.png)

- Hover the column header and click the funnel icon next to a column name
- **Text columns** (Creator, Item Type, Year, Publication, Journal Abbr,
  Language, Publisher, Place, Series, Archive, Library Catalog and a few more,
  see `src/modules/columns.ts`): tick one or more values, items matching **any**
  of them stay. Each value shows how many items have it; "(Empty)" selects
  items without a value.
- **Date columns** (Date, Date Added, Date Modified, Accessed, Last Read): a
  from/to range or a quick preset. A date with only a year (e.g. "2019")
  counts as the whole year.
- **Tags column** of the [Tags Column](https://github.com/burakadeveci/zotero-tags-column) plugin, if
  installed: items with **all** ticked tags, or **any** of them.
- Filters on different columns combine (an item must pass all of them). A
  column's list only offers values left by the other filters.
- Works together with the quick search and the Tag Selector.
- A filtered column's icon stays visible and highlighted.
- Like the quick search, filters are cleared when you select another
  collection or library.

Status: early development. Requires Zotero 10; tested on 10.0.8 and 10.0.10
(Linux); CI also runs the tests on Windows. Zotero 10 can show several
collections at once; filters then apply to all of them.

## Installation

1. Download `column-filters.xpi` from the [latest release](https://github.com/burakadeveci/zotero-column-filters/releases/latest).
2. In Zotero: **Tools → Plugins**, click the gear icon → **Install Plugin From
   File…** and pick the downloaded file.

Zotero checks for updates of the plugin by itself.

## How it works

Zotero has no plugin API for column headers or for filtering. Zotero runs the
view's search as usual; the plugin removes items that fail the column filters
from the result list, comparing the values exactly as the columns show them.
The header icons are added to Zotero's React-rendered header cells. Every Zotero
internal the plugin depends on is documented in
[`src/modules/zoteroInternals.ts`](src/modules/zoteroInternals.ts) and
[`src/modules/headerButtons.ts`](src/modules/headerButtons.ts). If a Zotero
update breaks the plugin, start there.

| File                             | Role                                                 |
| -------------------------------- | ---------------------------------------------------- |
| `src/modules/zoteroInternals.ts` | Result filtering and view changes (Zotero internals) |
| `src/modules/headerButtons.ts`   | Filter icons in the column headers                   |
| `src/modules/columns.ts`         | Which columns can be filtered, values, matching      |
| `src/modules/filterPanel.ts`     | The popup: value list or date range                  |
| `src/modules/columnFilters.ts`   | Per-window filter state, ties the parts together     |
| `addon/content/filters.css`      | Icon and panel styles (uses Zotero's color tokens)   |
| `addon/locale/*/addon.ftl`       | Strings (en-US, tr-TR)                               |
| `test/*.test.ts`                 | Tests that run inside a real Zotero                  |

## Development

Built on [zotero-plugin-template](https://github.com/windingwind/zotero-plugin-template).

1. `npm install`
2. Copy `.env.example` to `.env` and fill it in.
   - Use a **separate** profile and data directory. The dev server rewrites
     `prefs.js` in the profile you give it; never point it at your everyday
     Zotero profile or library.
   - On Windows, keep the `ZOTERO_PLUGIN_KILL_COMMAND` line. The scaffold's
     default is `taskkill /f /im zotero.exe`, which also force-closes your
     everyday Zotero.
3. Commands:

| Command             | What it does                                                 |
| ------------------- | ------------------------------------------------------------ |
| `npm start`         | Starts Zotero with the plugin and reloads it on every change |
| `npm run build`     | Builds `.scaffold/build/column-filters.xpi` and type-checks  |
| `npm run test:once` | Runs the tests in a throwaway Zotero profile, then exits     |
| `npm test`          | Same, but stays open and reruns on change                    |
| `npm run lint:fix`  | Formats and lints                                            |

Development and test builds keep a small event log in
`Zotero.ColumnFilters.data.debugLog`; failing tests print its last entries.

Tests run in a Zotero window that is usually not the active window, and
Firefox closes popups in inactive windows right away. The test profile sets
`ui.popup.disable_autohide` (see `zotero-plugin.config.ts`) so panels stay open,
and mouse hover is simulated with `InspectorUtils.addPseudoClassLock`.

To install the built plugin by hand: Zotero → Tools → Plugins → gear icon →
Install Plugin From File → pick the `.xpi`.

## License

AGPL-3.0-or-later
