import { listEntries } from "./content.mjs";
import { index } from "./index.mjs";
import { joinUuid, log, splitUuid, warn } from "./lib.mjs";
import { getRules, isTypeEnabled } from "./rules.mjs";

/** Spell list pages loaded by the system, active modules or the world. They can't be unloaded. */
let fixedPages = null;

/** Lists registered by this module on this client. */
let registeredPages = [];

/** @returns {Set<string>} UUIDs of the spell list pages that are always loaded. */
export function getFixedSpellLists() {
    return fixedPages ??= new Set([
        ...(CONFIG.DND5E.SPELL_LISTS ?? []),
        ...[game.system, ...game.modules.filter(m => m.active), game.world]
            .flatMap(pkg => pkg.flags?.dnd5e?.spellLists ?? [])
    ]);
}

/** @returns {Set<string>} The compendiums those pages are in. */
export function getFixedSpellListPacks() {
    return new Set([...getFixedSpellLists()].map(uuid => splitUuid(uuid)?.pack).filter(id => game.packs.has(id)));
}

/**
 * UUIDs of the spell lists this module loads. Lists of compendiums that allow new entries are only known once
 * registerSpellLists has read them.
 */
export function getLoadedSpellLists() {
    return [...new Set([...index.getAllowedUuids("spelllist"), ...registeredPages])];
}

/** Registers the selected spell lists with D&D 5e. They can't be unregistered, so changes need a reload. */
export async function registerSpellLists() {
    if (!isTypeEnabled("spelllist")) return;
    const uuids = [];
    await Promise.all(Object.entries(getRules("spelllist")).map(async ([packId, rule]) => {
        if (!rule.on) return;
        if (!rule.auto) {
            uuids.push(...rule.ids.map(id => joinUuid("JournalEntry", packId, id)));
            return;
        }
        const pack = game.packs.get(packId);
        if (!pack) return;
        const entries = await listEntries("spelllist", pack);
        uuids.push(...entries.filter(e => !rule.ids.includes(e.id)).map(e => e.uuid));
    }));
    registeredPages = uuids.filter(uuid => game.packs.has(splitUuid(uuid)?.pack) && !getFixedSpellLists().has(uuid));
    for (const uuid of registeredPages) {
        dnd5e.registry.spellLists.register(uuid).catch(e => warn(`Spell list ${uuid} not loaded: ${e.message}`));
    }
    log(`Registered ${registeredPages.length} spell lists`);
}
