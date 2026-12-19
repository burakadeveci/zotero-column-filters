# Column Filters for Zotero

[![CI](https://github.com/burakadeveci/zotero-column-filters/actions/workflows/ci.yml/badge.svg)](https://github.com/burakadeveci/zotero-column-filters/actions/workflows/ci.yml) [![Zotero 中文社区 · 已收录](https://zotero-chinese.com/badges/listed.svg)](https://zotero-chinese.com/plugins/) [![Zotero Plugins grade](https://zoteroplugins.org/badge/zotero-column-filters.svg)](https://zoteroplugins.org/p/zotero-column-filters) [![License: AGPL-3.0](https://img.shields.io/github/license/burakadeveci/zotero-column-filters)](LICENSE)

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

Status: early development. Requires Zotero 10; for the tested versions, see
[Known limitations](#known-limitations). Zotero 10 can show several
collections at once; filters then apply to all of them.

## Installation

1. Download `column-filters.xpi` from the [latest release](https://github.com/burakadeveci/zotero-column-filters/releases/latest).
2. In Zotero: **Tools → Plugins**, click the gear icon → **Install Plugin From
   File…** and pick the downloaded file.

If you use [Add-on Market for Zotero](https://github.com/syt2/zotero-addons),
you can also search for **Column Filters** there and install it in one click.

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

## Design decisions

**Filter the search result in JavaScript, not with search conditions.** The
plugin wraps `CollectionTreeRow.getSearchResults` and drops items from the
result list. Adding conditions to Zotero's saved-search engine was the obvious
alternative, but it cannot express what the columns show: Creator has no
search condition, the "Last Read" condition never matches and tests
attachments, and the date and tag conditions also match child items, so a
paper would pass because of one of its notes. Computing the value in
JavaScript, per top-level item, matches the column exactly. The cost is a
dependency on Zotero internals, kept in one file.

**A separate plugin from [Tags Column](https://github.com/burakadeveci/zotero-tags-column).**
Both started as one project. The column uses Zotero's public column API and is
unlikely to break; filtering depends on internals and will need fixes after
some Zotero updates. Keeping them apart lets the stable part stay installed
and released on its own. The filter still knows the Tags column and offers
"all ticked tags" or "any ticked tag" for it.

**Detect view changes by wrapping `changeCollectionTreeRows`, not with
`onRefresh`.** Filters belong to the collection or library being shown. The
first version listened to the items list's refresh event, but a quick switch
to another collection and back can skip the intermediate refresh, and the
filter then stayed on the wrong view. A test reproduced this before the change.

**Zotero 10 only, from 0.2.0.** Zotero 10 can show several collections at once,
so a view became a list of rows, and the global search cache of Zotero 7–9
became a cache on each row. Version 0.2.0 targets this structure alone, so the
fragile code follows one verified layout instead of two.

**Patch Zotero's methods by hand and undo safely.** On shutdown the plugin
restores the original methods, unless another plugin wrapped them after it;
then its wrapper stays as a pass-through, so the other plugin keeps working.
zotero-plugin-toolkit's patch helper was not used because it did not restore
the originals.

**Keep the filter icon visible while its panel is open.** In 0.1.0 the icon
was shown only while the header was hovered. Moving the mouse into the panel
hid the icon, and Firefox closes a panel whose anchor is hidden, so the panel
vanished. Since 0.1.1 the icon keeps an `open` attribute while the panel is
open.

## Known limitations

- **Tested on few setups.** Tested on Zotero 10.0.8, 10.0.10 and 10.0.11
  (Linux), including an end-to-end run with real mouse and keyboard input. On
  Windows only CI has run the tests; the current version has not been tried
  by hand there. macOS has not been tested at all. Group libraries, saved
  searches, Unfiled/Duplicates/Trash and several main windows have not been
  tried.
- **Zotero updates can break filtering.** The Zotero internals it relies on
  were checked against Zotero 10.0.10 only.
- **Not every column can be filtered.** Title, and columns of other plugins
  except Tags Column, have no filter.
- **Creator filters by the shown text**, such as "Smith et al.", so you cannot
  pick a co-author.
- **Date filters hide items without a date.** Date columns have no "(Empty)"
  option, and an item whose date Zotero cannot read never matches a range.
- **Filters are not saved.** They live only in the open window and are gone
  after a restart.
- **Feeds are not filtered.**
- **Long value lists are cut.** A panel lists at most 300 values; type to
  narrow it down.
- **A filter can only be opened with the mouse.** The funnel icon cannot be
  reached with the keyboard; inside an open panel everything works with the
  keyboard.
- **Speed on large libraries.** Measured once on a library of 6000 items
  (Linux, Intel i5-1135G7, real clicks, median of at least three runs):
  opening a panel takes 0.2–0.3 s, applying a filter 0.4–0.5 s and clearing
  it about 0.85 s. Zotero's own Tag Selector takes 0.4 s and 0.8 s for the
  same steps on that library. Larger libraries and memory use have not been
  measured.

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

### How correctness is checked

Every push and pull request runs [CI](.github/workflows/ci.yml):

- **lint**: Prettier and ESLint (`npm run lint:check`)
- **build**: builds the plugin and type-checks it with `tsc --noEmit`
- **test**: the tests run inside a real Zotero, not against mocks, because the
  plugin depends on Zotero internals that mocks would not reflect. They run on
  Linux against the Zotero release and the beta, and on Windows against the
  release. The beta run is an early warning: it is how the Zotero 10 change
  that broke filtering was found.

Bug fixes come with a test that fails without the fix. For example, the
multi-collection test fails if only the first selected collection is
filtered, and a style test fails if the tag mode radios lose their native
look.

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
