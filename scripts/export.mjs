import { enableDnd5eSources } from "./dnd5e-sources.mjs";
import { error, log } from "./lib.mjs"
import { convertLegacyData, emptyRule, getRules, isTypeEnabled, setTypeEnabled, updateRules } from "./rules.mjs";
import { getSetting, MODULE_NAME, setSetting, SETTINGS } from "./settings.mjs"

/** Version of the file format. Files from before 14.7.0 have none. */
const FILE_VERSION = 2;

/** Settings that are exported as they are. Some are only registered with the module they belong to. */
const PLAIN_SETTINGS = [
    SETTINGS.notifyNewContent, SETTINGS.injectCompendiumButtons, SETTINGS.injectItemButton,
    SETTINGS.filterQuickInsert, SETTINGS.filterSpotlight, SETTINGS.filterHeromancer,
    SETTINGS.playerHandbookOptions, SETTINGS.overrideCompendium
];

const isRegistered = key => game.settings.settings.has(`${MODULE_NAME}.${key}`);

/** @returns {string} All settings as JSON. */
export function exportSettings() {
    return JSON.stringify({
        module: MODULE_NAME,
        version: FILE_VERSION,
        types: Object.fromEntries(SETTINGS.itemtypes
            .map(type => [type, { enabled: isTypeEnabled(type), rules: getRules(type) }])),
        settings: Object.fromEntries(PLAIN_SETTINGS.filter(isRegistered).map(key => [key, getSetting(key)]))
    }, null, 2);
}

const isObject = value => foundry.utils.getType(value) === "Object";
const strings = value => Array.isArray(value) ? value.filter(v => typeof v === "string") : [];

function cleanRules(rules) {
    return Object.fromEntries(Object.entries(isObject(rules) ? rules : {}).filter(([, r]) => isObject(r))
        .map(([pack, r]) => [pack, { ...emptyRule(), on: !!r.on, auto: !!r.auto, ids: strings(r.ids) }]));
}

/**
 * Reads a settings file of any version.
 * @param {string} json
 * @returns {{types: Record<string, {enabled: boolean, rules: object}>, settings: object}}
 * @throws {Error} If it isn't a settings file of this module.
 */
export function parseSettings(json) {
    let data = JSON.parse(json);
    // Files from before 14.7.0 were converted to JSON twice
    if (typeof data === "string") data = JSON.parse(data);
    if (!isObject(data)) throw new Error("Not a settings file");

    const types = {};
    if (isObject(data.types)) {
        for (const type of SETTINGS.itemtypes) {
            const entry = data.types[type];
            if (isObject(entry)) types[type] = { enabled: !!entry.enabled, rules: cleanRules(entry.rules) };
        }
    } else if (Array.isArray(data.itemtypes)) {
        for (const type of SETTINGS.itemtypes) {
            if (!isObject(data[type])) continue;
            const { sources, content, enabled } = data[type];
            types[type] = convertLegacyData(type, { sources: strings(sources), content: strings(content), enabled });
        }
    } else throw new Error("Not a settings file");

    const plain = isObject(data.settings) ? data.settings : data;
    const settings = Object.fromEntries(PLAIN_SETTINGS.filter(key => plain[key] !== undefined).map(key => [key, plain[key]]));
    return { types, settings };
}

/** Replaces the settings with those from a file. Types the file doesn't mention stay as they are. */
export async function importSettings(json) {
    const { types, settings } = parseSettings(json);
    const sources = [];
    for (const [type, { enabled, rules }] of Object.entries(types)) {
        await updateRules(type, current => {
            for (const pack of Object.keys(current)) delete current[pack];
            Object.assign(current, rules);
        });
        await setTypeEnabled(type, enabled);
        // Entries of a new source count as seen from its first check on
        await setSetting(SETTINGS[type].seen, {});
        if (enabled) sources.push(...Object.keys(rules).filter(pack => rules[pack].on));
    }
    for (const [key, value] of Object.entries(settings)) {
        const isSameType = isRegistered(key) && (typeof value === typeof getSetting(key));
        if (isSameType) await setSetting(key, value);
    }
    await enableDnd5eSources(sources);
    Hooks.callAll("dcm.recheckNewContent");
    log("Imported settings");
}

export class ExportDialog extends foundry.applications.api.DialogV2 {
    constructor() {
        super({
            window: { title: "DCM.Export.Title" },
            content: `<p>${game.i18n.localize("DCM.Export.Content")}</p>`,
            buttons: [{
                action: "submit",
                label: "DCM.Export.Download",
                default: true,
                callback: () => foundry.utils.saveDataToFile(exportSettings(), "application/json", "dcm-settings.json")
            }, {
                action: "cancel",
                label: "DCM.Common.Cancel"
            }]
        })
    }
}

export class ImportDialog extends foundry.applications.api.DialogV2 {
    constructor() {
        super({
            window: { title: "DCM.Import.Title" },
            content: `
                <p>${game.i18n.localize("DCM.Import.Content")}</p>
                <input type="file" name="file" accept=".json" aria-label="${game.i18n.localize("DCM.Import.Title")}">
            `,
            buttons: [{
                action: "submit",
                label: "DCM.Import.Import",
                default: true,
                callback: (event, button) => ImportDialog.#importFile(button.form.elements.file.files[0])
            }, {
                action: "cancel",
                label: "DCM.Common.Cancel"
            }]
        });
    }

    static async #importFile(file) {
        if (!file) {
            ui.notifications.warn(game.i18n.localize("DCM.Import.NoFile"));
            return;
        }
        try {
            await importSettings(await foundry.utils.readTextFromFile(file));
            ui.notifications.info(game.i18n.localize("DCM.Import.Success"));
            foundry.applications.instances.get("content-selector")?.refresh();
            foundry.applications.instances.get("compendium-selector")?.render();
        } catch (err) {
            error("Could not import settings", err);
            ui.notifications.error(game.i18n.localize("DCM.Import.ParseError"));
        }
    }
}
