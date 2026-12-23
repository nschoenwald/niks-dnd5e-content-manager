/**
 * Shared mock for the FoundryVTT and dnd5e globals used across tests. The globals some files need while they are being
 * loaded (application base classes, debounce) are set on import, so import this file first.
 *
 * Call `setupFoundryMocks()` in beforeEach to get a clean state. The returned `settingsStore` Map is the backing store
 * of this module's settings; `systemStore` is the one of dnd5e's.
 */

/** Foundry's Collection: a Map whose iteration helpers work on the values. */
export class Collection extends Map {
    filter(fn) { return [...this.values()].filter(fn); }
    find(fn) { return [...this.values()].find(fn); }
    map(fn) { return [...this.values()].map(fn); }
    [Symbol.iterator]() { return this.values(); }
}

/** A compendium with index entries: `{ _id, name, type, system }`. */
export function makePack(id, entries = [], { type = "Item", packageType = "module" } = {}) {
    const [packageName, name] = id.split(".");
    const index = new Collection(entries.map(e => [e._id, { name: e._id, ...e, uuid: `Compendium.${id}.${type}.${e._id}` }]));
    return {
        collection: id, documentName: type, title: name, index,
        metadata: { id, name, type, packageType, packageName },
        getIndex: async () => index
    };
}

export function setPacks(...packs) {
    game.packs = new Collection(packs.map(p => [p.collection, p]));
}

const getType = value => Array.isArray(value) ? "Array" : (value && typeof value === "object") ? "Object" : typeof value;

/** Just enough of ApplicationV2 to prepare contexts. */
class ApplicationV2 {
    tabGroups = {};
    rendered = 0;
    async _prepareContext() { return {}; }
    async render() { this.rendered++; return this; }
    async close() { this.closed = true; }
}

globalThis.foundry = {
    utils: {
        deepClone: value => structuredClone(value),
        getType,
        debounce: fn => fn,
        escapeHTML: text => text
    },
    applications: {
        api: { ApplicationV2, DialogV2: ApplicationV2, HandlebarsApplicationMixin: Base => class extends Base {} },
        instances: new Map()
    }
};

export function setupFoundryMocks() {
    const settingsStore = new Map([["dataVersion", 1]]);
    const systemStore = new Map([["packSourceConfiguration", {}]]);
    const legacyStore = new Map();
    const storeOf = namespace => namespace === "dnd5e" ? systemStore : settingsStore;

    globalThis.game = {
        ready: true,
        userId: "gm",
        settings: {
            get: (namespace, key) => storeOf(namespace).get(key),
            set: (namespace, key, value) => void storeOf(namespace).set(key, value),
            settings: { has: () => true },
            storage: new Map([["world", {
                getSetting: key => legacyStore.has(key) ? { _source: { value: legacyStore.get(key) } } : undefined
            }]])
        },
        // Returns the key, so tests can assert which message was shown
        i18n: { lang: "en", localize: key => key, format: (key, data = {}) => `${key} ${JSON.stringify(data)}` },
        modules: new Collection(),
        packs: new Collection(),
        users: { activeGM: { isSelf: true } },
        user: {
            role: 4,
            permissions: {},
            // Like Foundry: Gamemasters have every permission, others need it granted
            can(permission) {
                return this.role >= 4 || this.permissions[permission] === true;
            }
        }
    };
    globalThis.CONFIG = {};
    globalThis.Hooks = { on() {}, once() {}, callAll() {} };
    globalThis.dnd5e = {
        applications: {
            settings: {
                CompendiumBrowserSettingsConfig: {
                    isSourceEnabled: pack => systemStore.get("packSourceConfiguration")[pack.collection] !== false
                }
            }
        }
    };
    globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } };
    foundry.applications.instances = new Map();

    /** Stores a setting the way worlds from before 14.7.0 have it. */
    const setLegacy = (key, value) => legacyStore.set(`niks-dnd5e-content-manager.${key}`, JSON.stringify(value));
    return { settingsStore, systemStore, setLegacy };
}

// One of Foundry's own String extensions
String.prototype.slugify ??= function() { return this.toLowerCase().replaceAll(" ", "-"); };

setupFoundryMocks();
