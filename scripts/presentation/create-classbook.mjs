import { index } from "../index.mjs";
import { MODULE_NAME, SETTINGS } from "../settings.mjs";
import { copyPage, createHandbookJournal, loadAllowedItems, makePage, makeSpellPage } from "./common.mjs";
import { getOverrideCompendium } from "./override-compendium.mjs";

/**
 * Finds existing class and subclass pages for items. Journals are big, so the packages the classes come from are read
 * first and all others only if something is still missing.
 * @param {Item5e[]} items
 * @param {boolean} useExisting   Search the journal compendiums.
 * @param {boolean} useOverride   Search the override compendium, which wins over the others.
 * @returns {Promise<Map<string, JournalEntryPage>>} By item UUID.
 */
async function findPages(items, useExisting, useOverride) {
    const wanted = new Set(items.map(i => i.uuid));
    const pages = new Map();
    const read = async (packs, overwrite = false) => {
        for (const journal of (await Promise.all(packs.map(p => p.getDocuments()))).flat()) {
            for (const page of journal.pages) {
                if (!["class", "subclass"].includes(page.type) || !wanted.has(page.system.item)) continue;
                if (overwrite || !pages.has(page.system.item)) pages.set(page.system.item, page);
            }
        }
    };

    const override = getOverrideCompendium();
    if (useExisting) {
        const packages = new Set(items.map(i => game.packs.get(i.pack)?.metadata.packageName));
        const journals = game.packs.filter(p => (p.metadata.type === "JournalEntry") && (p !== override)
            && (p.metadata.packageName !== MODULE_NAME));
        await read(journals.filter(p => packages.has(p.metadata.packageName)));
        if (pages.size < wanted.size) await read(journals.filter(p => !packages.has(p.metadata.packageName)));
    }
    if (useOverride && override) await read([override], true);
    return pages;
}

/** Data for a class or subclass page: the existing one, or a basic page from the item's description. */
function makeClassPage(item, existing, level) {
    if (existing) return copyPage(existing, { title: { show: true, level } });
    return {
        _id: foundry.utils.randomID(),
        name: item.name,
        type: item.type,
        title: { show: true, level },
        system: { item: item.uuid, description: { value: item.system.description?.value ?? "" } }
    };
}

/** Data for a page with the class's allowed spells, or null for classes without any. */
function makeClassSpellPage(cls) {
    const identifier = cls.system.identifier;
    const uuids = [...(dnd5e.registry.spellLists.forType("class", identifier)?.uuids ?? [])]
        .filter(uuid => index.isAllowed({ documentName: "Item", type: "spell", uuid }));
    if (!uuids.length) return null;
    return makeSpellPage(game.i18n.format("DCM.Handbook.ClassSpellList", { class: cls.name }), uuids, 2, identifier);
}

/**
 * Creates the journal with classes, their spell lists and their subclasses.
 * @returns {Promise<JournalEntry|null>} Null if there is nothing to show.
 */
export async function createClassbook(folder, { existingPages, overridePages, styleOption }) {
    const [classes, subclasses] = await Promise.all([loadAllowedItems("class"), loadAllowedItems("subclass")]);
    if (!classes.length && !subclasses.length) return null;
    const existing = await findPages([...classes, ...subclasses], existingPages, overridePages);

    const byClass = Map.groupBy(subclasses, s => s.system.classIdentifier);
    const makeSubclassPages = list => (list ?? []).map(s => makeClassPage(s, existing.get(s.uuid), 2));

    const pages = [];
    const placed = new Set();
    for (const cls of classes) {
        const identifier = cls.system.identifier;
        pages.push(makeClassPage(cls, existing.get(cls.uuid), 1), makeClassSpellPage(cls));
        // The same class can be selected from two books (2014 and 2024): list its subclasses once
        if (placed.has(identifier)) continue;
        placed.add(identifier);
        pages.push(...makeSubclassPages(byClass.get(identifier)));
    }

    // Subclasses whose class isn't available to players
    const orphans = subclasses.filter(s => !placed.has(s.system.classIdentifier));
    if (orphans.length) {
        for (const orphan of orphans) {
            const id = orphan.system.classIdentifier;
            const parent = dnd5e.registry.classes.get(id);
            ui.notifications.warn(parent
                ? game.i18n.format("DCM.Handbook.SubclassParentFiltered", { subclass: orphan.name, class: parent.name })
                : game.i18n.format("DCM.Handbook.SubclassParentMissing", { subclass: orphan.name, id }));
        }
        pages.push(
            makePage(game.i18n.localize("DCM.Handbook.UnknownClass"),
                `<p>${game.i18n.localize("DCM.Handbook.UnknownClassText")}</p>`),
            ...makeSubclassPages(orphans)
        );
    }

    return createHandbookJournal({
        title: SETTINGS.class.label, type: "class", folder, sheet: styleOption, pages: pages.filter(p => p)
    });
}
