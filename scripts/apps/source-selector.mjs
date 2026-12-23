import { getPackageTitle, getPacksFor, listEntries } from "../content.mjs";
import { enableDnd5eSources, isHiddenByDnd5e } from "../dnd5e-sources.mjs";
import { MODULE_NAME } from "../settings.mjs";
import { convertRuleMode, emptyRule, getRules, getSources, isTypeEnabled, setSourcesOn, setTypeEnabled, updateRules }
    from "../rules.mjs";
import { getFixedSpellListPacks } from "../spell-lists.mjs";
import { createHeaderButton, SelectorApplication } from "./selector-base.mjs";

/** Chooses which compendiums are sources for each content type, and what happens to entries added to them later. */
export class SourceSelector extends SelectorApplication {
    static DEFAULT_OPTIONS = {
        id: "compendium-selector",
        window: { title: "DCM.SourceSelector.Title", icon: "fas fa-book-open-reader" },
        actions: {
            enableInSystem: SourceSelector.#onEnableInSystem
        }
    };

    static PARTS = {
        sidebar: { template: `modules/${MODULE_NAME}/templates/parts/tab-selector.html`, scrollable: [""] },
        content: { template: `modules/${MODULE_NAME}/templates/parts/pack-selector.html`, scrollable: [""] }
    };

    static CHANGE_ACTIONS = {
        toggleEnabled: SourceSelector.#onToggleEnabled,
        selectAll: SourceSelector.#onSelectAll,
        selectPack: SourceSelector.#onSelectPack,
        toggleAuto: SourceSelector.#onToggleAuto
    };

    /** @override */
    _createHeaderButtons() {
        return [
            createHeaderButton("fa-ballot-check", "DCM.SourceSelector.OpenContent", async () => {
                // Imported here because the content menu imports this one
                const { ContentSelector } = await import("./content-selector.mjs");
                ContentSelector.open(this.tabGroups.primary);
            }),
            ...super._createHeaderButtons()
        ];
    }

    /** @override */
    _onClose(options) {
        super._onClose(options);
        Hooks.callAll("dcm.recheckNewContent");
        foundry.applications.instances.get("content-selector")?.refresh();
    }

    /* -------------------------------------------- */
    /*  Changes                                     */
    /* -------------------------------------------- */

    static #onToggleEnabled(input) {
        const type = this.tabGroups.primary;
        setTypeEnabled(type, input.checked);
        if (input.checked) enableDnd5eSources(getSources(type));
        this.render({ parts: ["content"] });
    }

    static #onSelectAll(input) {
        // Rows hidden by the search stay as they are
        const boxes = input.closest(".packs-list")
            .querySelectorAll("li:not([hidden]) > label > [data-change=selectPack]:not(:disabled)");
        this.#setOn(Array.from(boxes, box => box.name), input.checked);
    }

    static #onSelectPack(input) {
        this.#setOn([input.name], input.checked);
    }

    #setOn(packs, on) {
        setSourcesOn(this.tabGroups.primary, packs, on);
        if (on) enableDnd5eSources(packs);
        this.render({ parts: ["content"] });
    }

    static async #onToggleAuto(input) {
        const type = this.tabGroups.primary;
        const auto = input.checked;
        const packId = input.name;
        const entries = await listEntries(type, game.packs.get(packId));
        updateRules(type, rules => {
            const rule = rules[packId] ??= { ...emptyRule(), on: true };
            // A source without any selection yet: take everything, instead of listing every entry as an exception
            if (auto && !rule.auto && !rule.ids.length) rule.auto = true;
            else convertRuleMode(rule, auto, entries.map(e => e.id));
        });
        this.render({ parts: ["content"] });
    }

    static async #onEnableInSystem(event, target) {
        await enableDnd5eSources([target.dataset.pack]);
        this.render({ parts: ["content"] });
    }

    /* -------------------------------------------- */
    /*  Rendering                                   */
    /* -------------------------------------------- */

    /** @override */
    async _onRender(context, options) {
        await super._onRender(context, options);
        this._applySearch();
        for (const box of this.element.querySelectorAll("[data-indeterminate]")) box.indeterminate = true;
    }

    /** @override */
    _applySearch() {
        for (const section of this.element.querySelectorAll(".pack-selector .packs-section")) {
            let visible = false;
            for (const row of section.querySelectorAll("[data-name]")) {
                row.hidden = !row.dataset.name.includes(this.searchQuery);
                visible ||= !row.hidden;
            }
            section.hidden = !visible;
        }
    }

    /** @override */
    async _prepareContext(options) {
        const context = await super._prepareContext(options);
        context.enabled = isTypeEnabled(context.type);
        context.packages = await this.#preparePackages(context.type);
        return context;
    }

    /** The compendiums that can hold a content type, grouped by the package they belong to. */
    async #preparePackages(type) {
        const rules = getRules(type);
        const fixed = type === "spelllist" ? getFixedSpellListPacks() : new Set();
        const packages = new Map();

        const packs = await Promise.all(getPacksFor(type).map(async pack => {
            const rule = rules[pack.collection];
            // Counting spell lists would load every journal
            const count = type === "spelllist" ? null : (await listEntries(type, pack)).length;
            return { pack, rule, count };
        }));

        for (const { pack, rule, count } of packs) {
            const id = pack.collection;
            const on = !!rule?.on || fixed.has(id);
            // Compendiums without this kind of content only clutter the list. Empty world compendiums may get some later
            if (!count && count !== null && !on && pack.metadata.packageType !== "world") continue;
            const { packageName } = pack.metadata;
            if (!packages.has(packageName)) {
                packages.set(packageName, { name: packageName, label: getPackageTitle(pack), entries: [] });
            }
            const label = pack.title;
            packages.get(packageName).entries.push({
                id, label, count, on,
                fixed: fixed.has(id),
                auto: !!rule?.auto,
                canAuto: !!rule?.on,
                hiddenInSystem: on && isHiddenByDnd5e(pack),
                searchName: `${label} ${id}`.toLowerCase()
            });
        }

        return [...packages.values()].map(pkg => {
            const on = pkg.entries.filter(e => e.on).length;
            return { ...pkg, checked: on > 0, indeterminate: on > 0 && on < pkg.entries.length };
        }).sort((a, b) => a.label.localeCompare(b.label, game.i18n.lang));
    }
}
