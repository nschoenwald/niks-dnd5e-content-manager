import { isEntryOfType, listEntries, getPacksFor } from "./content.mjs";
import { joinUuid, splitUuid } from "./lib.mjs";
import { getRules, isTypeEnabled } from "./rules.mjs";
import { SETTINGS } from "./settings.mjs";

/**
 * Answers whether players may see an entry. Built from the rules on every client and rebuilt per type when a setting
 * changes (see live-update.mjs). All integrations ask isAllowed, so they can't disagree.
 */
export class DCMIndex {
    /** Content type by "<document type>.<subtype>". */
    #typeBySubtype = new Map();

    /** Active rules by content type, with the IDs as Sets. Types that aren't filtered are missing. */
    #active = new Map();

    constructor() {
        for (const type of SETTINGS.itemtypes) {
            const { type: documentName, subtypes } = SETTINGS[type];
            // Journals are never filtered: spell lists are loaded, not browsed
            if (documentName === "JournalEntry") continue;
            for (const subtype of subtypes) this.#typeBySubtype.set(`${documentName}.${subtype}`, type);
        }
    }

    /**
     * Rebuilds the index from the settings.
     * @param {string[]} [types]  Only these content types.
     */
    rebuild(types = SETTINGS.itemtypes) {
        for (const type of types) {
            if (!isTypeEnabled(type)) {
                this.#active.delete(type);
                continue;
            }
            const packs = new Map();
            for (const [pack, rule] of Object.entries(getRules(type))) {
                if (rule.on) packs.set(pack, { auto: rule.auto, ids: new Set(rule.ids) });
            }
            this.#active.set(type, packs);
        }
    }

    /** The content type managing a document type and subtype, or null. */
    getType(documentName, subtype) {
        return this.#typeBySubtype.get(`${documentName}.${subtype}`) ?? null;
    }

    /** Whether a type is filtered. */
    isFiltered(type) {
        return this.#active.has(type);
    }

    /** Whether a compendium is an active source for a type. */
    isSource(type, pack) {
        return this.#active.get(type)?.has(pack) ?? false;
    }

    /** Types that are filtered but allow nothing at all. */
    getEmptyTypes() {
        return [...this.#active].filter(([type, packs]) => type !== "spelllist"
            && ![...packs.values()].some(rule => rule.auto || rule.ids.size)).map(([type]) => type);
    }

    /**
     * Whether players may see an entry. World documents and unmanaged kinds (e.g. class features) are always allowed.
     * @param {object} entry
     * @param {string} entry.documentName  "Item" or "Actor".
     * @param {string} entry.type          Document subtype, e.g. "feat".
     * @param {string} entry.uuid
     * @param {string} [entry.featType]    For feats, system.type.value; read from the compendium index if missing.
     * @returns {boolean}
     */
    isAllowed({ documentName, type: subtype, uuid, featType }) {
        const type = this.getType(documentName, subtype);
        const packs = type && this.#active.get(type);
        if (!packs) return true;
        const ref = splitUuid(uuid);
        if (!ref) return true;

        const getEntry = id => game.packs.get(ref.pack)?.index.get(id);
        // Class and monster features are "feat" items too, but only real feats are managed
        if (type === "feat" && (featType ?? getEntry(ref.id)?.system?.type?.value) !== "feat") return true;

        const rule = packs.get(ref.pack);
        if (!rule) return false;

        // Contents of a container can't be selected on their own: they follow the outermost container
        let id = ref.id;
        if (type === "items") {
            for (let depth = 0; depth < 10; depth++) {
                const container = getEntry(id)?.system?.container;
                if (!container) break;
                id = container;
            }
        }
        return rule.ids.has(id) !== rule.auto;
    }

    /**
     * UUIDs of the allowed entries of a filtered type, from the loaded compendium indexes.
     * @param {string} type
     * @returns {string[]}
     */
    getAllowedUuids(type) {
        const documentName = SETTINGS[type].type;
        return [...(this.#active.get(type) ?? [])].flatMap(([packId, rule]) => {
            if (!rule.auto) return [...rule.ids].map(id => joinUuid(documentName, packId, id));
            // Pages aren't part of the index
            if (documentName === "JournalEntry") return [];
            return (game.packs.get(packId)?.index ?? [])
                .filter(d => isEntryOfType(type, d) && !rule.ids.has(d._id)).map(d => d.uuid);
        });
    }

    /**
     * The entries players may use, from the compendiums themselves: entries that no longer exist are left out. Without
     * filtering that's everything installed.
     * @param {string} type
     * @returns {Promise<string[]>}
     */
    async listAllowed(type) {
        const active = this.#active.get(type);
        const packs = getPacksFor(type).filter(p => !active || active.has(p.collection));
        const lists = await Promise.all(packs.map(async pack => {
            const rule = active?.get(pack.collection);
            const entries = await listEntries(type, pack);
            return entries.filter(e => !rule || rule.ids.has(e.id) !== rule.auto).map(e => e.uuid);
        }));
        return lists.flat();
    }
}

/** This client's index. */
export const index = new DCMIndex();
