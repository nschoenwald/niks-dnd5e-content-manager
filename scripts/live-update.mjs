import { index } from "./index.mjs";
import { rebuildSpotlight } from "./integrations/spotlight.mjs";
import { SETTINGS } from "./settings.mjs";

/** Content types whose settings changed since the last refresh. */
const changedTypes = new Set();

/**
 * Called on every client when a rule or filter setting changed, so players see the change without reloading.
 * The index is updated right away; open windows follow once a burst of changes is over.
 * @param {string[]} [types]
 */
export function onRulesChanged(types = SETTINGS.itemtypes) {
    // Settings that change before ready are read by the first full rebuild
    if (!game.ready) return;
    index.rebuild(types);
    types.forEach(t => changedTypes.add(t));
    refreshWindows();
    rebuildSpotlight();
}

const refreshWindows = foundry.utils.debounce(() => {
    const documents = new Set([...changedTypes].map(t => SETTINGS[t].type));
    changedTypes.clear();
    if (!documents.has("Item") && !documents.has("Actor")) return;
    for (const app of foundry.applications.instances.values()) {
        if (app instanceof dnd5e.applications.CompendiumBrowser && app.rendered) app.render({ parts: ["results"] });
    }
}, 300);
