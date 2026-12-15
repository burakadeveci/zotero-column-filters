import { getString } from "../utils/locale";
import type { DateRange, TagMode, ValueOption } from "./filterPanel";

/** Plugin ID of the companion "Tags Column" plugin, whose column we can filter. */
export const TAGS_COLUMN_PLUGIN_ID = "tags-column@burakadeveci.github.io";

export type ColumnFilter =
  | { kind: "values"; values: Set<string> }
  | { kind: "tags"; values: Set<string>; mode: TagMode }
  | ({ kind: "dates" } & DateRange);

interface ValuesColumn {
  kind: "values";
  /** The value as the column shows it ("" when empty). */
  value(item: Zotero.Item): string;
  label?(value: string): string;
  order?: "text" | "newestFirst";
}

interface TagsColumn {
  kind: "tags";
}

interface DatesColumn {
  kind: "dates";
  /** First and last local day ("YYYY-MM-DD") the item's value can mean. */
  days(item: Zotero.Item): [string, string] | undefined;
  presets: "recent" | "years";
}

export type ColumnDef = ValuesColumn | TagsColumn | DatesColumn;

/** Same call the items tree uses for field columns (base fields mapped). */
const field =
  (name: string): ValuesColumn["value"] =>
  (item) =>
    String(item.getField(name as any, false, true) ?? "");

const textColumn = (name: string): ValuesColumn => ({
  kind: "values",
  value: field(name),
});

const BUILT_IN: Record<string, ColumnDef> = {
  firstCreator: {
    kind: "values",
    // unformatted: without the bidi isolation marks the column adds
    value: (item) => String(item.getField("firstCreator", true) ?? ""),
  },
  itemType: {
    kind: "values",
    value: (item) => Zotero.ItemTypes.getName(item.itemTypeID) as string,
    label: (value) => Zotero.ItemTypes.getLocalizedString(value),
  },
  year: {
    kind: "values",
    // Same rules as the Year column (itemTree.js _getRowData)
    value: (item) => {
      const year = String(item.getField("date", true, true)).substring(0, 4);
      if (!year || year === "0000") return "";
      return String(parseInt(year));
    },
    order: "newestFirst",
  },
  publicationTitle: textColumn("publicationTitle"),
  journalAbbreviation: textColumn("journalAbbreviation"),
  language: textColumn("language"),
  publisher: textColumn("publisher"),
  place: textColumn("place"),
  series: textColumn("series"),
  archive: textColumn("archive"),
  libraryCatalog: textColumn("libraryCatalog"),
  rights: textColumn("rights"),
  medium: textColumn("medium"),
  court: textColumn("court"),
  system: textColumn("system"),
  type: textColumn("type"),
  addedBy: {
    kind: "values",
    value: (item) =>
      item.createdByUserID ? Zotero.Users.getName(item.createdByUserID) : "",
  },
  lastModifiedBy: {
    kind: "values",
    value: (item) => {
      const id = item.lastModifiedByUserID || item.createdByUserID;
      return id ? Zotero.Users.getName(id) : "";
    },
  },

  date: {
    kind: "dates",
    presets: "years",
    // Multipart date "2021-03-00 March 2021": unknown month/day cover the
    // whole month/year, so "2021" overlaps any range touching 2021
    days: (item) => {
      const sql = String(item.getField("date", true, true)).substring(0, 10);
      const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(sql);
      if (!match || match[1] === "0000") return undefined;
      const [, y, m, d] = match;
      return [
        `${y}-${m === "00" ? "01" : m}-${d === "00" ? "01" : d}`,
        `${y}-${m === "00" ? "12" : m}-${d === "00" ? "31" : d}`,
      ];
    },
  },
  dateAdded: {
    kind: "dates",
    presets: "recent",
    days: (item) => sameDay(utcSQLToLocalDay(item.dateAdded)),
  },
  dateModified: {
    kind: "dates",
    presets: "recent",
    days: (item) => sameDay(utcSQLToLocalDay(item.dateModified)),
  },
  accessDate: {
    kind: "dates",
    presets: "recent",
    days: (item) => {
      const value = String(item.getField("accessDate", true));
      if (Zotero.Date.isSQLDateTime(value))
        return sameDay(utcSQLToLocalDay(value));
      return /^\d{4}-\d{2}-\d{2}$/.test(value) ? [value, value] : undefined;
    },
  },
  lastRead: {
    kind: "dates",
    presets: "recent",
    days: (item) => {
      const seconds = (item as any).getItemLastRead() as number | null;
      return seconds ? sameDay(localDay(new Date(seconds * 1000))) : undefined;
    },
  },
};

/** dataKey of the Tags Column plugin's column, if that plugin is installed. */
export function getTagsColumnKey(): string | undefined {
  return (Zotero.ItemTreeManager as any)
    .getCustomColumns("main", {
      pluginID: TAGS_COLUMN_PLUGIN_ID,
    })
    .find((column: { dataKey: string }) => column.dataKey.endsWith("-tags"))
    ?.dataKey;
}

export function getColumnDef(dataKey: string): ColumnDef | undefined {
  if (Object.prototype.hasOwnProperty.call(BUILT_IN, dataKey)) {
    return BUILT_IN[dataKey];
  }
  return dataKey === getTagsColumnKey() ? { kind: "tags" } : undefined;
}

export function matches(
  def: ColumnDef,
  filter: ColumnFilter,
  item: Zotero.Item,
): boolean {
  if (def.kind === "values" && filter.kind === "values") {
    return filter.values.has(def.value(item));
  }
  if (def.kind === "tags" && filter.kind === "tags") {
    const tags = itemTagValues(item);
    const has = (value: string) => tags.includes(value);
    return filter.mode === "any"
      ? [...filter.values].some(has)
      : [...filter.values].every(has);
  }
  if (def.kind === "dates" && filter.kind === "dates") {
    const days = def.days(item);
    if (!days) return false;
    return (
      (!filter.to || days[0] <= filter.to) &&
      (!filter.from || days[1] >= filter.from)
    );
  }
  return true;
}

/**
 * The values a "values" or "tags" column can be filtered by, with the number of
 * items having each. Selected values are always listed so they can be unticked.
 */
export function valueOptions(
  def: ValuesColumn | TagsColumn,
  items: Zotero.Item[],
  selected: Set<string>,
): ValueOption[] {
  const counts = new Map<string, number>();
  for (const item of items) {
    const values =
      def.kind === "tags" ? itemTagValues(item) : [def.value(item)];
    for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  selected.forEach((value) => counts.has(value) || counts.set(value, 0));

  const colors: Map<string, { color: string; position: number }> =
    def.kind === "tags" && items.length
      ? (Zotero.Tags as any).getColors(items[0].libraryID)
      : new Map();

  const options: ValueOption[] = [...counts].map(([value, count]) => ({
    value,
    count,
    label: !value
      ? getString("panel-empty-value")
      : def.kind === "values" && def.label
        ? def.label(value)
        : value,
    color: colors.get(value)?.color,
  }));

  const newestFirst = def.kind === "values" && def.order === "newestFirst";
  return options.sort((a, b) => {
    // "(Empty)" last
    if (!a.value !== !b.value) return a.value ? -1 : 1;
    if (def.kind === "tags") {
      const pa = colors.get(a.value)?.position ?? Infinity;
      const pb = colors.get(b.value)?.position ?? Infinity;
      if (pa !== pb) return pa - pb;
    }
    if (newestFirst) return Number(b.value) - Number(a.value);
    return Zotero.localeCompare(a.label, b.label);
  });
}

export function datePresets(
  def: DatesColumn,
): Array<{ label: string; range: DateRange }> {
  const today = new Date();
  if (def.presets === "years") {
    const year = today.getFullYear();
    return [1, 5, 10].map((years) => ({
      label: getString("panel-last-years", { args: { years } }),
      range: { from: `${year - years + 1}-01-01` },
    }));
  }
  return [1, 7, 30].map((days) => {
    const from = new Date(today);
    from.setDate(from.getDate() - (days - 1));
    return {
      label: getString("panel-last-days", { args: { days } }),
      range: { from: localDay(from) },
    };
  });
}

/** An item's tag names, or [""] when it has none (the "(Empty)" option). */
function itemTagValues(item: Zotero.Item): string[] {
  const showAutomatic = Zotero.Prefs.get("tagSelector.showAutomatic") !== false;
  const names = item
    .getTags()
    .filter((t) => showAutomatic || !t.type)
    .map((t) => t.tag);
  return names.length ? names : [""];
}

function utcSQLToLocalDay(sql: string | undefined): string | undefined {
  if (!sql) return undefined;
  return localDay(Zotero.Date.sqlToDate(sql, true) as Date);
}

function localDay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function sameDay(day: string | undefined): [string, string] | undefined {
  return day ? [day, day] : undefined;
}
