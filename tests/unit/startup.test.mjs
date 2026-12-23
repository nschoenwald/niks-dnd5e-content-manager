import { expect, it, vi } from "vitest";
import { makePack, setPacks, setupFoundryMocks } from "../mocks/foundry.mjs";

const ID = "niks-dnd5e-content-manager";

it("starts with settings from before 14.7.0 and filters the Compendium Browser", async () => {
    vi.useFakeTimers();
    const { settingsStore, setLegacy } = setupFoundryMocks();
    settingsStore.clear();
    const hooks = {};
    Hooks.once = Hooks.on = (name, fn) => (hooks[name] ??= []).push(fn);
    const run = async name => { for (const fn of hooks[name] ?? []) await fn(); };

    // Registered settings return their default, like in Foundry
    const registered = new Map();
    Object.assign(game.settings, {
        settings: registered,
        register: (ns, key, data) => registered.set(`${ns}.${key}`, data),
        registerMenu: () => {},
        get: (ns, key) => {
            if (ns === "dnd5e") return {};
            if (!registered.has(`${ns}.${key}`)) throw new Error(`${key} is not registered`);
            return settingsStore.has(key) ? settingsStore.get(key) : registered.get(`${ns}.${key}`).default;
        }
    });
    const world = game.settings.storage.get("world");
    world[Symbol.iterator] = [][Symbol.iterator];
    globalThis.localStorage = { length: 0 };
    game.modules.set(ID, { id: ID });
    game.system = { flags: {} };
    game.world = { flags: {} };
    CONFIG.DND5E = { SPELL_LISTS: [] };
    CONFIG.Item = {};
    CONFIG.Actor = {};

    const documents = ["zap", "ban"].map(id => ({ _id: id, type: "spell", uuid: `Compendium.m.items.Item.${id}` }));
    setPacks(makePack("m.items", documents));
    class CompendiumBrowser {
        static async fetch() { return documents; }
        async _prepareResultsContext() {}
    }
    dnd5e.applications.CompendiumBrowser = CompendiumBrowser;
    dnd5e.settings = { rulesVersion: "modern" };
    setLegacy("spellSources", ["m.items"]);
    setLegacy("spells", [documents[0].uuid]);
    setLegacy("filterSpells", true);
    const errors = vi.spyOn(console, "error");

    await import("../../scripts/dcm.mjs");
    for (const name of ["init", "i18nInit", "setup", "ready"]) await run(name);

    expect(errors).not.toHaveBeenCalled();
    expect(settingsStore.get("dataVersion")).toBe(1);
    expect(settingsStore.get("spellRules")).toEqual({ "m.items": { on: true, auto: false, ids: ["zap"] } });
    const visible = await CompendiumBrowser.fetch({ documentName: "Item" });
    expect(visible.map(d => d._id)).toEqual(["zap"]);
    // Read by Nik's DnD5e Tweaks
    expect(game.settings.get(ID, "spells")).toEqual([documents[0].uuid]);
    expect(game.settings.get(ID, "spellLists")).toEqual([]);
    expect(await game.modules.get(ID).api.listAllowed("spell")).toEqual([documents[0].uuid]);

    await vi.runAllTimersAsync();
    expect(settingsStore.get("spellSeen").entries).toEqual({ "m.items": "zap ban" });
    expect(errors).not.toHaveBeenCalled();
    vi.useRealTimers();
});
