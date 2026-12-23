import { SETTINGS, MODULE_NAME } from "./settings.mjs";

/**
 * Index fields the module reads, per document type. They are added to Foundry's compendium index fields at init, so
 * every index request, including dnd5e's, already contains them. Foundry only keeps the field list of the last
 * getIndex call, so asking for different fields per tab made it reload the index from the server.
 *
 * Only list leaf paths for objects such as system.type, never the parent object itself. Foundry's server builds the
 * index projection with setProperty and puts these fields first in every request, so a parent ("system.type") followed
 * by a child another package asks for ("system.type.baseItem", dnd5e's "system.type.value") makes the server throw
 * "Cannot use 'in' operator to search for ...". For the same reason the type of vehicles (the string
 * "system.details.type") can't be indexed next to the NPCs' "system.details.type.value".
 */
export const CONTENT_INDEX_FIELDS = {
    Item: ["system.source", "system.school", "system.level", "system.classIdentifier",
        "system.type.value", "system.type.subtype", "system.container"],
    Actor: ["system.source", "system.details.type.value"]
};

/** Adds CONTENT_INDEX_FIELDS to CONFIG.<Document>.compendiumIndexFields. Call during init. */
export function registerContentIndexFields() {
    for (const [documentName, fields] of Object.entries(CONTENT_INDEX_FIELDS)) {
        const config = CONFIG[documentName];
        if (!config) continue;
        config.compendiumIndexFields ??= [];
        for (const field of fields) {
            if (!config.compendiumIndexFields.includes(field)) config.compendiumIndexFields.push(field);
        }
    }
}

/** Whether an index entry belongs to a content type. Entries inside containers belong to their container. */
export function isEntryOfType(type, entry) {
    if (!SETTINGS[type].subtypes.includes(entry.type)) return false;
    if (type === "feat") return entry.system?.type?.value === "feat";
    if (type === "items") return !entry.system?.container;
    return true;
}

/** The compendiums that can hold a content type. */
export function getPacksFor(type) {
    return game.packs.filter(p => p.metadata.type === SETTINGS[type].type && p.metadata.packageName !== MODULE_NAME);
}

/**
 * The entries of a content type in a compendium. Spell lists are journal pages and need the full journals, so they are
 * the only type that loads documents.
 * @param {string} type
 * @param {CompendiumCollection} pack
 * @returns {Promise<Array<{id: string, uuid: string, name: string, img: string, doc: object}>>}
 */
export async function listEntries(type, pack) {
    if (SETTINGS[type].type === "JournalEntry") {
        const journals = await pack.getDocuments();
        return journals.flatMap(journal => journal.pages.filter(p => p.type === "spells").map(page => ({
            id: `${journal.id}.${page.id}`, uuid: page.uuid, name: page.name ?? "", img: null, doc: page
        })));
    }
    // Every index has the document type; only these two need more than that to tell what belongs to them
    const index = ["feat", "items"].includes(type) ? await pack.getIndex() : pack.index;
    return index.filter(d => isEntryOfType(type, d))
        .map(d => ({ id: d._id, uuid: d.uuid, name: d.name ?? "", img: d.img, doc: d }));
}

/** Name of the package a compendium belongs to, as shown in the menus. */
export function getPackageTitle(pack) {
    const { packageType, packageName } = pack.metadata;
    if (packageType === "world") return game.i18n.localize("DCM.Common.World");
    if (packageType === "system") return game.i18n.localize("DCM.Common.SystemSource");
    return game.modules.get(packageName)?.title ?? packageName;
}

/** The registered class for an identifier, with a readable fallback for classes that aren't installed. */
export function getClassDetails(identifier) {
    const registered = dnd5e.registry.classes.get(identifier);
    if (registered) return registered;
    const img = "icons/svg/cowled.svg";
    if (!identifier) return { name: game.i18n.localize("DCM.Common.Unknown"), img };
    return { name: capitalize(identifier), img };
}

export function capitalize(text) {
    return `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
}
