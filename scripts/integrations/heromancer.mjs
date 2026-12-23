import { index } from "../index.mjs";
import { inPlaceFilter, isModuleActive, log } from "../lib.mjs";
import { getSetting, SETTINGS } from "../settings.mjs";

const DOCUMENT_TYPES = { raceDocs: "race", classDocs: "class", backgroundDocs: "background" };

/** Removes what isn't allowed from a list of folders ([{ folderName, docs: [...] }]), and folders left empty. */
function filterGroups(type, groups) {
    inPlaceFilter(groups, group => inPlaceFilter(group.docs,
        doc => index.isAllowed({ documentName: "Item", type, uuid: doc.uuid }), `Hero Mancer ${type}`) > 0,
    `Hero Mancer ${type} folder`, g => g?.folderName);
}

/** Filters the species, classes and backgrounds offered by Hero Mancer. */
export function patchHeromancer() {
    if (!isModuleActive("hero-mancer") || !getSetting(SETTINGS.filterHeromancer)) return;

    // The application class isn't exposed, so it is patched when its first window opens
    Hooks.once("renderHeroMancer", app => {
        const proto = Object.getPrototypeOf(app);
        const original = proto._prepareContext;
        proto._prepareContext = async function(...args) {
            const context = await original.apply(this, args);
            for (const [key, type] of Object.entries(DOCUMENT_TYPES)) {
                if (Array.isArray(context[key])) filterGroups(type, context[key]);
            }
            return context;
        };
        app.render({ force: true });
    });
    log("Filtering Hero Mancer");
}
