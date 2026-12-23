import { beforeEach, describe, expect, it } from "vitest";
import { makePack, setPacks, setupFoundryMocks } from "../mocks/foundry.mjs";
import { DCMIndex } from "../../scripts/index.mjs";

let store, index;
beforeEach(() => {
    ({ settingsStore: store } = setupFoundryMocks());
    setPacks(
        makePack("m.items", [
            { _id: "feat", type: "feat", system: { type: { value: "feat" } } },
            { _id: "hidden", type: "feat", system: { type: { value: "feat" } } },
            { _id: "rage", type: "feat", system: { type: { value: "class" } } },
            { _id: "pack", type: "container", system: {} },
            { _id: "pouch", type: "container", system: { container: "pack" } },
            { _id: "coin", type: "loot", system: { container: "pouch" } },
            { _id: "fort", type: "facility", system: {} }
        ]),
        makePack("m.actors", [{ _id: "ship", type: "vehicle" }, { _id: "orc", type: "npc" }], { type: "Actor" })
    );
    index = new DCMIndex();
});

const enable = (type, enabledKey, rules) => {
    store.set(enabledKey, true);
    store.set(`${type}Rules`, rules);
    index.rebuild();
};
const allowed = (type, id, extra = {}, pack = "m.items", documentName = "Item") =>
    index.isAllowed({ documentName, type, uuid: `Compendium.${pack}.${documentName}.${id}`, ...extra });

describe("DCMIndex", () => {
    it("allows everything while a type isn't filtered", () => {
        index.rebuild();
        expect(allowed("feat", "hidden")).toBe(true);
    });

    it("allows only the selection", () => {
        enable("feat", "filterFeats", { "m.items": { on: true, auto: false, ids: ["feat"] } });
        expect(allowed("feat", "feat")).toBe(true);
        expect(allowed("feat", "hidden")).toBe(false);
        expect(allowed("feat", "x", { featType: "feat" }, "other.pack")).toBe(false);
    });

    it("never hides class features, whether or not the caller knows the feat type", () => {
        enable("feat", "filterFeats", {});
        expect(allowed("feat", "rage")).toBe(true);
        expect(allowed("feat", "rage", { featType: "class" })).toBe(true);
    });

    it("hides everything when nothing is selected, and reports the type", () => {
        enable("facility", "filterFacilities", { "m.items": { on: true, auto: false, ids: [] } });
        expect(allowed("facility", "fort")).toBe(false);
        expect(index.getEmptyTypes()).toEqual(["facility"]);
    });

    it("ignores sources that are off", () => {
        enable("facility", "filterFacilities", { "m.items": { on: false, auto: false, ids: ["fort"] } });
        expect(allowed("facility", "fort")).toBe(false);
        expect(index.isSource("facility", "m.items")).toBe(false);
    });

    it("allows future entries of sources that allow new entries", () => {
        enable("vehicle", "filterVehicles", { "m.actors": { on: true, auto: true, ids: ["ship"] } });
        expect(allowed("vehicle", "ship", {}, "m.actors", "Actor")).toBe(false);
        expect(allowed("vehicle", "later", {}, "m.actors", "Actor")).toBe(true);
        expect(allowed("npc", "orc", {}, "m.actors", "Actor")).toBe(true);
    });

    it("treats contents like their outermost container", () => {
        enable("items", "filterItems", { "m.items": { on: true, auto: false, ids: ["pack"] } });
        expect(allowed("loot", "coin")).toBe(true);
        enable("items", "filterItems", { "m.items": { on: true, auto: false, ids: ["coin"] } });
        expect(allowed("loot", "coin")).toBe(false);
    });

    it("never hides world documents or unmanaged types", () => {
        enable("spell", "filterSpells", {});
        expect(index.isAllowed({ documentName: "Item", type: "spell", uuid: "Item.abc" })).toBe(true);
        expect(allowed("renown", "x")).toBe(true);
    });

    it("lists allowed entries, leaving out missing ones", async () => {
        enable("feat", "filterFeats", { "m.items": { on: true, auto: false, ids: ["feat", "gone"] } });
        expect(await index.listAllowed("feat")).toEqual(["Compendium.m.items.Item.feat"]);
        store.set("filterFeats", false);
        index.rebuild(["feat"]);
        expect(await index.listAllowed("feat")).toHaveLength(2);
    });

    it("returns allowed UUIDs without loading anything", () => {
        enable("feat", "filterFeats", { "m.items": { on: true, auto: true, ids: ["hidden"] } });
        expect(index.getAllowedUuids("feat")).toEqual(["Compendium.m.items.Item.feat"]);
    });
});
