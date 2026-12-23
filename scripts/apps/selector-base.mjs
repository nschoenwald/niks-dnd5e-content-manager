import { SETTINGS, MODULE_NAME } from "../settings.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api

const MANUAL_UUID = `Compendium.${MODULE_NAME}.dcm-journals.JournalEntry.F8eFtw8Pjvu2cdeF`;

/** Opens the in-game manual. */
export async function openManual() {
    const manual = await fromUuid(MANUAL_UUID);
    manual?.sheet.render({ force: true });
}

/** Creates a button for a window's title bar. */
export function createHeaderButton(icon, label, onClick) {
    const button = document.createElement("button");
    button.type = "button";
    button.classList.add("header-control", "icon", "fa-solid", icon);
    button.dataset.tooltip = game.i18n.localize(label);
    button.setAttribute("aria-label", button.dataset.tooltip);
    button.addEventListener("click", event => {
        event.preventDefault();
        event.stopPropagation();
        onClick();
    });
    return button;
}

/** Shared frame of the content and source menus: a sidebar with one tab per content type and a search field. */
export class SelectorApplication extends HandlebarsApplicationMixin(ApplicationV2) {
    constructor({ tab = "class", ...options } = {}) {
        super(options);
        this.tabGroups.primary = tab;
    }

    static SEARCH_DELAY = 150;

    static DEFAULT_OPTIONS = {
        tag: "form",
        window: { resizable: true },
        classes: ["dcm", "dnd5e2", "dialog-lg", "compendium-browser", "selector"],
        position: { width: 900, height: 800 },
        actions: {
            changeTab: SelectorApplication.#onChangeTab,
            clearSearch: SelectorApplication.#onClearSearch
        }
    };

    /**
     * Handlers for inputs with a data-change attribute, called with the application as `this` and the input as
     * argument. They react to change events rather than clicks, so the keyboard works too.
     * @type {Record<string, function(HTMLElement): void>}
     */
    static CHANGE_ACTIONS = {};

    /** Lower-case search text. */
    searchQuery = "";

    /**
     * Opens the window, or brings it to the front if it is already open.
     * @param {string} [tab]  Content type to show.
     */
    static open(tab) {
        const existing = foundry.applications.instances.get(this.DEFAULT_OPTIONS.id);
        if (!existing) return new this(tab ? { tab } : {}).render({ force: true });
        if (tab && (tab !== existing.tabGroups.primary)) existing.changeTab(tab);
        existing.bringToFront();
        return Promise.resolve(existing);
    }

    /** Switches to another content type. */
    changeTab(type) {
        this.tabGroups.primary = type;
        this.searchQuery = "";
        this.render();
    }

    static #onChangeTab(event, target) {
        this.changeTab(target.dataset.category);
    }

    static #onClearSearch(event, target) {
        target.closest("search").querySelector("input").value = "";
        this.searchQuery = "";
        this._applySearch();
    }

    /** Shows only what matches searchQuery. */
    _applySearch() {}

    /** Buttons for the title bar, left of the default ones. @returns {HTMLButtonElement[]} */
    _createHeaderButtons() {
        return [createHeaderButton("fa-circle-question", "DCM.Common.OpenManual", openManual)];
    }

    /** @override */
    async _renderFrame(options) {
        const frame = await super._renderFrame(options);
        const header = frame.querySelector(".window-header");
        header.querySelector(".header-control:not(.hidden)")?.before(...this._createHeaderButtons());
        return frame;
    }

    /** @override */
    _attachFrameListeners() {
        super._attachFrameListeners();
        const search = foundry.utils.debounce(input => {
            this.searchQuery = input.value.trim().toLowerCase();
            this._applySearch();
        }, this.constructor.SEARCH_DELAY);
        this.element.addEventListener("input", event => {
            if (event.target.matches("search > input")) search(event.target);
        });
        this.element.addEventListener("change", event => {
            this.constructor.CHANGE_ACTIONS[event.target.dataset?.change]?.call(this, event.target);
        });
    }

    /** @override */
    async _prepareContext(options) {
        const context = await super._prepareContext(options);
        context.categories = SETTINGS.itemtypes.map(id => ({
            id, label: SETTINGS[id].label, svg: SETTINGS[id].icon, active: this.tabGroups.primary === id
        }));
        context.type = this.tabGroups.primary;
        context.label = SETTINGS[context.type].label;
        context.isSpellList = context.type === "spelllist";
        context.searchText = this.searchQuery;
        return context;
    }
}
