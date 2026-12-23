import { splitUuid } from "./lib.mjs";
import { getSetting, setSetting, SETTINGS, MODULE_NAME } from "./settings.mjs";

/**
 * What a compendium contributes to a content type.
 * @typedef {object} PackRule
 * @property {boolean} on     Is the compendium a source? When off, the other values are only remembered.
 * @property {boolean} auto   false: only the entries in `ids` are allowed.
 *                            true: everything is allowed except the entries in `ids`, including future entries.
 * @property {string[]} ids   Entry IDs inside the compendium (see splitUuid).
 */

/** Data version since which rules are stored; worlds below it still have the old source and content lists. */
export const RULES_VERSION = 1;

/** A rule that allows nothing yet. */
export function emptyRule() {
    return { on: false, auto: false, ids: [] };
}

/** Whether a rule allows an entry, regardless of whether the compendium is switched on. */
export function ruleAllows(rule, id) {
    return rule.ids.includes(id) !== rule.auto;
}

/* -------------------------------------------- */
/*  Reading                                     */
/* -------------------------------------------- */

function isMigrated() {
    return getSetting(SETTINGS.dataVersion) >= RULES_VERSION;
}

/** Reads a setting that is no longer registered, straight from the world's Setting documents. */
function readLegacy(key) {
    const source = game.settings.storage.get("world")?.getSetting(`${MODULE_NAME}.${key}`)?._source.value;
    try {
        return typeof source === "string" ? JSON.parse(source) : source;
    } catch {
        return undefined;
    }
}

/**
 * Converts the lists used before 14.7.0 into rules, keeping what players see unchanged.
 * @param {string} type
 * @param {{sources: string[], content: string[], previous: object, enabled: boolean}} data
 * @returns {{rules: Record<string, PackRule>, enabled: boolean}}
 */
export function convertLegacyData(type, { sources, content, previous, enabled }) {
    const rules = {};
    const add = uuid => {
        const ref = splitUuid(uuid);
        if (!ref) return;
        const rule = rules[ref.pack] ??= emptyRule();
        if (!rule.ids.includes(ref.id)) rule.ids.push(ref.id);
    };
    for (const pack of sources ?? []) rules[pack] = { ...emptyRule(), on: true };
    (content ?? []).forEach(add);
    // Remembered selections only matter for compendiums that aren't sources right now
    for (const [pack, uuids] of Object.entries(previous ?? {})) {
        if (!rules[pack]?.on) (uuids ?? []).forEach(add);
    }

    const hasContent = !!content?.length;
    // Before 14.7.0 an enabled type without any content wasn't filtered, and selected spell lists were always loaded
    enabled = type === "spelllist" ? (!!enabled || hasContent) : (!!enabled && hasContent);
    return { rules, enabled };
}

/** The converted old data of a type in a world that hasn't been migrated yet. */
export function readLegacyType(type) {
    const { legacy, enabled } = SETTINGS[type];
    if (!legacy) return { rules: {}, enabled: false };
    return convertLegacyData(type, {
        sources: readLegacy(legacy.sources),
        content: readLegacy(legacy.content),
        previous: readLegacy(legacy.previous),
        enabled: readLegacy(enabled)
    });
}

/**
 * The rules of a content type. Treat the result as read-only and use updateRules to change it.
 * @param {string} type
 * @returns {Record<string, PackRule>}
 */
export function getRules(type) {
    return isMigrated() ? (getSetting(SETTINGS[type].rules) ?? {}) : readLegacyType(type).rules;
}

/** Whether a content type is filtered at all. */
export function isTypeEnabled(type) {
    return isMigrated() ? !!getSetting(SETTINGS[type].enabled) : readLegacyType(type).enabled;
}

/** IDs of the compendiums that are sources for a type. */
export function getSources(type) {
    return Object.entries(getRules(type)).filter(([, rule]) => rule.on).map(([pack]) => pack);
}

/* -------------------------------------------- */
/*  Writing                                     */
/* -------------------------------------------- */

/**
 * Changes a type's rules. Nothing is sent when the mutation changes nothing.
 * @param {string} type
 * @param {function(Record<string, PackRule>): void} mutate  Changes a copy of the rules in place.
 * @returns {Promise<void>}
 */
export function updateRules(type, mutate) {
    const current = getRules(type);
    const rules = foundry.utils.deepClone(current);
    mutate(rules);
    if (JSON.stringify(rules) === JSON.stringify(current)) return Promise.resolve();
    return setSetting(SETTINGS[type].rules, rules);
}

/** Switches filtering of a type on or off. */
export function setTypeEnabled(type, enabled) {
    return setSetting(SETTINGS[type].enabled, enabled);
}

/** Switches compendiums on or off as sources. Their selection is kept while they are off. */
export function setSourcesOn(type, packs, on) {
    return updateRules(type, rules => {
        for (const pack of packs) {
            if (on) (rules[pack] ??= emptyRule()).on = true;
            else if (rules[pack]) rules[pack].on = false;
        }
    });
}

/**
 * Applies allowed / not allowed to entries inside a set of rules.
 * @param {Record<string, PackRule>} rules  Changed in place.
 * @param {string[]} uuids
 * @param {boolean} allowed
 */
export function applyAllowed(rules, uuids, allowed) {
    const byPack = new Map();
    for (const uuid of uuids) {
        const ref = splitUuid(uuid);
        if (!ref) continue;
        if (!byPack.has(ref.pack)) byPack.set(ref.pack, []);
        byPack.get(ref.pack).push(ref.id);
    }
    for (const [pack, ids] of byPack) {
        const rule = rules[pack] ??= emptyRule();
        const listed = new Set(rule.ids);
        for (const id of ids) {
            if (allowed !== rule.auto) listed.add(id);
            else listed.delete(id);
        }
        rule.ids = [...listed];
    }
}

/** Allows or hides single entries. */
export function setAllowed(type, uuids, allowed) {
    return updateRules(type, rules => applyAllowed(rules, uuids, allowed));
}

/**
 * Switches a compendium between "only the selected entries" and "everything except the deselected entries".
 * The entries allowed right now stay the same; only what happens to future entries changes.
 * @param {PackRule} rule  Changed in place.
 * @param {boolean} auto
 * @param {string[]} entryIds  All entries of this type the compendium has now.
 */
export function convertRuleMode(rule, auto, entryIds) {
    if (rule.auto === auto) return;
    const listed = new Set(rule.ids);
    rule.ids = entryIds.filter(id => !listed.has(id));
    rule.auto = auto;
}
