import { beforeEach, describe, expect, it } from "vitest";
import { makePack, setPacks, setupFoundryMocks } from "../mocks/foundry.mjs";
import { ContentSelector } from "../../scripts/apps/content-selector.mjs";
import { NewContentReview } from "../../scripts/apps/new-content.mjs";
import { SourceSelector } from "../../scripts/apps/source-selector.mjs";
import { checkNewContent } from "../../scripts/new-content.mjs";
import { SETTINGS } from "../../scripts/settings.mjs";

const TYPES = { items: "weapon", spelllist: "spells", monster: "npc" };
const FEAT = { type: { value: "feat", subtype: "origin" } };
let store, system;

beforeEach(() => {
    ({ settingsStore: store, systemStore: system } = setupFoundryMocks());
    CONFIG.Item = { typeLabels: {} };
    CONFIG.DND5E = {
        featureTypes: { feat: { subtypes: { origin: "Origin" } } }, spellLevels: { 0: "Cantrip" },
        spellSchools: {}, creatureTypes: {}, facilities: { types: { basic: { label: "Basic" } } }, SPELL_LISTS: []
    };
    game.modules.set("m", { id: "m", title: "Module", flags: {} });
    game.system = { flags: {} };
    game.world = { flags: {} };
    dnd5e.registry = { classes: { get: () => undefined } };
    const entries = SETTINGS.itemtypes.map(t => ({ _id: t, name: t, type: TYPES[t] ?? t, system: t === "feat" ? FEAT : {} }));
    const lists = makePack("m.lists", [], { type: "JournalEntry" });
    lists.getDocuments = async () => [{
        id: "j", name: "Lists",
        pages: [{
            id: "p", name: "Wizard", type: "spells", parent: { uuid: "Compendium.m.lists.JournalEntry.j", name: "Lists" }, system: { identifier: "wizard", type: "class" },
            uuid: "Compendium.m.lists.JournalEntry.j.JournalEntryPage.p"
        }]
    }];
    setPacks(makePack("m.items", entries), makePack("m.actors", entries, { type: "Actor" }), lists);
    for (const type of SETTINGS.itemtypes) {
        const { type: documentName, rules, enabled } = SETTINGS[type];
        const pack = { Item: "m.items", Actor: "m.actors", JournalEntry: "m.lists" }[documentName];
        store.set(enabled, true);
        store.set(rules, { [pack]: { on: true, auto: false, ids: [type === "spelllist" ? "j.p" : type] } });
    }
});

describe.each(SETTINGS.itemtypes)("menus for %s", type => {
    it("list and tick the selected entry", async () => {
        const { entries, enabled } = await new ContentSelector({ tab: type })._prepareContext({});
        expect(enabled).toBe(true);
        const rows = entries.flatMap(g => g.entries);
        expect(rows).toHaveLength(1);
        expect(rows[0].checked).toBe(true);
    });

    it("list the source", async () => {
        const { packages } = await new SourceSelector({ tab: type })._prepareContext({});
        const packs = packages.flatMap(p => p.entries);
        expect(packs).toHaveLength(1);
        expect(packs[0]).toMatchObject({ on: true, auto: false, canAuto: true });
    });
});

describe("new content review", () => {
    const actions = NewContentReview.DEFAULT_OPTIONS;
    const add = async () => {
        for (const type of SETTINGS.itemtypes.filter(t => t !== "spell")) store.set(SETTINGS[type].enabled, false);
        await checkNewContent();
        const spells = (...ids) => ids.map(_id => ({ _id, type: "spell" }));
        setPacks(makePack("m.items", spells("spell", "n1", "n2")), makePack("m.new", spells("x")));
        system.set("packSourceConfiguration", { "m.new": false });
        const app = new NewContentReview();
        const context = await app._prepareContext({});
        return { app, context };
    };

    it("allows everything with one click", async () => {
        const { app, context } = await add();
        expect(context.types[0].sources[0].entries).toHaveLength(2);
        await actions.actions.allowAll.call(app);
        expect(store.get("spellRules")).toEqual({
            "m.items": { on: true, auto: false, ids: ["spell", "n1", "n2"] },
            "m.new": { on: true, auto: true, ids: [] }
        });
        expect(system.get("packSourceConfiguration")["m.new"]).toBe(true);
        expect(app.closed).toBe(true);
        expect(await checkNewContent()).toEqual([]);
    });

    it("saves a partial choice and doesn't ask again", async () => {
        const { app } = await add();
        globalThis.CSS = { escape: t => t };
        const form = { elements: { "pack|spell|m.new": { value: "hide" } }, querySelector: s => ({ checked: s.includes("n1") }) };
        await actions.form.handler.call(app, {}, form);
        expect(store.get("spellRules")).toEqual({ "m.items": { on: true, auto: false, ids: ["spell", "n1"] } });
        expect(system.get("packSourceConfiguration")["m.new"]).toBe(false);
        expect(await checkNewContent()).toEqual([]);
    });
});
