import { error } from "../lib.mjs";
import { SETTINGS } from "../settings.mjs";
import { createClassbook } from "./create-classbook.mjs";
import { createGroupedItembook, createItembook } from "./create-itembook.mjs";
import { createSpellbook } from "./create-spellbook.mjs";

/** Journals by the option that switches them on. */
const BOOKS = {
    class: ["class", createClassbook],
    races: ["race", (folder, options) => createItembook("race", folder, options)],
    backgrounds: ["background", (folder, options) => createItembook("background", folder, options)],
    feats: ["feat", (folder, options) => createGroupedItembook("feat", folder, options)],
    spells: ["spell", createSpellbook]
};

/**
 * Creates the handbook journals.
 * @param {object} options
 * @param {string} [options.folderTitle]      Folder for the journals; empty for the default.
 * @param {boolean} [options.existingPages]   Reuse class pages from compendiums.
 * @param {boolean} [options.overridePages]   Use pages from the override compendium.
 * @param {string} [options.styleOption]      Journal sheet class.
 * @param {boolean} [options.class]           One switch per journal, see BOOKS.
 */
export async function createHandbooks(options) {
    const title = options.folderTitle || game.i18n.localize("DCM.Handbook.DefaultFolderTitle");
    const folder = game.journal.folders.getName(title) ?? await Folder.implementation.create({ name: title, type: "JournalEntry" });

    const empty = [];
    const failed = [];
    let created = 0;
    for (const [option, [type, create]] of Object.entries(BOOKS)) {
        if (!options[option]) continue;
        const label = SETTINGS[type].label;
        try {
            if (await create(folder, options)) created++;
            else empty.push(label);
        } catch (err) {
            error(`Could not create the ${type} journal`, err);
            failed.push(label);
        }
    }

    const notify = (level, key, types) => ui.notifications[level](game.i18n.format(key, { types: types.join(", ") }));
    if (created) ui.notifications.info(game.i18n.localize("DCM.Handbook.Created"));
    if (empty.length) notify("warn", "DCM.Handbook.NothingToShow", empty);
    if (failed.length) notify("error", "DCM.Handbook.Failed", failed);
}
