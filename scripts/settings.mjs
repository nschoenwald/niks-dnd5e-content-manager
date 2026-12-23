export const MODULE_NAME = "niks-dnd5e-content-manager"

/** Module ID used before the fork got its own ID (14.2.0); settings are migrated from it once. */
export const LEGACY_MODULE_NAME = "dnd5e-content-manager"
export const MODULE_LABEL = "DnD Content Manager"

const GROUP = {
    module: {groupLabel: "DCM.Group.Module", valuePath: "module", itemLabelPath: "moduleName"},
    compendium: {groupLabel: "DCM.Group.Compendium", valuePath: "compendium", itemLabelPath: "compendiumName"},
    source: {groupLabel: "DCM.Group.Source", valuePath: "source", itemLabelPath: "sourceName"},
    name: {groupLabel: "DCM.Group.Name", valuePath: "label"}
};

/** Groupings every type has, with the type's own ones between "Source" and "Name". */
const groups = (...own) => [GROUP.module, GROUP.compendium, GROUP.source, ...own, GROUP.name].map(g => ({...g}));

/**
 * Describes one managed content type.
 * - type: document type of the compendiums; subtypes: document subtypes it covers
 * - rules: setting with the rules per compendium (see rules.mjs)
 * - seen: setting with the entries the GM has already reviewed (see new-content.mjs)
 * - enabled: setting that switches filtering on for this type. Persisted, don't rename without a migration
 * - legacy: settings used before 14.7.0, only read by the migration
 */
function contentType(id, {type="Item", subtypes=[id], legacy=null, groups: own=groups(), ...data}) {
    return {type, subtypes, legacy, groups: own, rules: `${id}Rules`, seen: `${id}Seen`, ...data};
}

const legacyKeys = (sources, content, previous) => ({sources, content, previous});

/**
 * A global settings object for the module
 */
export const SETTINGS = {

    /** The content types the module manages, in tab order */
    itemtypes: ["class", "subclass", "race", "background", "feat", "items", "spell", "spelllist", "monster", "vehicle", "facility"],

    class: contentType("class", {
        label: "DCM.Type.Classes",
        icon: "systems/dnd5e/icons/svg/items/class.svg",
        enabled: "filterClasses",
        legacy: legacyKeys("classSources", "classes", "previousClassSelections")
    }),

    subclass: contentType("subclass", {
        label: "DCM.Type.Subclasses",
        icon: "systems/dnd5e/icons/svg/items/subclass.svg",
        enabled: "filtersubClasses",
        legacy: legacyKeys("subclassSources", "subclasses", "previousSubclassSelections"),
        groups: groups({groupLabel: "DCM.Group.Class", valuePath: "metadata"})
    }),

    race: contentType("race", {
        label: "DCM.Type.Species",
        icon: "systems/dnd5e/icons/svg/items/race.svg",
        enabled: "filterSpecies",
        legacy: legacyKeys("speciesSources", "species", "previousSpeciesSelections")
    }),

    background: contentType("background", {
        label: "DCM.Type.Backgrounds",
        icon: "systems/dnd5e/icons/svg/items/background.svg",
        enabled: "filterBackgrounds",
        legacy: legacyKeys("backgroundSources", "backgrounds", "previousBackgroundSelections")
    }),

    feat: contentType("feat", {
        label: "DCM.Type.Feats",
        icon: "systems/dnd5e/icons/svg/items/feature.svg",
        enabled: "filterFeats",
        legacy: legacyKeys("featSources", "feats", "previousFeatSelections"),
        groups: groups({groupLabel: "DCM.Group.FeatType", valuePath: "metadata"})
    }),

    items: contentType("items", {
        label: "DCM.Type.Items",
        icon: "systems/dnd5e/icons/svg/items/container.svg",
        enabled: "filterItems",
        subtypes: ["container", "consumable", "equipment", "loot", "tool", "weapon"],
        legacy: legacyKeys("itemSources", "items", "previousItemSelections"),
        groups: groups({groupLabel: "DCM.Group.Type", valuePath: "metadata"})
    }),

    spell: contentType("spell", {
        label: "DCM.Type.Spells",
        icon: "systems/dnd5e/icons/svg/items/spell.svg",
        enabled: "filterSpells",
        legacy: legacyKeys("spellSources", "spells", "previousSpellSelections"),
        groups: groups(
            {groupLabel: "DCM.Group.School", valuePath: "school"},
            {groupLabel: "DCM.Group.SpellLevel", valuePath: "levelInt", itemLabelPath: "level"}
        )
    }),

    spelllist: contentType("spelllist", {
        type: "JournalEntry",
        subtypes: ["spells"],
        label: "DCM.Type.SpellLists",
        icon: "systems/dnd5e/icons/svg/item-grant.svg",
        enabled: "filterSpellLists",
        legacy: legacyKeys("spellListSources", "spellLists", "previousSpellListSelections"),
        groups: [
            {...GROUP.module},
            {...GROUP.compendium},
            {groupLabel: "DCM.Group.Journal", valuePath: "source", itemLabelPath: "sourceName"},
            {groupLabel: "DCM.Group.Class", valuePath: "metadata"},
            {...GROUP.name}
        ]
    }),

    monster: contentType("monster", {
        type: "Actor",
        subtypes: ["npc"],
        label: "DCM.Type.Monsters",
        icon: "systems/dnd5e/icons/svg/monster.svg",
        enabled: "filterMonsters",
        legacy: legacyKeys("monsterSources", "monsters", "previousMonsterSelections"),
        groups: groups({groupLabel: "DCM.Group.Type", valuePath: "metadata"})
    }),

    vehicle: contentType("vehicle", {
        type: "Actor",
        label: "DCM.Type.Vehicles",
        icon: "systems/dnd5e/icons/svg/actors/vehicle.svg",
        enabled: "filterVehicles"
    }),

    facility: contentType("facility", {
        label: "DCM.Type.Facilities",
        icon: "systems/dnd5e/icons/svg/items/facility.svg",
        enabled: "filterFacilities",
        groups: groups(
            {groupLabel: "DCM.Group.Type", valuePath: "facilityType"},
            {groupLabel: "DCM.Group.Level", valuePath: "levelInt", itemLabelPath: "level"}
        )
    }),

    dataVersion: "dataVersion",
    notifyNewContent: "notifyNewContent",
    filterQuickInsert: "filterQuickInsert",
    filterSpotlight: "filterSpotlight",
    filterHeromancer: "filterHeromancer",
    injectCompendiumButtons: "injectCompendiumButtons",
    injectItemButton: "injectItemButton",
    playerHandbookOptions: "playerHandbookOptions",
    overrideCompendium: "overrideCompendium"
}

/**
 * Replaces the i18n keys in SETTINGS (type and grouping labels) with their
 * translations. Called once from the i18nInit hook; everything that displays these labels runs later.
 */
export function localizeSettingLabels() {
    const loc = key => (typeof key === "string" && key.startsWith("DCM.")) ? game.i18n.localize(key) : key;
    for (const type of SETTINGS.itemtypes) {
        const config = SETTINGS[type];
        config.label = loc(config.label);
        for (const group of config.groups ?? []) group.groupLabel = loc(group.groupLabel);
    }
}

/**
 * Writes that the server hasn't confirmed yet, keyed by setting path.
 * - value: the newest value set; reads return it so they see their own changes immediately
 * - inFlight: the write currently on its way to the server
 * - next: the single write queued behind it, or null. Further sets only replace `value`, so
 *   rapid changes (e.g. clicking many checkboxes) send at most one more update, not one each.
 * @type {Map<string, {value: *, inFlight: Promise, next: Promise|null}>}
 */
const pendingWrites = new Map();

/**
 * Whether a user may change this module's world settings. Mirrors Foundry's own check for
 * Setting documents, which allow any user with the "Modify Configuration Settings"
 * (SETTINGS_MODIFY) permission, not only Gamemasters.
 * @param {User} [user=game.user] - The user to check
 * @returns {boolean}
 */
export function canModifySettings(user = game.user) {
    return user?.can?.("SETTINGS_MODIFY") ?? false;
}

/**
 * Wrapper for game.settings.get that includes the module name.
 * Returns the value of a write that is still on its way to the server, so that
 * read-modify-write updates made in quick succession don't overwrite each other.
 * @param {string} path - The path of the setting
 * @returns {*} The value of the setting
 */
export function getSetting(path) {
    const pending = pendingWrites.get(path);
    if (pending) {
        return foundry.utils.deepClone(pending.value);
    }
    return game.settings.get(MODULE_NAME, path);
}

/**
 * Sets a world setting of this module, if the current user is allowed to.
 * Writes to the same key are sent one after another, so a second write never races
 * the first (e.g. two Setting documents being created for the same key). While a write is
 * on its way, later values are merged into one queued write that sends the newest value.
 * @param {string} path - The path of the setting
 * @param {*} value - The value of the setting
 * @param {object} [options]
 * @param {boolean} [options.rethrow=false] - Reject when the write fails, instead of only reporting it
 * @returns {Promise<void>} Resolves once the server has stored this value (or a newer one)
 */
export function setSetting(path, value, { rethrow = false } = {}) {
    const done = queueSetting(path, value);
    if (!rethrow) return done.then(() => {});
    return done.then(ok => {
        if (ok === false) throw new Error(`Setting "${path}" could not be saved`);
    });
}

function queueSetting(path, value) {
    if (!canModifySettings()) {
        console.debug(`${MODULE_LABEL} | Skipped setting "${path}": user lacks the SETTINGS_MODIFY permission`);
        return Promise.resolve();
    }

    const state = pendingWrites.get(path);
    if (state) {
        state.value = value;
        state.next ??= state.inFlight.then(() => {
            state.next = null;
            return sendWrite(path, state, state.value);
        });
        return state.next;
    }

    let result;
    try {
        result = game.settings.set(MODULE_NAME, path, value);
    } catch (err) {
        result = Promise.reject(err);
    }

    // Synchronous setter (unit test mocks): nothing to track
    if (!(result instanceof Promise)) {
        return Promise.resolve();
    }

    const newState = { value, inFlight: null, next: null };
    pendingWrites.set(path, newState);
    return trackWrite(path, newState, result);
}

/**
 * Sends a queued write to the server.
 * @param {string} path - The path of the setting
 * @param {object} state - The pending write state for this path
 * @param {*} value - The value to send
 * @returns {Promise<void>}
 */
function sendWrite(path, state, value) {
    let result;
    try {
        result = Promise.resolve(game.settings.set(MODULE_NAME, path, value));
    } catch (err) {
        result = Promise.reject(err);
    }
    return trackWrite(path, state, result);
}

/**
 * Reports a failed write and forgets the pending state once nothing more is queued.
 * @param {string} path - The path of the setting
 * @param {object} state - The pending write state for this path
 * @param {Promise} result - The server write
 * @returns {Promise<boolean>} False if the write failed; never rejects
 */
function trackWrite(path, state, result) {
    state.inFlight = result
        .then(() => true, err => {
            console.error(`${MODULE_LABEL} | Failed to save setting "${path}"`, err);
            ui.notifications?.error(game.i18n.format("DCM.Notify.SaveFailed", { module: MODULE_LABEL }));
            return false;
        })
        .then(ok => {
            // A write queued meanwhile registered on inFlight, so state.next is already set here
            if (!state.next && pendingWrites.get(path) === state) {
                pendingWrites.delete(path);
            }
            return ok;
        });
    return state.inFlight;
}
