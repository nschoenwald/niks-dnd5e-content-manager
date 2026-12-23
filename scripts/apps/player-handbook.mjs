import { createHandbooks } from "../presentation/create-handbook.mjs";
import { getOverrideCompendium } from "../presentation/override-compendium.mjs";
import { getSetting, MODULE_NAME, setSetting, SETTINGS } from "../settings.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api

/** Creates journals for players with the allowed content. */
export class PlayerHandbookMenu extends HandlebarsApplicationMixin(ApplicationV2) {
    static DEFAULT_OPTIONS = {
        id: "dcm-player-handbook",
        tag: "form",
        classes: ["dcm", "dnd5e2", "handbook-config"],
        window: { title: "DCM.Handbook.Title", icon: "fas fa-book-sparkles", resizable: true, contentClasses: ["standard-form"] },
        form: { handler: PlayerHandbookMenu.#onSubmit, closeOnSubmit: true },
        position: { width: 800, height: "auto" }
    };

    static PARTS = {
        options: { template: `modules/${MODULE_NAME}/templates/ph.html`, scrollable: [""] },
        footer: { template: "templates/generic/form-footer.hbs" }
    };

    /** Whether journals are being created right now. */
    static #busy = false;

    /** Opens the window, or brings it to the front if it is already open. */
    static open() {
        return (foundry.applications.instances.get(this.DEFAULT_OPTIONS.id) ?? new this()).render({ force: true });
    }

    static async #onSubmit(event, form, formData) {
        if (PlayerHandbookMenu.#busy) return;
        PlayerHandbookMenu.#busy = true;
        // A disabled checkbox isn't part of the form data: keep its last value
        const options = { ...getSetting(SETTINGS.playerHandbookOptions), ...formData.object };
        options.folderTitle = options.folderTitle?.trim() ?? "";
        const button = form.querySelector("button[type=submit]");
        if (button) button.disabled = true;
        const notice = ui.notifications.info(game.i18n.localize("DCM.Handbook.Creating"), { permanent: true });
        try {
            await setSetting(SETTINGS.playerHandbookOptions, options);
            await createHandbooks(options);
        } finally {
            ui.notifications.remove(notice);
            PlayerHandbookMenu.#busy = false;
        }
    }

    /** @override */
    async _prepareContext(options) {
        const context = await super._prepareContext(options);
        const saved = getSetting(SETTINGS.playerHandbookOptions);
        const toggle = (name, label, hint) => ({ name, label, hint, checked: !!saved[name] });

        context.content = [
            toggle("class", SETTINGS.class.label, "DCM.Handbook.ClassesHint"),
            toggle("races", SETTINGS.race.label),
            toggle("backgrounds", SETTINGS.background.label),
            toggle("feats", SETTINGS.feat.label),
            toggle("spells", SETTINGS.spell.label)
        ];
        const noOverride = !getOverrideCompendium();
        context.pages = [
            toggle("existingPages", "DCM.Handbook.ExistingPages", "DCM.Handbook.ExistingPagesHint"),
            {
                ...toggle("overridePages", "DCM.Handbook.OverridePages",
                    noOverride ? "DCM.Handbook.NoOverrideHint" : "DCM.Handbook.OverridePagesHint"),
                disabled: noOverride
            }
        ];
        context.folderTitle = saved.folderTitle;
        context.styles = [
            { value: "", label: "DCM.Handbook.DefaultStyle" },
            ...Object.entries(CONFIG.JournalEntry.sheetClasses.base).map(([value, { label }]) => ({ value, label }))
        ].map(s => ({ ...s, selected: s.value === (saved.styleOption ?? "") }));
        context.buttons = [{ type: "submit", icon: "fas fa-book-sparkles", label: "DCM.Handbook.Create" }];
        return context;
    }
}
