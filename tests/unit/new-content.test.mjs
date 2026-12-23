import { beforeEach, describe, expect, it } from "vitest";
import { makePack, setPacks, setupFoundryMocks } from "../mocks/foundry.mjs";
import { enableDnd5eSources } from "../../scripts/dnd5e-sources.mjs";
import { exportSettings, importSettings, parseSettings } from "../../scripts/export.mjs";
import { checkNewContent, getNewContentCount, getNewUuids, markSeen } from "../../scripts/new-content.mjs";

const spells = (...ids) => ids.map(_id => ({ _id, type: "spell" }));
let store, system;
beforeEach(() => {
    ({ settingsStore: store, systemStore: system } = setupFoundryMocks());
    store.set("filterSpells", true);
    store.set("spellRules", { "m.on": { on: true, auto: false, ids: ["a"] } });
});

describe("new content", () => {
    it("treats everything as known on the first check", async () => {
        setPacks(makePack("m.on", spells("a", "b")), makePack("m.other", spells("x")));
        expect(await checkNewContent()).toEqual([]);
        const seen = store.get("spellSeen");
        expect(seen.entries).toEqual({ "m.on": "a b" });
        expect(seen.packs.toSorted()).toEqual(["m.on", "m.other"]);
    });

    it("reports new entries of sources and new compendiums until they are reviewed", async () => {
        setPacks(makePack("m.on", spells("a", "b")));
        await checkNewContent();
        setPacks(makePack("m.on", spells("a", "b", "c")), makePack("m.new", spells("x", "y")), makePack("m.none", []));

        const [found] = await checkNewContent();
        expect(found.sources[0].entries.map(e => e.id)).toEqual(["c"]);
        expect(found.packs.map(p => [p.pack.collection, p.count])).toEqual([["m.new", 2]]);
        expect(getNewContentCount()).toBe(2);
        expect([...getNewUuids("spell")]).toEqual(["Compendium.m.on.Item.c"]);

        await markSeen("spell", { "m.on": found.sources[0].allIds, "m.new": null });
        expect(await checkNewContent()).toEqual([]);
    });

    it("skips entries already selected by hand and types without filtering", async () => {
        setPacks(makePack("m.on", spells("a")));
        await checkNewContent();
        setPacks(makePack("m.on", spells("a", "c")));
        store.set("spellRules", { "m.on": { on: true, auto: false, ids: ["a", "c"] } });
        expect(await checkNewContent()).toEqual([]);
        store.set("spellRules", {});
        store.set("filterSpells", false);
        expect(await checkNewContent()).toEqual([]);
    });

    it("does nothing for players", async () => {
        game.user.role = 1;
        setPacks(makePack("m.on", spells("a")));
        await checkNewContent();
        expect(store.has("spellSeen")).toBe(false);
    });
});

describe("dnd5e's compendium sources", () => {
    it("are switched on when needed and never off", async () => {
        setPacks(makePack("m.a"), makePack("m.b"), makePack("m.c"));
        system.set("packSourceConfiguration", { "m.a": false, "m.b": false });
        await Promise.all([enableDnd5eSources(["m.a", "m.c", "m.missing"]), enableDnd5eSources(["m.a"])]);
        expect(system.get("packSourceConfiguration")).toEqual({ "m.a": true, "m.b": false });
    });
});

describe("export and import", () => {
    it("restores what it exported", async () => {
        store.set("overrideCompendium", "m.journals");
        const json = exportSettings();
        store.set("spellRules", {});
        store.set("filterSpells", false);
        store.set("overrideCompendium", "none");
        await importSettings(json);
        expect(store.get("spellRules")).toEqual({ "m.on": { on: true, auto: false, ids: ["a"] } });
        expect(store.get("filterSpells")).toBe(true);
        expect(store.get("overrideCompendium")).toBe("m.journals");
    });

    it("reads files from before 14.7.0", () => {
        const old = { itemtypes: ["spell"], spell: { sources: ["m.on"], content: ["Compendium.m.on.Item.a"], enabled: true } };
        const { types } = parseSettings(JSON.stringify(JSON.stringify(old)));
        expect(types).toEqual({ spell: { enabled: true, rules: { "m.on": { on: true, auto: false, ids: ["a"] } } } });
    });

    it("rejects other files", () => {
        for (const json of ["{}", "[]", "nope", "null"]) expect(() => parseSettings(json)).toThrow();
    });
});
