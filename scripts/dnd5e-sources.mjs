import { canModifySettings } from "./settings.mjs";
import { error } from "./lib.mjs";

/**
 * D&D 5e has its own list of compendiums its Compendium Browser shows ("Compendium Browser Sources"). A compendium
 * switched off there stays hidden whatever this module allows, so allowing something here switches it on there.
 */

const sourceConfig = () => dnd5e.applications.settings.CompendiumBrowserSettingsConfig;

/** Whether D&D 5e's Compendium Browser leaves a compendium out. */
export function isHiddenByDnd5e(pack) {
    return ["Item", "Actor"].includes(pack.documentName) && !sourceConfig().isSourceEnabled(pack);
}

let queue = Promise.resolve();

/**
 * Switches compendiums on in D&D 5e's own source setting. Never switches anything off.
 * @param {Iterable<string>} packIds
 * @returns {Promise<void>}
 */
export function enableDnd5eSources(packIds) {
    if (!canModifySettings()) return Promise.resolve();
    // One after another, so two quick changes don't overwrite each other's result
    return queue = queue.then(async () => {
        const hidden = [...new Set(packIds)].filter(id => {
            const pack = game.packs.get(id);
            return pack && isHiddenByDnd5e(pack);
        });
        if (!hidden.length) return;
        const current = game.settings.get("dnd5e", "packSourceConfiguration");
        await game.settings.set("dnd5e", "packSourceConfiguration",
            { ...current, ...Object.fromEntries(hidden.map(id => [id, true])) });
        const names = hidden.map(id => game.packs.get(id).title).join(", ");
        ui.notifications.info(game.i18n.format("DCM.Notify.Dnd5eSourcesEnabled", { names }));
    }).catch(err => error("Could not update the D&D 5e compendium sources", err));
}
