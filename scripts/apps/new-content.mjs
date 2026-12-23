import { getPackageTitle } from "../content.mjs";
import { enableDnd5eSources } from "../dnd5e-sources.mjs";
import { checkNewContent, markSeen } from "../new-content.mjs";
import { applyAllowed, emptyRule, updateRules } from "../rules.mjs";
import { MODULE_NAME, SETTINGS } from "../settings.mjs";
import { ContentSelector } from "./content-selector.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api

/**
 * Lists everything added since the last review, ready to be allowed with one click. Closing the window without a
 * choice changes nothing, so the same entries are offered again.
 */
export class NewContentReview extends HandlebarsApplicationMixin(ApplicationV2) {
    static DEFAULT_OPTIONS = {
        id: "dcm-new-content",
        tag: "form",
        classes: ["dcm", "dnd5e2", "dcm-new-content"],
        window: { title: "DCM.NewContent.Title", icon: "fas fa-sparkles", resizable: true, contentClasses: ["standard-form"] },
        position: { width: 560, height: 640 },
        form: { handler: NewContentReview.#onSubmit, closeOnSubmit: true },
        actions: {
            allowAll: NewContentReview.#onAllowAll,
            openItem: NewContentReview.#onOpenItem,
            later: NewContentReview.#onLater
        }
    };

    static PARTS = {
        content: { template: `modules/${MODULE_NAME}/templates/new-content.html`, scrollable: [""] },
        footer: { template: "templates/generic/form-footer.hbs" }
    };

    /** What is on screen. Only this is marked as reviewed, not what may have been added in the meantime. */
    #content = [];

    static open() {
        const existing = foundry.applications.instances.get(this.DEFAULT_OPTIONS.id);
        return existing ? existing.render({ force: true }) : new this().render({ force: true });
    }

    /** @override */
    async _prepareContext(options) {
        const context = await super._prepareContext(options);
        this.#content = await checkNewContent();
        context.types = this.#content.map(({ type, packs, sources }) => ({
            type,
            label: SETTINGS[type].label,
            icon: SETTINGS[type].icon,
            packs: packs.map(({ pack, count }) => ({
                id: pack.collection, label: pack.title, module: getPackageTitle(pack), count
            })),
            sources: sources.map(({ pack, entries }) => ({
                label: pack.title,
                module: getPackageTitle(pack),
                entries: entries.map(e => ({ uuid: e.uuid, name: e.name, img: e.img, checked: true }))
            }))
        }));
        context.buttons = context.types.length ? [
            { type: "button", action: "later", icon: "fas fa-clock", label: "DCM.NewContent.Later" },
            { type: "submit", icon: "fas fa-check", label: "DCM.NewContent.Save" },
            { type: "button", action: "allowAll", icon: "fas fa-check-double", label: "DCM.NewContent.AllowAll" }
        ] : [{ type: "button", action: "later", icon: "fas fa-xmark", label: "DCM.NewContent.Close" }];
        return context;
    }

    /** @override */
    _attachFrameListeners() {
        super._attachFrameListeners();
        this.element.addEventListener("change", ({ target }) => {
            const group = target.closest(".new-entries");
            if (!group) return;
            const boxes = [...group.querySelectorAll("[data-entry]")];
            const all = group.querySelector("[data-toggle-all]");
            if (target === all) boxes.forEach(b => b.checked = all.checked);
            const on = boxes.filter(b => b.checked).length;
            all.checked = on > 0;
            all.indeterminate = on > 0 && on < boxes.length;
        });
    }

    static async #onOpenItem(event, target) {
        (await fromUuid(target.dataset.id))?.sheet.render({ force: true });
    }

    static #onLater() {
        this.close();
    }

    static async #onAllowAll() {
        await this.#apply(() => true, () => "all");
        this.close();
    }

    static async #onSubmit(event, form) {
        await this.#apply(
            uuid => form.querySelector(`[data-entry][name="${CSS.escape(uuid)}"]`)?.checked ?? false,
            (type, packId) => form.elements[`pack|${type}|${packId}`]?.value ?? "hide"
        );
    }

    /**
     * Saves the choices and marks what was shown as reviewed.
     * @param {function(string): boolean} isChecked            By entry UUID.
     * @param {function(string, string): string} getPackChoice  By content type and compendium: hide, all or pick.
     */
    async #apply(isChecked, getPackChoice) {
        const toShowInSystem = new Set();
        let pickType = null;

        for (const { type, packs, sources } of this.#content) {
            const seen = {};
            await updateRules(type, rules => {
                for (const { pack } of packs) {
                    const id = pack.collection;
                    const choice = getPackChoice(type, id);
                    seen[id] = null;
                    if (choice === "hide") continue;
                    rules[id] = { ...emptyRule(), on: true, auto: choice === "all" };
                    toShowInSystem.add(id);
                    if (choice === "pick") pickType ??= type;
                }
                for (const { pack, entries, allIds } of sources) {
                    const allowed = entries.filter(e => isChecked(e.uuid)).map(e => e.uuid);
                    applyAllowed(rules, allowed, true);
                    applyAllowed(rules, entries.filter(e => !isChecked(e.uuid)).map(e => e.uuid), false);
                    seen[pack.collection] = allIds;
                    if (allowed.length) toShowInSystem.add(pack.collection);
                }
            });
            await markSeen(type, seen);
        }

        await enableDnd5eSources(toShowInSystem);
        await checkNewContent();
        foundry.applications.instances.get("content-selector")?.refresh();
        if (pickType) ContentSelector.open(pickType);
    }
}
