import { getPacksFor, listEntries } from "./content.mjs";
import { index } from "./index.mjs";
import { error } from "./lib.mjs";
import { getRules, isTypeEnabled, ruleAllows } from "./rules.mjs";
import { canModifySettings, getSetting, setSetting, SETTINGS } from "./settings.mjs";

/**
 * Finds entries and compendiums that were added since the GM last looked. Per content type, the "seen" setting stores
 * the known compendiums and, for sources, the IDs of their known entries as one space-separated string.
 * @typedef {object} SeenData
 * @property {string[]} packs
 * @property {Record<string, string>} entries
 *
 * @typedef {object} NewContent
 * @property {string} type
 * @property {Array<{pack: CompendiumCollection, auto: boolean, entries: object[], allIds: string[]}>} sources
 *   Sources with new entries. `allIds` is what the compendium holds now.
 * @property {Array<{pack: CompendiumCollection, count: number}>} packs  Compendiums that weren't there before.
 */

/** Spell lists would need every journal loaded at login, so they are left out. */
const CHECKED_TYPES = SETTINGS.itemtypes.filter(t => t !== "spelllist");

/** Result of the last check. @type {NewContent[]} */
let latest = [];

/** Number of new entries and compendiums found by the last check. */
export function getNewContentCount() {
    return latest.reduce((n, t) => n + t.packs.length + t.sources.reduce((m, s) => m + s.entries.length, 0), 0);
}

/** UUIDs of the new entries of a type, for marking them in the menus. */
export function getNewUuids(type) {
    return new Set(latest.find(t => t.type === type)?.sources.flatMap(s => s.entries.map(e => e.uuid)));
}

const getSeen = type => {
    const seen = getSetting(SETTINGS[type].seen) ?? {};
    return { packs: seen.packs ? [...seen.packs] : null, entries: { ...(seen.entries ?? {}) } };
};

/**
 * Compares the installed compendiums with what the GM has seen. Anything without a record (first use, or a source
 * that was just added) counts as seen from now on.
 * @returns {Promise<NewContent[]>}
 */
export async function checkNewContent() {
    if (!canModifySettings()) return [];
    const result = [];
    for (const type of CHECKED_TYPES) {
        if (!isTypeEnabled(type)) continue;
        const found = { type, sources: [], packs: [] };
        const seen = getSeen(type);
        const rules = getRules(type);
        const firstCheck = !seen.packs;
        const known = new Set(seen.packs);
        let baseline = false;

        await Promise.all(getPacksFor(type).map(async pack => {
            const id = pack.collection;
            const rule = rules[id];
            if (!rule?.on) {
                if (known.has(id)) return;
                const count = (firstCheck || rule) ? 0 : (await listEntries(type, pack)).length;
                // An empty compendium stays unknown, so it is reported once it holds something
                if (count) found.packs.push({ pack, count });
                else if (firstCheck || rule) {
                    known.add(id);
                    baseline = true;
                }
                return;
            }
            const entries = await listEntries(type, pack);
            const allIds = entries.map(e => e.id);
            if (!known.has(id)) {
                known.add(id);
                baseline = true;
            }
            if (seen.entries[id] === undefined) {
                seen.entries[id] = allIds.join(" ");
                baseline = true;
                return;
            }
            const seenIds = new Set(seen.entries[id].split(" "));
            // Entries picked by hand in the meantime don't need a review
            const fresh = entries.filter(e => !seenIds.has(e.id) && (rule.auto || !ruleAllows(rule, e.id)));
            if (fresh.length) found.sources.push({ pack, auto: rule.auto, entries: fresh, allIds });
        }));

        if (baseline) await setSetting(SETTINGS[type].seen, { packs: [...known], entries: seen.entries });
        if (found.sources.length || found.packs.length) {
            const byTitle = (a, b) => a.pack.title.localeCompare(b.pack.title, game.i18n.lang);
            found.sources.sort(byTitle);
            found.packs.sort(byTitle);
            result.push(found);
        }
    }
    latest = result;
    Hooks.callAll("dcm.newContentChecked", getNewContentCount());
    return result;
}

/**
 * Remembers compendium contents as reviewed.
 * @param {string} type
 * @param {Record<string, string[]|null>} packs  Entry IDs by compendium; null only marks the compendium as known.
 */
export function markSeen(type, packs) {
    const seen = getSeen(type);
    const known = new Set(seen.packs);
    for (const [id, ids] of Object.entries(packs)) {
        known.add(id);
        if (ids) seen.entries[id] = ids.join(" ");
    }
    // Without a first check yet, leave the list open so that check records every other installed compendium
    return setSetting(SETTINGS[type].seen, { ...(seen.packs ? { packs: [...known] } : {}), entries: seen.entries });
}

const recheck = foundry.utils.debounce(() => {
    checkNewContent().catch(err => error("Could not check for new content", err));
}, 2000);

/** Starts checking: shortly after login and whenever a compendium changes. Only for users who can act on it. */
export function initNewContentCheck() {
    if (!canModifySettings()) return;
    Hooks.on("updateCompendium", recheck);
    Hooks.on("dcm.recheckNewContent", recheck);

    // Let D&D 5e load its indexes first, so they aren't requested twice
    setTimeout(async () => {
        try {
            await checkNewContent();
        } catch (err) {
            error("Could not check for new content", err);
            return;
        }
        const count = getNewContentCount();
        if (count && getSetting(SETTINGS.notifyNewContent)) {
            ui.notifications.info(game.i18n.format("DCM.NewContent.Notification", { count }));
        }
    }, 5000);

    const empty = index.getEmptyTypes().map(type => SETTINGS[type].label);
    if (empty.length) {
        ui.notifications.warn(game.i18n.format("DCM.Notify.NothingAllowed", { types: empty.join(", ") }));
    }
}
