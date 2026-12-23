import { MODULE_LABEL } from "./settings.mjs";

export function log(text) {
    console.log(`${MODULE_LABEL} | ${text}`)
}

export function warn(text) {
    console.warn(`${MODULE_LABEL} | ${text}`)
}

export function error(text, err) {
    console.error(`${MODULE_LABEL} | ${text}`, ...(err ? [err] : []))
}

/** Whether a module is installed and active. */
export function isModuleActive(id) {
    return !!game.modules.get(id)?.active;
}

/**
 * Filters an array in place. On error, the element is kept (safe fallback) and a warning is logged.
 *
 * @param {Array} array - The array to filter in-place.
 * @param {Function} filterFn - Predicate function; return true to keep the element.
 * @param {string} [context="item"] - Label for warning messages (e.g., "heromancer item").
 * @param {Function} [describer] - Extracts an identifier from an element for error logging.
 * @returns {number} The new length of the array.
 */
export function inPlaceFilter(array, filterFn, context = "item", describer = (item) => item?.uuid ?? "unknown") {
    let writeIndex = 0;
    for (const element of [...array]) {
        let keep = true;
        try {
            keep = filterFn(element);
        } catch (e) {
            warn(`Failed to filter ${context} ${describer(element)}: ${e.message}`);
        }
        if (keep) array[writeIndex++] = element;
    }
    array.length = writeIndex;
    return array.length;
}

/**
 * Splits a compendium UUID into its compendium and the entry's ID inside it. Accepts the old format without the
 * document type. Journal pages (spell lists) get the ID "journalId.pageId".
 * @param {string} uuid
 * @returns {{pack: string, id: string}|null} Null for anything that isn't a compendium entry (e.g. world items).
 */
export function splitUuid(uuid) {
    const match = COMPENDIUM_UUID.exec(uuid ?? "");
    if (!match) return null;
    const [, pack, id, page] = match;
    return { pack, id: page ? `${id}.${page}` : id };
}
const COMPENDIUM_UUID = /^Compendium\.([^.]+\.[^.]+)\.(?:(?:Item|Actor|JournalEntry)\.)?([^.]+)(?:\.JournalEntryPage\.([^.]+))?$/;

/** The reverse of splitUuid. */
export function joinUuid(documentName, pack, id) {
    const [parent, page] = id.split(".");
    return `Compendium.${pack}.${documentName}.${parent}${page ? `.JournalEntryPage.${page}` : ""}`;
}
