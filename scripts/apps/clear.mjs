import { listEntries } from "../content.mjs";
import { error, log } from "../lib.mjs";
import { emptyRule, setTypeEnabled, updateRules } from "../rules.mjs";
import { MODULE_NAME, SETTINGS } from "../settings.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api

/** Resets sources and selections, or tidies up what removed modules left behind. */
export class ClearSettings extends HandlebarsApplicationMixin(ApplicationV2) {
    static DEFAULT_OPTIONS = {
        id: "compendium-clear",
        tag: "form",
        classes: ["dcm", "dnd5e2", "dcm-clear"],
        window: { title: "DCM.ClearMenu.Title", icon: "fas fa-trash", contentClasses: ["standard-form"] },
        form: { handler: ClearSettings.#onSubmit, closeOnSubmit: true },
        position: { width: 420, height: "auto" }
    };

    static PARTS = {
        clear: { template: `modules/${MODULE_NAME}/templates/clear.html` },
        footer: { template: "templates/generic/form-footer.hbs" }
    };

    /** @override */
    async _prepareContext(options) {
        const context = await super._prepareContext(options);
        context.buttons = [{ type: "submit", icon: "fas fa-trash", label: "DCM.Common.Delete" }];
        return context;
    }

    static async #onSubmit(event, form, { object: { missing, sources, selections } }) {
        if (!missing && !sources && !selections) return;
        try {
            for (const type of SETTINGS.itemtypes) {
                await updateRules(type, rules => clearRules(rules, { sources, selections }));
                if (sources) await setTypeEnabled(type, false);
                if (missing) await removeMissing(type);
            }
            ui.notifications.info(game.i18n.localize("DCM.ClearMenu.Done"));
        } catch (err) {
            error("Could not clear the settings", err);
        }
        foundry.applications.instances.get("content-selector")?.refresh();
        foundry.applications.instances.get("compendium-selector")?.render();
    }
}

/**
 * Clears rules in place. Clearing only the sources keeps the selections for when a source is switched on again.
 * @param {Record<string, PackRule>} rules
 * @param {{sources?: boolean, selections?: boolean}} what
 */
export function clearRules(rules, { sources, selections }) {
    for (const [pack, rule] of Object.entries(rules)) {
        if (sources && selections) delete rules[pack];
        else if (sources) rule.on = false;
        else if (selections) {
            if (rule.on) rules[pack] = { ...emptyRule(), on: true };
            else delete rules[pack];
        }
    }
}

/** Removes compendiums and entries that no longer exist from a type's rules. */
async function removeMissing(type) {
    const existing = new Map();
    const read = async pack => existing.set(pack.collection, new Set((await listEntries(type, pack)).map(e => e.id)));
    const documentName = SETTINGS[type].type;
    await Promise.all(game.packs.filter(p => p.metadata.type === documentName).map(read));
    await updateRules(type, rules => {
        for (const [pack, rule] of Object.entries(rules)) {
            const ids = existing.get(pack);
            if (ids) rule.ids = rule.ids.filter(id => ids.has(id));
            else delete rules[pack];
        }
    });
    log(`Removed missing ${type} entries`);
}
