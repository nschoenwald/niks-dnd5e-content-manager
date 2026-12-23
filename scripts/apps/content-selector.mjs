import { capitalize, getClassDetails, isEntryOfType } from "../content.mjs";
import { enableDnd5eSources } from "../dnd5e-sources.mjs";
import { enrichSource, getPackageFromMetadata } from "../enrich-source.mjs";
import { getNewUuids } from "../new-content.mjs";
import { getRules, isTypeEnabled, setAllowed } from "../rules.mjs";
import { SETTINGS, MODULE_NAME } from "../settings.mjs";
import { getFixedSpellListPacks, getFixedSpellLists } from "../spell-lists.mjs";
import { splitUuid, warn } from "../lib.mjs";
import { createHeaderButton, SelectorApplication } from "./selector-base.mjs";
import { SourceSelector } from "./source-selector.mjs";

/** Shared collator: much faster than calling localeCompare for every comparison. */
const compare = new Intl.Collator().compare;

/** Allows a GM to select approved content for their game */
export class ContentSelector extends SelectorApplication {
    constructor(options) {
        super(options);

        //Keep track of which groups are currently selected
        this.selected_groups = Object.fromEntries(SETTINGS.itemtypes.map(i => [i, new Set([0])]))

        this.currentFilters = ContentSelector.#noFilters();

        //Set if we want to ask the user to reload when closing the app
        this.reloadRequired = false;

        //Processed rows per type and pack, kept while this window is open
        this._entryCache = new Map();
    }

    static #noFilters() {
        return { minItems: 0, unique: false, modules: [], sources: [] };
    }

    static DEFAULT_OPTIONS = {
        id: "content-selector",
        window: { title: "DCM.ContentSelector.Title", icon: "fas fa-ballot" },
        actions: {
            openItem: ContentSelector.#onOpenItem,
            openSources: ContentSelector.#onOpenSources,
            togglePackContent: ContentSelector.#onTogglePackContent
        }
    };

    static PARTS = {
        sidebar: { template: `modules/${MODULE_NAME}/templates/parts/tab-selector.html`, scrollable: [""] },
        content: { template: `modules/${MODULE_NAME}/templates/parts/content-selector.html`, scrollable: [""] }
    };

    static CHANGE_ACTIONS = {
        selectAll: ContentSelector.#onSelectAll,
        selectEntry: ContentSelector.#onSelectEntry,
        selectGrouping: ContentSelector.#onSelectGroup,
        filterModules: ContentSelector.#onChangeMultiFilter,
        filterSources: ContentSelector.#onChangeMultiFilter
    };

    /** @override */
    _createHeaderButtons() {
        return [
            createHeaderButton("fa-cog", "DCM.ContentSelector.OpenSourceConfig",
                () => SourceSelector.open(this.tabGroups.primary)),
            ...super._createHeaderButtons()
        ];
    }

    /** @override */
    _onClose(options) {
        super._onClose(options);
        if (!this.reloadRequired) return;
        foundry.applications.api.DialogV2.confirm({
            window: { title: "DCM.ContentSelector.ReloadTitle" },
            content: `<p>${game.i18n.localize("DCM.ContentSelector.ReloadContent")}</p>`,
            modal: true,
            submit: result => {
                if (result) window.location.reload();
            }
        });
    }

    /** Re-reads compendiums and rules after another window changed them. */
    refresh() {
        for (const key of this._entryCache.keys()) {
            if (!key.startsWith("spelllist|")) this._entryCache.delete(key);
        }
        return this.render();
    }

    /** @override */
    changeTab(type) {
        this.currentFilters = ContentSelector.#noFilters();
        super.changeTab(type);
    }

    /*********************************************************************
     *                      Action Functions
     *********************************************************************/

    /** Collapses or expands a group. */
    static #onTogglePackContent(event, target) {
        const list = target.closest(".packs-list");
        const collapsed = list.classList.toggle("collapsed");
        target.setAttribute("aria-expanded", String(!collapsed));
        target.querySelector("i").classList.toggle("fa-arrow-up", !collapsed);
        target.querySelector("i").classList.toggle("fa-arrow-down", collapsed);
    }

    static async #onOpenItem(event, target) {
        const doc = await fromUuid(target.dataset.id);
        if (doc?.sheet) doc.sheet.render({ force: true });
        else doc?.parent?.sheet.render({ force: true, pageId: doc.id });
    }

    static #onOpenSources() {
        SourceSelector.open(this.tabGroups.primary);
    }

    /** Selects or deselects every visible row of a group (rows hidden by the search stay as they are). */
    static #onSelectAll(input) {
        const section = input.closest(".packs-section");
        const uuids = [];
        for (const box of ContentSelector.#visibleBoxes(section)) {
            if (box.disabled || box.checked === input.checked) continue;
            box.checked = input.checked;
            uuids.push(box.name);
        }
        this.#save(uuids, input.checked);
        ContentSelector.#refreshSectionState(section);
    }

    static #onSelectEntry(input) {
        this.#save([input.name], input.checked);
        ContentSelector.#refreshSectionState(input.closest(".packs-section"));
    }

    #save(uuids, allowed) {
        if (!uuids.length) return;
        const type = this.tabGroups.primary;
        setAllowed(type, uuids, allowed);
        if (type === "spelllist") this.reloadRequired = true;
        else if (allowed) enableDnd5eSources(uuids.map(uuid => splitUuid(uuid).pack));
    }

    /** The row checkboxes of a group that the search currently shows. */
    static #visibleBoxes(section) {
        return Array.from(section.querySelectorAll("li[data-name]:not([hidden]) input[data-change=selectEntry]"));
    }

    /** Updates a group's "x/y Selected" count and its Select All box from the visible rows. */
    static #refreshSectionState(section) {
        const boxes = ContentSelector.#visibleBoxes(section);
        const selected = boxes.filter(b => b.checked).length;

        const count = section.querySelector(".selected-count");
        if (count) count.textContent = game.i18n.format("DCM.ContentSelector.SelectedCount", { selected, total: boxes.length });

        const all = section.querySelector("input[data-change=selectAll]");
        if (all) {
            all.checked = selected > 0;
            all.indeterminate = selected > 0 && selected < boxes.length;
        }
    }

    /**
     * Applies the name search by hiding rows, without re-rendering. Groups without visible
     * rows are hidden too, and their counts reflect only the visible rows.
     * @override
     */
    _applySearch() {
        const content = this.element?.querySelector(".content-selector");
        if (!content) return;
        const sections = content.querySelectorAll(".packs-section");
        let anyVisible = false;

        for (const section of sections) {
            let visible = 0;
            for (const row of section.querySelectorAll("li[data-name]")) {
                row.hidden = !row.dataset.name.includes(this.searchQuery);
                if (!row.hidden) visible++;
            }
            section.hidden = visible === 0;
            anyVisible ||= visible > 0;
            ContentSelector.#refreshSectionState(section);
        }

        const note = content.querySelector(".no-search-results");
        if (note) note.hidden = anyVisible || sections.length === 0;
    }

    /** @override */
    async _onRender(context, options) {
        await super._onRender(context, options);
        this._applySearch();
        // The element's own blank option has no text: use it as the "All ..." placeholder
        for (const [name, placeholder] of [
            ["module-filter", "DCM.Sidebar.AllModules"],
            ["source-filter", "DCM.Sidebar.AllSources"]
        ]) {
            const blank = this.element.querySelector(`multi-select[name=${name}] select > option[value='']`);
            if (blank) blank.textContent = game.i18n.localize(placeholder);
        }
    }

    /**
     * Handles a change of the module or source filter. Several selected values show the rows
     * that match any of them; no selection shows every row.
     */
    static #onChangeMultiFilter(input) {
        const key = input.dataset.change === "filterModules" ? "modules" : "sources";
        this.currentFilters[key] = [...input.value];
        this.render();
    }

    /** Handles the grouping checkboxes and the unique / duplicates filters. */
    static #onSelectGroup(input) {
        const filters = this.currentFilters;
        if (input.name === "duplicates") {
            filters.unique = false;
            filters.minItems = input.checked ? 2 : 0;
        } else if (input.name === "unique") {
            filters.unique = input.checked;
            filters.minItems = 0;
        } else {
            const selected = this.selected_groups[this.tabGroups.primary];
            if (input.checked) selected.add(Number(input.name));
            else selected.delete(Number(input.name));
        }
        this.render();
    }

    /*********************************************************************
    *                      Content Loading
    *********************************************************************/


    /**
     * Retrieve the module information based on the package type.
     *
     * @param {Object} pack - The package object.
     * @param {Object} pack.metadata - Metadata of the package.
     * @param {string} pack.metadata.packageType - The type of the package (e.g., "world", "system").
     * @param {string} pack.metadata.packageName - The name of the package.
     * @returns {Object} The module information. If the package type is "world", returns an object with id and title.
     *                   If the package type is "system", returns the game system object.
     *                   Otherwise, returns the module from the game modules collection.
     */
    _getModule(pack) {
        if (pack.metadata.packageType === "world") {
            return {
                id: "world",
                title: game.i18n.localize("DCM.Common.World")
            }
        }
        if (pack.metadata.packageType === "system") {
            return game.system
        }
        return game.modules.get(pack.metadata.packageName)
    }

    /**
     * Read a pack's index and turn the entries this tab manages into display rows.
     * The result is cached per window (see _getPackEntries), so it must not depend on the
     * current selection or search; `checked` is filled in on every render.
     *
     * @param {CompendiumCollection} pack - The compendium pack to read.
     * @param {string} type - The content type.
     * @returns {Promise<Array<Object>>} The rows for this pack.
     */
    async _fetch(pack, type) {
        const module = this._getModule(pack);
        const pkg = getPackageFromMetadata(pack.metadata);
        const compendium = pack.metadata.id;
        const compendiumName = `${pack.title} (${compendium})`;
        const describe = ContentSelector.#DESCRIBE[type];

        const entries = [];
        for (const d of await pack.getIndex()) {
            if (!isEntryOfType(type, d)) continue;
            const source = this._getSource(d, pkg);
            const label = d.name ?? "";
            entries.push({
                uuid: d.uuid,
                checked: false,
                label,
                searchName: label.toLowerCase(),
                module: module.id,
                moduleName: module.title,
                source: source.value,
                sourceName: source.label ? source.label : source.value,
                compendium,
                compendiumName,
                img: d.img,
                ...describe?.(d)
            });
        }
        return entries;
    }

    /** Type-specific row data: the text below the name and the values to group by. */
    static #DESCRIBE = {
        subclass: d => ({ metadata: getClassDetails(d.system.classIdentifier).name }),
        feat: d => {
            const label = CONFIG.DND5E.featureTypes.feat?.subtypes?.[d.system.type?.subtype];
            return { metadata: game.i18n.localize(label ?? "DCM.Feat.Unspecified") };
        },
        items: d => ({ metadata: game.i18n.localize(CONFIG.Item.typeLabels[d.type] ?? d.type) }),
        spell: d => {
            const levelInt = d.system.level ?? 0;
            const level = CONFIG.DND5E.spellLevels[levelInt] ?? String(levelInt);
            const school = CONFIG.DND5E.spellSchools[d.system.school]?.label ?? game.i18n.localize("DCM.Common.Unknown");
            return { metadata: `${level} | ${school}`, levelInt, level, school };
        },
        monster: d => {
            const type = d.system?.details?.type?.value;
            const label = CONFIG.DND5E.creatureTypes[type]?.label;
            return { metadata: label ? game.i18n.localize(label) : (type ? capitalize(type) : game.i18n.localize("DCM.Monster.Unknown")) };
        },
        facility: d => {
            const label = CONFIG.DND5E.facilities.types[d.system?.type?.value]?.label;
            const facilityType = game.i18n.localize(label ?? "DCM.Common.Unknown");
            const levelInt = d.system?.level ?? 0;
            const level = game.i18n.format("DCM.ContentSelector.Level", { level: levelInt });
            return { metadata: `${facilityType} | ${level}`, facilityType, levelInt, level };
        }
    };

    /**
     * Builds the source information for an index entry. Works on a copy, so Foundry's
     * cached compendium index (shared with other modules) is left untouched.
     *
     * @param {Object} doc - The index entry.
     * @param {Object|null} pkg - The package the entry's compendium belongs to.
     * @returns {Object} The source data with `label` and `value` filled in.
     */
    _getSource(doc, pkg) {
        const raw = doc.system?.source;
        const source = typeof raw === "string" ? {book: raw} : {...(raw ?? {})};
        enrichSource(source, pkg);
        return source;
    }

    /**
     * Retrieves the spell list pages of a journal compendium. This needs the full journal
     * documents, so it is the most expensive fetch; _getPackEntries caches it per window.
     *
     * @param {Object} pack - The compendium pack to retrieve spell lists from.
     * @returns {Promise<Array<Object>>} A promise that resolves to an array of spell list objects.
     */
    async _getSpellLists(pack) {
        const journals = await pack.getDocuments()
        const fixed = getFixedSpellLists();
        const module = this._getModule(pack)
        const compendiumName = `${pack.title} (${pack.metadata.id})`;
        return journals
            .map(d => d.pages.filter(p => p.type === "spells")
            .map(p => {
                let ident = p.system.identifier;
                let img = "systems/dnd5e/icons/spell-tiers/spell3.webp";
                if (ident) {
                    if (p.system.type === "class") {
                        const cls = getClassDetails(ident)
                        ident = cls.name
                        img = cls.img
                    } else {
                        ident = capitalize(ident)
                    }
                } else {
                    ident = game.i18n.localize("DCM.ContentSelector.NoIdentifier")
                }

                const label = p.name ?? "";
                return {
                    uuid: p.uuid,
                    label,
                    searchName: label.toLowerCase(),
                    checked: false,
                    metadata: ident,
                    module: module.id,
                    moduleName: module.title,
                    fixed: fixed.has(p.uuid),
                    source: p.parent.uuid,
                    sourceName: p.parent.name,
                    compendium: pack.metadata.id,
                    compendiumName,
                    journal: d.name || game.i18n.localize("DCM.ContentSelector.UntitledJournal"),
                    img: img
                }

        })).flat()
    }

    /**
     * Returns the rows of a pack, reading and processing the pack only once per window.
     * Searching, grouping and filtering then work on the cached rows.
     *
     * @param {Object} pack - The compendium pack.
     * @param {string} subtype - The subtype of documents to retrieve.
     * @returns {Promise<Array<Object>>} The cached rows. Don't reorder or replace this array.
     */
    _getPackEntries(pack, subtype) {
        const key = `${subtype}|${pack.collection}`;
        let entries = this._entryCache.get(key);
        if (!entries) {
            entries = subtype === "spelllist" ? this._getSpellLists(pack) : this._fetch(pack, subtype);
            entries.catch(() => this._entryCache.delete(key));
            this._entryCache.set(key, entries);
        }
        return entries;
    }

    /**
     * Retrieves content options based on the provided subtype, source compendia, and selected options.
     *
     * @param {string} subtype - The subtype of content to retrieve.
     * @param {Array<string>} sourceCompendia - An array of compendium identifiers to source content from.
     * @param {Record<string, PackRule>} rules - The type's rules.
     * @returns {Promise<Array<Object>>} A promise that resolves to an array of content options.
     */
    async _getContentOptions(subtype, sourceCompendia, rules) {
        const newUuids = getNewUuids(subtype);
        const grouped_options = (await Promise.all(sourceCompendia.map(async (c) => {
            const pack = game.packs.get(c);

            //Filter out registered packs which are not currently present
            if (pack === null || pack === undefined) {
                warn(`Pack ${c} not found`)
                return null;
            }

            const entries = await this._getPackEntries(pack, subtype);
            const rule = rules[c];
            const listed = new Set(rule?.on ? rule.ids : []);
            for (const e of entries) {
                e.checked = !!e.fixed || (!!rule?.on && (listed.has(splitUuid(e.uuid)?.id) !== rule.auto));
                e.isNew = newUuids.has(e.uuid);
            }
            return { id: pack.metadata.id, entries };
        }))).filter(r => r !== null)

        //Modules that have rows in this tab, for the module filter dropdown
        const modules = new Map();
        for (const group of grouped_options) {
            for (const e of group.entries) {
                if (!modules.has(e.module)) modules.set(e.module, e.moduleName ?? e.module);
            }
        }
        this._moduleOptions = [...modules].map(([id, label]) => ({id, label}))
            .sort((a, b) => compare(a.label, b.label));

        //Forget selected modules that no longer have rows (e.g. their sources were removed)
        this.currentFilters.modules = this.currentFilters.modules.filter(m => modules.has(m));

        //Apply the unique/duplicate filters if selected
        if (this.currentFilters.minItems > 0 || this.currentFilters.unique) {
            const labels = new Map();
            for (const group of grouped_options) {
                for (const option of group.entries) {
                    labels.set(option.searchName, (labels.get(option.searchName) ?? 0) + 1);
                }
            }

            // filter() returns new arrays, so the cached rows stay complete
            if (this.currentFilters.minItems > 0) {
                grouped_options.forEach(group => {
                    group.entries = group.entries
                        .filter(e => labels.get(e.searchName) >= this.currentFilters.minItems)
                })
            }

            if (this.currentFilters.unique) {
                grouped_options.forEach(group => {
                    group.entries = group.entries
                        .filter(e => labels.get(e.searchName) === 1)
                })
            }
        }

        //Apply the module and source filters after counting duplicates, so "Duplicates Only" still
        //compares against every compendium and shows which of the chosen entries also exist elsewhere
        if (this.currentFilters.modules.length) {
            const chosen = new Set(this.currentFilters.modules);
            grouped_options.forEach(group => {
                group.entries = group.entries.filter(e => chosen.has(e.module))
            })
        }

        //Sources offered in the source filter: those of the rows the module filter leaves
        const sources = new Map();
        for (const group of grouped_options) {
            for (const e of group.entries) {
                const key = ContentSelector.#sourceKey(e);
                if (!sources.has(key)) {
                    sources.set(key, key === ContentSelector.NO_SOURCE
                        ? game.i18n.localize("DCM.Sidebar.NoSource")
                        : String(e.sourceName || e.source));
                }
            }
        }
        this._sourceOptions = [...sources].map(([id, label]) => ({id, label}))
            .sort((a, b) => compare(a.label, b.label));

        //Forget selected sources that the current rows don't have
        this.currentFilters.sources = this.currentFilters.sources.filter(s => sources.has(s));
        if (this.currentFilters.sources.length) {
            const chosen = new Set(this.currentFilters.sources);
            grouped_options.forEach(group => {
                group.entries = group.entries.filter(e => chosen.has(ContentSelector.#sourceKey(e)))
            })
        }

        return grouped_options
    }

    /** Filter key for rows without a source (the multi-select element ignores empty values). */
    static NO_SOURCE = "-";

    /**
     * The key of a row in the source filter.
     *
     * @param {Object} entry - A content row.
     * @returns {string} The row's source value, or NO_SOURCE.
     */
    static #sourceKey(entry) {
        const value = String(entry.source ?? "").trim();
        return value || ContentSelector.NO_SOURCE;
    }

    /**
     * Regroups the given compendia options based on the specified item type and group categories.
     *
     * @param {string} itemtype - The type of item to group (e.g., "spell", "item").
     * @param {Array} group_details - An array of groups to categorise entities by
     * @param {Array} compendia_options - An array of compendia options, each containing entries to be grouped.
     * @returns {Array} - An array of grouped entries, each with metadata such as label, category, and checked status.
     */
    _reGroup(itemtype, group_details, compendia_options) {

        const selected_groups = [...this.selected_groups[itemtype]].map(g => group_details[g])
        const byLabel = (a, b) => compare(a.label, b.label) || compare(a.compendium, b.compendium);
        // flat() copies, so sorting never reorders the cached rows
        const allEntries = compendia_options.map(o => o.entries).flat();

        if (!allEntries.length) return [];

        // Handle case of no filtering
        if (selected_groups.length === 0) {
            const n_checked = allEntries.filter(e => e.checked).length;
            return [{
                id: "all",
                entries: allEntries.sort(byLabel),
                label: game.i18n.localize("DCM.Common.All"),
                source: null,
                category: itemtype,
                checked: n_checked === allEntries.length,
                indeterminate: n_checked > 0 && n_checked < allEntries.length,
                selected: n_checked
            }]
        }

        // Grouping values can be numbers (e.g. spell level), so convert before trimming
        const text = (value) => String(value ?? "").trim();

        // Create new groups
        const grouped_entries = new Map();
        for (const e of allEntries) {
            const group_key = selected_groups.map(gc => text(e[gc.valuePath]).toLowerCase()).join(" | ");
            let group = grouped_entries.get(group_key);
            if (!group) {
                group = {
                    key: group_key,
                    label: selected_groups.map(gc => text(e[gc.itemLabelPath])).join(" | "),
                    // Numeric grouping values sort by number (Cantrip, 1st, 2nd... rather than by label)
                    sortValues: selected_groups.map(gc => {
                        const value = e[gc.valuePath];
                        return typeof value === "number" ? value : text(e[gc.itemLabelPath]);
                    }),
                    entries: []
                };
                grouped_entries.set(group_key, group);
            }
            group.entries.push(e);
        }

        const compareGroups = (a, b) => {
            for (let i = 0; i < a.sortValues.length; i++) {
                const x = a.sortValues[i];
                const y = b.sortValues[i];
                const result = (typeof x === "number" && typeof y === "number") ? x - y : compare(String(x), String(y));
                if (result !== 0) return result;
            }
            return 0;
        };

        // Create metadata and sort groups
        return [...grouped_entries.values()].sort(compareGroups).map(group => {
            const entries = group.entries;
            const n_checked = entries.filter(e => e.checked).length;

            return {
                id: group.key.slugify(),
                entries: entries.sort(byLabel),
                label: group.label,
                source: null,
                category: itemtype,
                checked: n_checked > 0,
                indeterminate: n_checked > 0 && n_checked < entries.length,
                selected: n_checked
            }
        })
    }

    /**
     * Prepares groups for a given item type.
     *
     * @param {string} itemtype - The type of item for which to prepare groups.
     * @returns {Array<Object>} An array of group objects, each containing:
     *   - {string} label: The label of the group.
     *   - {number} id: The index of the group.
     *   - {string} itemtype: The type of item.
     *   - {boolean} checked: Whether the group is checked.
     *   - {string} valuePath: The path to the value to group by.
     *   - {string} itemLabelPath: The path to the item label to display.
     */
    _prepareGroups(itemtype) {
        return SETTINGS[itemtype].groups.map(
            (g, index) => {
                return {
                    label: g.groupLabel,
                    id: index,
                    itemtype: itemtype,
                    checked: this.selected_groups[itemtype].has(index),
                    valuePath: g.valuePath,
                    itemLabelPath: g.itemLabelPath || g.valuePath,
                }
            }
        )
    }

    /**
     * Prepares the context for the content selector.
     *
     * @param {Object} options - The options for preparing the context.
     * @returns {Promise<Object>} The prepared context.
     */
    async _prepareContext(options) {
        const context = await super._prepareContext(options);
        const type = context.type;
        const rules = getRules(type);
        const fixedPacks = type === "spelllist" ? getFixedSpellListPacks() : [];
        const packs = [...new Set([...Object.keys(rules).filter(id => rules[id].on), ...fixedPacks])];

        context.enabled = isTypeEnabled(type);
        context.groups = this._prepareGroups(type);
        context.numSources = packs.length;

        //Get the entries with any filtering applied and regroup them based on user selections
        const rows = context.enabled ? await this._getContentOptions(type, packs, rules) : [];
        context.entries = this._reGroup(type, context.groups, rows);

        context.duplicates = this.currentFilters.minItems > 0
        context.unique = this.currentFilters.unique
        const withSelection = (choices, chosen) => (choices ?? []).map(c => ({...c, selected: chosen.includes(c.id)}));
        const { modules, sources } = this.currentFilters;
        context.modules = withSelection(this._moduleOptions, modules);
        context.sources = withSelection(this._sourceOptions, sources);
        context.showModuleFilter = context.enabled && (context.modules.length > 1 || modules.length > 0);
        context.showSourceFilter = context.enabled && (context.sources.length > 1 || sources.length > 0);
        return context;
    }
}
