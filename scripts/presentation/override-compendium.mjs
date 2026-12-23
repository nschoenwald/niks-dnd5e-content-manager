import { error } from "../lib.mjs";
import { canModifySettings, getSetting, MODULE_NAME, setSetting, SETTINGS } from "../settings.mjs";
import { makeOverrideJournal } from "./common.mjs";

const DEFAULT_ID = "world.dcm-overrides";

/** Creates the default override compendium, unless it exists, and selects it. */
export async function createOverrideCompendium() {
    try {
        if (!game.packs.has(DEFAULT_ID)) {
            const pack = await foundry.documents.collections.CompendiumCollection.createCompendium({
                name: "dcm-overrides",
                label: game.i18n.localize("DCM.Override.Label"),
                type: "JournalEntry",
                ownership: { ASSISTANT: "OWNER" }
            });
            const journals = Object.entries({ class: "Class", background: "Background", race: "Species" })
                .map(([type, key]) => makeOverrideJournal(type, game.i18n.localize(`DCM.Override.Journal.${key}`)));
            await JournalEntry.implementation.createDocuments(journals, { pack: pack.collection });
            ui.notifications.info(game.i18n.localize("DCM.Override.Created"));
        }
        await setSetting(SETTINGS.overrideCompendium, DEFAULT_ID);
    } catch (err) {
        error("Could not create the override compendium", err);
        ui.notifications.error(game.i18n.localize("DCM.Override.Failed"));
        await setSetting(SETTINGS.overrideCompendium, "none");
    }
}

/** Before 14.7.0 only a compendium's name was stored, not its full ID, so it was never found. */
function findPack(value) {
    return game.packs.get(value) ?? game.packs.find(p => p.metadata.type === "JournalEntry" && p.metadata.name === value);
}

/** The compendium with the GM's own handbook pages, or null. */
export function getOverrideCompendium() {
    const value = getSetting(SETTINGS.overrideCompendium);
    if (value === "none") return null;
    return findPack(value === "default" ? DEFAULT_ID : value) ?? null;
}

/** Replaces a stored compendium name with its full ID, so the settings window shows the selection. */
export async function migrateOverrideSetting() {
    if (!canModifySettings()) return;
    const value = getSetting(SETTINGS.overrideCompendium);
    const id = getOverrideCompendium()?.collection;
    if (id && id !== value) await setSetting(SETTINGS.overrideCompendium, id);
}

/** Choices for the override compendium setting. */
export function getOverrideCompendiumOptions() {
    const localize = key => game.i18n.localize(`DCM.Settings.OverrideCompendium.${key}`);
    return {
        none: localize("None"),
        ...(game.packs.has(DEFAULT_ID) ? { [DEFAULT_ID]: localize("Default") } : { default: localize("Create") }),
        ...Object.fromEntries(game.packs
            .filter(p => p.metadata.type === "JournalEntry" && p.metadata.packageName !== MODULE_NAME && p.collection !== DEFAULT_ID)
            .map(p => [p.collection, `${p.title} (${p.collection})`]))
    };
}
