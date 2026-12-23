import { index } from "../index.mjs";
import { warn } from "../lib.mjs";
import { MODULE_NAME } from "../settings.mjs"
import { getOverrideCompendium } from "./override-compendium.mjs"

/**
 * Loads the items players may use, with one request per compendium.
 * @param {string} type  Content type.
 * @returns {Promise<Item5e[]>} Sorted by name.
 */
export async function loadAllowedItems(type) {
    const uuids = await index.listAllowed(type);
    const documents = await dnd5e.utils.bulkFromUuid(uuids);
    const items = uuids.map(uuid => documents.get(uuid) ?? warn(`${uuid} not found, left out of the handbook`));
    return items.filter(i => i).sort((a, b) => a.name.localeCompare(b.name, game.i18n.lang));
}

/**
 * Creates a handbook journal with all its pages in one request. A journal made earlier for the same type and folder is
 * replaced, whatever its name, so a handbook created in another language isn't duplicated.
 * @param {object} data
 * @param {string} data.title
 * @param {string} data.type       Content type, stored in a flag.
 * @param {Folder} data.folder
 * @param {string} [data.sheet]    Journal sheet class; empty for the default.
 * @param {object[]} data.pages    Page data in reading order.
 * @returns {Promise<JournalEntry>}
 */
export async function createHandbookJournal({ title, type, folder, sheet, pages }) {
    const previous = game.journal.filter(j => j.folder?.id === folder.id && j.flags.dcm?.journalType === type);
    const journal = await JournalEntry.implementation.create({
        name: title,
        folder: folder.id,
        ownership: { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER },
        flags: { ...(sheet ? { core: { sheetClass: sheet } } : {}), dcm: { journalType: type } },
        pages: pages.map((page, i) => ({ ...page, sort: (i + 1) * CONST.SORT_INTEGER_DENSITY }))
    }, { keepEmbeddedIds: true });
    if (!journal) throw new Error(game.i18n.localize("DCM.Handbook.JournalCreateFailed"));
    // Only once the new one exists, so a failure never leaves the players without a handbook
    if (previous.length) await JournalEntry.implementation.deleteDocuments(previous.map(j => j.id));
    return journal;
}

/** Creates the data of a text page. Its ID is known right away, so other pages can link to it. */
export function makePage(name, content, level = 1) {
    return {
        _id: foundry.utils.randomID(),
        name,
        type: "text",
        title: { show: true, level },
        text: { content, format: CONST.JOURNAL_ENTRY_PAGE_FORMATS.HTML }
    };
}

/**
 * Creates the data of a spell list page.
 * @param {string} name
 * @param {string[]} spells       Spell UUIDs.
 * @param {number} level          Title level.
 * @param {string} [identifier]   Class the list belongs to; without one it's a general list.
 */
export function makeSpellPage(name, spells, level, identifier = "") {
    return {
        _id: foundry.utils.randomID(),
        name,
        type: "spells",
        title: { show: true, level },
        system: { grouping: "level", identifier, type: identifier ? "class" : "other", spells }
    };
}

/** Turns an existing page into page data for a handbook. */
export function copyPage(page, changes) {
    return foundry.utils.mergeObject({
        ...page.toObject(),
        _id: foundry.utils.randomID(),
        ownership: { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.INHERIT }
    }, changes);
}

/** A link to a document or page. Relative UUIDs start with a dot. */
export function link(uuid, name) {
    return `@UUID[${uuid}]{${foundry.utils.escapeHTML(name)}}`;
}

/** Generates an HTML table. */
export function htmlTable(headers, rows) {
    const row = (tag, cells) => `<tr>${cells.map(c => `<${tag}>${c}</${tag}>`).join("")}</tr>`;
    return `<table>${row("th", headers)}${rows.map(r => row("td", r)).join("\n")}</table>`;
}

const OVERRIDE_FLAG = "overrideType";

/** English journal names, for override compendiums made by hand or before the flag existed. */
const OVERRIDE_NAMES = { class: ["class", "classes"], background: ["background", "backgrounds"], race: ["species", "race"] };

/** Creates the data of an empty journal for override pages. */
export function makeOverrideJournal(type, name) {
    return { name, flags: { [MODULE_NAME]: { [OVERRIDE_FLAG]: type } } };
}

/**
 * Reads the pages of the override compendium. Pages in the journal meant for the type win over pages elsewhere, so
 * the journals can be named in any language.
 * @param {string} type  Content type.
 * @returns {Promise<Map<string, JournalEntryPage>>} By lower-case page name, which is an item's name, ID or UUID.
 */
export async function getOverridePages(type) {
    const journals = await getOverrideCompendium()?.getDocuments() ?? [];
    const isForType = journal => (journal.flags[MODULE_NAME]?.[OVERRIDE_FLAG] === type)
        || OVERRIDE_NAMES[type]?.includes(journal.name.toLowerCase());
    return new Map([...journals].sort((a, b) => isForType(a) - isForType(b))
        .flatMap(j => j.pages.map(p => [p.name.trim().toLowerCase(), p])));
}

/** The override page for an item, if there is one. */
export function findOverridePage(pages, item) {
    return pages.get(item.uuid.toLowerCase()) ?? pages.get(item.id.toLowerCase()) ?? pages.get(item.name.toLowerCase());
}
