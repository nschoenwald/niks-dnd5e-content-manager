import { log, warn, error } from "./lib.mjs";
import { readLegacyType, RULES_VERSION } from "./rules.mjs";
import {
    canModifySettings, getSetting, setSetting, SETTINGS, MODULE_LABEL, MODULE_NAME, LEGACY_MODULE_NAME
} from "./settings.mjs";

const LEGACY_PREFIX = `${LEGACY_MODULE_NAME}.`;
const NEW_PREFIX = `${MODULE_NAME}.`;

/* -------------------------------------------- */
/*  Lists -> rules per compendium (14.7.0)      */
/* -------------------------------------------- */

/**
 * Converts the source and content lists used before 14.7.0 into rules. Until this has run, every client converts them
 * in memory (see rules.mjs), so players joining first see the right content too. The old Setting documents are kept,
 * so an older version of the module still finds them.
 */
export async function migrateToRules() {
    if (getSetting(SETTINGS.dataVersion) >= RULES_VERSION) return;
    const isResponsible = game.users.activeGM ? game.users.activeGM.isSelf : canModifySettings();
    if (!isResponsible) return;

    // Read everything first: the "enabled" settings are overwritten below
    const converted = SETTINGS.itemtypes.map(type => [type, readLegacyType(type)]);
    for (const [type, { rules, enabled }] of converted) {
        // New worlds have nothing to convert
        if (Object.keys(rules).length) await setSetting(SETTINGS[type].rules, rules, { rethrow: true });
        if (enabled !== getSetting(SETTINGS[type].enabled)) {
            await setSetting(SETTINGS[type].enabled, enabled, { rethrow: true });
        }
    }
    await setSetting(SETTINGS.dataVersion, RULES_VERSION, { rethrow: true });
    log("Migration: converted sources and selections to rules per compendium");
}

/* -------------------------------------------- */
/*  Migration from the old module ID (14.2.0)   */
/* -------------------------------------------- */


/**
 * Points compendium references inside a stored setting value at this module's journal pack.
 * @param {string|null} raw - The raw JSON string stored for the setting.
 * @returns {string|null}
 */
function renameLegacyReferences(raw) {
    if (typeof raw !== "string") return raw;
    return raw.replaceAll(`Compendium.${LEGACY_MODULE_NAME}.`, `Compendium.${MODULE_NAME}.`);
}

/**
 * Copies client-scope settings (browser localStorage) saved under the old module ID to the new ID.
 * Runs at the start of init, before the settings are registered. Keys that already exist are left alone.
 */
export function migrateLegacyClientSettings() {
    try {
        const legacyKeys = [];
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key?.startsWith(LEGACY_PREFIX)) legacyKeys.push(key);
        }
        for (const key of legacyKeys) {
            const newKey = NEW_PREFIX + key.slice(LEGACY_PREFIX.length);
            if (localStorage.getItem(newKey) !== null) continue;
            localStorage.setItem(newKey, renameLegacyReferences(localStorage.getItem(key)));
            log(`Migration: copied client setting ${key} to ${newKey}`);
        }
    } catch (e) {
        warn(`Could not migrate client settings from ${LEGACY_MODULE_NAME}: ${e.message}`);
    }
}

/**
 * Copies world and user settings saved under the old module ID ("dnd5e-content-manager", shared with
 * jennis0's original) to the new ID. Only the active GM writes them, and only keys without a value under
 * the new ID are copied, so this runs once per world and never overwrites newer choices.
 * The old Setting documents are kept, so the original module still works if it is reinstalled.
 * @returns {Promise<boolean>} True if settings were copied and the page is reloading.
 */
export async function migrateLegacyWorldSettings() {
    if (game.modules.get(LEGACY_MODULE_NAME)?.active) {
        ui.notifications.warn(game.i18n.format("DCM.Migration.BothActive", { module: MODULE_LABEL }), { permanent: true });
    }
    if (!game.users.activeGM?.isSelf || (getSetting(SETTINGS.dataVersion) >= RULES_VERSION)) return false;

    const storage = game.settings.storage.get("world");
    const toCreate = [];
    for (const setting of storage) {
        if (!setting.key.startsWith(LEGACY_PREFIX)) continue;
        const key = NEW_PREFIX + setting.key.slice(LEGACY_PREFIX.length);
        if (storage.getSetting(key, setting.user)) continue;
        toCreate.push({ key, value: renameLegacyReferences(setting._source.value), user: setting.user });
    }
    if (!toCreate.length) return false;

    try {
        await Setting.implementation.createDocuments(toCreate);
    } catch (e) {
        error(`Could not migrate settings from ${LEGACY_MODULE_NAME}`, e);
        ui.notifications.error(game.i18n.format("DCM.Migration.Failed", { module: MODULE_LABEL }), { permanent: true });
        return false;
    }
    log(`Migration: copied ${toCreate.length} settings from ${LEGACY_MODULE_NAME}`);
    ui.notifications.info(game.i18n.format("DCM.Migration.Done", { module: MODULE_LABEL }));
    foundry.utils.debouncedReload();
    return true;
}
