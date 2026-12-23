import { beforeEach, describe, expect, it } from "vitest";
import { Collection, makePack, setPacks, setupFoundryMocks } from "../mocks/foundry.mjs";
import { index } from "../../scripts/index.mjs";
import { createHandbooks } from "../../scripts/presentation/create-handbook.mjs";

let store, created, deleted, warnings, journalPacks;

const item = (id, type, name, system = {}) => ({
    _id: id, id, type, name, pack: "book.items", uuid: `Compendium.book.items.Item.${id}`,
    system: { description: { value: `<p>${name}</p>` }, type: {}, ...system }
});

/** A journal compendium that counts how often it is loaded. */
function makeJournalPack(id, journals) {
    const pack = { ...makePack(id, [], { type: "JournalEntry" }), loads: 0 };
    pack.getDocuments = async () => { pack.loads++; return journals; };
    return pack;
}
const page = (name, type, system = {}) => ({ name, type, system, toObject: () => ({ _id: "old", name, type, system, title: { level: 3 } }) });

beforeEach(() => {
    ({ settingsStore: store } = setupFoundryMocks());
    created = [];
    deleted = [];
    warnings = [];
    const items = [
        item("wiz", "class", "Wizard", { identifier: "wizard" }),
        item("evo", "subclass", "Evoker", { classIdentifier: "wizard" }),
        item("lost", "subclass", "Lost", { classIdentifier: "tinker" }),
        item("elf", "race", "Elf"),
        item("f1", "feat", "Alert", { type: { value: "feat", subtype: "origin", label: "Origin Feat" } }),
        item("f2", "feat", "Lucky", { type: { value: "feat" } }),
        item("zap", "spell", "Zap"), item("ban", "spell", "Ban")
    ];
    journalPacks = {
        own: makeJournalPack("book.journals", [{ flags: {}, name: "Classes", pages: [page("Wizard", "class", { item: items[0].uuid })] }]),
        other: makeJournalPack("other.journals", []),
        override: makeJournalPack("world.dcm-overrides", [{ flags: {}, name: "Spezies", pages: [page("Elf", "text")] }])
    };
    setPacks(makePack("book.items", items), ...Object.values(journalPacks));
    store.set("overrideCompendium", "world.dcm-overrides");
    store.set("filterSpells", true);
    store.set("spellRules", { "book.items": { on: true, auto: false, ids: ["zap"] } });
    index.rebuild();

    globalThis.CONST = {
        DOCUMENT_OWNERSHIP_LEVELS: { INHERIT: -1, OBSERVER: 2 }, SORT_INTEGER_DENSITY: 100000,
        JOURNAL_ENTRY_PAGE_FORMATS: { HTML: 1 }
    };
    let n = 0;
    Object.assign(foundry.utils, { randomID: () => `id${n++}`, mergeObject: (a, b) => ({ ...a, ...b }) });
    const byUuid = new Map(items.map(i => [i.uuid, i]));
    dnd5e.settings = { rulesVersion: "modern" };
    dnd5e.utils = { bulkFromUuid: async uuids => new Map([...uuids].map(u => [u, byUuid.get(u)])) };
    dnd5e.registry = {
        classes: { get: () => undefined },
        spellLists: { forType: () => ({ uuids: new Set([items[6].uuid, items[7].uuid]) }) }
    };
    ui.notifications.warn = m => warnings.push(m);
    const folder = { id: "folder" };
    game.journal = new Collection([["prev", { id: "prev", folder, flags: { dcm: { journalType: "class" } } }]]);
    game.journal.folders = { getName: () => folder };
    globalThis.JournalEntry = { implementation: {
        create: async data => (created.push(data), data),
        deleteDocuments: async ids => void deleted.push(...ids)
    } };
});

describe("player handbook", () => {
    it("creates readable journals and replaces the previous one", async () => {
        await createHandbooks({ class: true, existingPages: true });
        const [journal] = created;
        expect(journal.ownership.default).toBe(2);
        expect(deleted).toEqual(["prev"]);
        // Class, spell list, subclass, then the subclass without a class
        expect(journal.pages.map(p => [p.name.split(" ")[0], p.title.level])).toEqual([
            ["Wizard", 1], ["DCM.Handbook.ClassSpellList", 2], ["Evoker", 2], ["DCM.Handbook.UnknownClass", 1], ["Lost", 2]
        ]);
        expect(warnings).toHaveLength(1);
        expect(journal.pages[1].system).toMatchObject({ identifier: "wizard", spells: ["Compendium.book.items.Item.zap"] });
        expect(journal.pages[2].system.description.value).toBe("<p>Evoker</p>");
        expect(new Set(journal.pages.map(p => p._id)).size).toBe(5);
    });

    it("reads other journals only when pages are missing", async () => {
        store.set("filtersubClasses", true);
        store.set("subclassRules", {});
        index.rebuild();
        await createHandbooks({ class: true, existingPages: true });
        expect(journalPacks.own.loads).toBe(1);
        expect(journalPacks.other.loads).toBe(0);
    });

    it("finds override pages whatever the journal is called", async () => {
        await createHandbooks({ races: true, overridePages: true });
        expect(created[0].pages[1]).toMatchObject({ name: "Elf", title: { level: 1 } });
        expect(created[0].pages[1].text).toBeUndefined();
        expect(created[0].pages[0].text.content).toContain(`@UUID[.${created[0].pages[1]._id}]{Elf}`);
    });

    it("groups feats without stray commas", async () => {
        await createHandbooks({ feats: true });
        const [intro, ...groups] = created[0].pages;
        expect(groups).toHaveLength(2);
        expect(intro.text.content).not.toMatch(/>,|,</);
    });

    it("skips empty journals with a notice", async () => {
        await createHandbooks({ backgrounds: true });
        expect(created).toEqual([]);
        expect(warnings[0]).toContain("NothingToShow");
    });
});
