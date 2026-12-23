import { beforeEach, describe, expect, it } from "vitest";
import { setupFoundryMocks } from "../mocks/foundry.mjs";
import * as rules from "../../scripts/rules.mjs";
import { joinUuid, splitUuid } from "../../scripts/lib.mjs";
import { migrateToRules } from "../../scripts/migrations.mjs";
import { clearRules } from "../../scripts/apps/clear.mjs";
import { SETTINGS } from "../../scripts/settings.mjs";

const uuid = (pack, id) => `Compendium.${pack}.Item.${id}`;
let store, setLegacy;
beforeEach(() => ({ settingsStore: store, setLegacy } = setupFoundryMocks()));

describe("UUIDs", () => {
    it("splits current, old and journal page UUIDs", () => {
        expect(splitUuid(uuid("a.b", "x"))).toEqual({ pack: "a.b", id: "x" });
        expect(splitUuid("Compendium.a.b.x")).toEqual({ pack: "a.b", id: "x" });
        expect(splitUuid("Compendium.a.b.JournalEntry.j.JournalEntryPage.p")).toEqual({ pack: "a.b", id: "j.p" });
    });

    it("returns null for world documents and nonsense", () => {
        for (const value of ["Item.x", "Actor.a.Item.x", "", null, undefined]) expect(splitUuid(value)).toBeNull();
    });

    it("joins what it split", () => {
        for (const [name, value] of [["Item", uuid("a.b", "x")], ["JournalEntry", "Compendium.a.b.JournalEntry.j.JournalEntryPage.p"]]) {
            const { pack, id } = splitUuid(value);
            expect(joinUuid(name, pack, id)).toBe(value);
        }
    });
});

describe("rules", () => {
    it("keeps the selection while a source is off", async () => {
        await rules.setSourcesOn("spell", ["a.b"], true);
        await rules.setAllowed("spell", [uuid("a.b", "x")], true);
        await rules.setSourcesOn("spell", ["a.b"], false);
        await rules.setSourcesOn("spell", ["a.b"], true);
        expect(store.get("spellRules")).toEqual({ "a.b": { on: true, auto: false, ids: ["x"] } });
    });

    it("doesn't bring back entries deselected earlier", async () => {
        await rules.setAllowed("spell", [uuid("a.b", "x"), uuid("a.b", "y")], true);
        await rules.setAllowed("spell", [uuid("a.b", "x")], false);
        await rules.setSourcesOn("spell", ["a.b"], true);
        expect(store.get("spellRules")["a.b"].ids).toEqual(["y"]);
    });

    it("stores exceptions for sources that allow new entries", async () => {
        store.set("spellRules", { "a.b": { on: true, auto: true, ids: [] } });
        await rules.setAllowed("spell", [uuid("a.b", "x")], false);
        const rule = store.get("spellRules")["a.b"];
        expect(rules.ruleAllows(rule, "x")).toBe(false);
        expect(rules.ruleAllows(rule, "future")).toBe(true);
    });

    it("changes the mode without changing what is allowed now", () => {
        const rule = { on: true, auto: false, ids: ["x", "gone"] };
        rules.convertRuleMode(rule, true, ["x", "y"]);
        expect(rule).toEqual({ on: true, auto: true, ids: ["y"] });
        rules.convertRuleMode(rule, false, ["x", "y"]);
        expect(rule).toEqual({ on: true, auto: false, ids: ["x"] });
    });

    it("clears sources, selections or both", () => {
        const make = () => ({ a: { on: true, auto: true, ids: ["x"] }, b: { on: false, auto: false, ids: ["y"] } });
        const clear = what => { const r = make(); clearRules(r, what); return r; };
        expect(clear({ sources: true })).toEqual({ a: { on: false, auto: true, ids: ["x"] }, b: make().b });
        expect(clear({ selections: true })).toEqual({ a: { on: true, auto: false, ids: [] } });
        expect(clear({ sources: true, selections: true })).toEqual({});
        expect(clear({})).toEqual(make());
    });
});

describe("settings from before 14.7.0", () => {
    beforeEach(() => {
        store.set("dataVersion", 0);
        setLegacy("spellSources", ["a.b", "a.empty"]);
        setLegacy("spells", [uuid("a.b", "x"), "Item.world"]);
        setLegacy("previousSpellSelections", { "a.b": [uuid("a.b", "old")], "a.off": [uuid("a.off", "z")] });
        setLegacy("filterSpells", true);
        setLegacy("filterFeats", true);
    });

    const expected = {
        "a.b": { on: true, auto: false, ids: ["x"] },
        "a.empty": { on: true, auto: false, ids: [] },
        "a.off": { on: false, auto: false, ids: ["z"] }
    };

    it("are readable before the migration", () => {
        expect(rules.getRules("spell")).toEqual(expected);
        expect(rules.isTypeEnabled("spell")).toBe(true);
        expect(rules.getRules("vehicle")).toEqual({});
    });

    it("are migrated once, with the version written last", async () => {
        await migrateToRules();
        expect(store.get("spellRules")).toEqual(expected);
        expect([...store.keys()].at(0)).toBe("dataVersion");
        expect(store.get("dataVersion")).toBe(1);
        expect(rules.getRules("spell")).toEqual(expected);
    });

    it("switch off filters that had no content and did nothing", async () => {
        await migrateToRules();
        expect(store.get("filterFeats")).toBe(false);
        expect(store.get("filterSpells")).toBe(true);
    });

    it("keep loading selected spell lists even if the switch was off", () => {
        const content = ["Compendium.a.b.JournalEntry.j.JournalEntryPage.p"];
        expect(rules.convertLegacyData("spelllist", { sources: ["a.b"], content, enabled: false }).enabled).toBe(true);
    });

    it("are left to the active GM", async () => {
        game.users.activeGM = { isSelf: false };
        await migrateToRules();
        expect(store.get("dataVersion")).toBe(0);
    });

    it("don't finish when a write fails", async () => {
        const set = game.settings.set;
        game.settings.set = async (ns, key, value) => {
            if (key === "spellRules") throw new Error("offline");
            return set(ns, key, value);
        };
        const log = console.error;
        console.error = () => {};
        await expect(migrateToRules()).rejects.toThrow();
        console.error = log;
        expect(store.get("dataVersion")).toBe(0);
    });
});

it("defines every setting key once", () => {
    const keys = SETTINGS.itemtypes.flatMap(t => [SETTINGS[t].rules, SETTINGS[t].seen, SETTINGS[t].enabled]);
    expect(new Set(keys).size).toBe(keys.length);
});
