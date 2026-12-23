import { ContentSelector } from "./apps/content-selector.mjs";
import { SourceSelector } from "./apps/source-selector.mjs";
import { ClearSettings } from "./apps/clear.mjs";
import { PlayerHandbookMenu } from "./apps/player-handbook.mjs";
import { ExportDialog, ImportDialog } from "./export.mjs";
import { index } from "./index.mjs";
import { onRulesChanged } from "./live-update.mjs";
import { createOverrideCompendium, getOverrideCompendiumOptions } from "./presentation/override-compendium.mjs";
import { MODULE_NAME, SETTINGS } from "./settings.mjs"
import { getLoadedSpellLists } from "./spell-lists.mjs";

const register = (key, data) => game.settings.register(MODULE_NAME, key, data);

export function initSettings() {
    register(SETTINGS.dataVersion, {
        scope: "world", config: false, restricted: true, type: Number, default: 0, onChange: () => onRulesChanged()
    });

    for (const type of SETTINGS.itemtypes) {
        const { rules, seen, enabled } = SETTINGS[type];
        const world = { scope: "world", config: false, restricted: true };
        const onChange = () => onRulesChanged([type]);
        register(rules, { ...world, type: Object, default: {}, onChange });
        register(enabled, { ...world, type: Boolean, default: false, onChange });
        register(seen, { ...world, type: Object, default: {} });
    }
    registerCompatibilitySettings();

    game.settings.registerMenu(MODULE_NAME, "sourceMenu", 
        {
            name: "DCM.Settings.SourceMenu.Name",
            label: "DCM.Settings.SourceMenu.Label",
            hint: "DCM.Settings.SourceMenu.Hint",
            scope: "world",
            config: true,
            type: SourceSelector,
            restricted: true,
            icon: "fas fa-book-open-reader"
        }
    )

    game.settings.registerMenu(MODULE_NAME, "contentMenu",
        {
            name: "DCM.Settings.ContentMenu.Name",
            label: "DCM.Settings.ContentMenu.Label",
            hint: "DCM.Settings.ContentMenu.Hint",
            scope: "world",
            config: true,
            type: ContentSelector,
            restricted: true,
            icon: "fas fa-ballot-check"
        }
    )

    game.settings.registerMenu(MODULE_NAME, "handbookMenu",
        {
            name: "DCM.Settings.HandbookMenu.Name",
            label: "DCM.Settings.HandbookMenu.Label",
            hint: "DCM.Settings.HandbookMenu.Hint",
            scope: "world",
            config: true,
            restricted: true,
            type: PlayerHandbookMenu,
            icon: "fas fa-book-sparkles"
        }
    )

    game.settings.registerMenu(MODULE_NAME, "clear", 
        {
            name: "DCM.Settings.ClearMenu.Name",
            hint: "DCM.Settings.ClearMenu.Hint",
            label: "DCM.Settings.ClearMenu.Label",
            scope: "world",
            config: true,
            type: ClearSettings,
            restricted: true,
            icon: "fas fa-trash"
        }
    )

    game.settings.registerMenu(MODULE_NAME, "exportConfig", {
        name: "DCM.Settings.ExportMenu.Name",
        label: "DCM.Settings.ExportMenu.Label",
        hint: "DCM.Settings.ExportMenu.Hint",
        scope: "world",
        config: true,
        type: ExportDialog,
        restricted: true,
        icon: "fas fa-file-export"
    })

    game.settings.registerMenu(MODULE_NAME, 'importConfig', {
        name: "DCM.Settings.ImportMenu.Name",
        label: "DCM.Settings.ImportMenu.Label",
        hint: "DCM.Settings.ImportMenu.Hint",
        config: true,
        scope: "world",
        type: ImportDialog,
        restricted: true,
        icon: "fas fa-file-import"
      });

    const booleanSetting = (key, name, scope, defaultValue, data={}) => register(key, {
        name: `DCM.Settings.${name}.Name`,
        hint: `DCM.Settings.${name}.Hint`,
        config: true,
        scope,
        type: Boolean,
        default: defaultValue,
        restricted: true,
        ...data
    });

    booleanSetting(SETTINGS.notifyNewContent, "NotifyNewContent", "user", true);
    booleanSetting(SETTINGS.injectCompendiumButtons, "InjectCompendiumButtons", "client", true, { requiresReload: true });
    booleanSetting(SETTINGS.injectItemButton, "InjectItemButton", "client", true, { requiresReload: true });

    for (const [module, key, name] of [
        ["quick-insert", SETTINGS.filterQuickInsert, "FilterQuickInsert"],
        ["spotlight-omnisearch", SETTINGS.filterSpotlight, "FilterSpotlight"],
        ["hero-mancer", SETTINGS.filterHeromancer, "FilterHeromancer"]
    ]) {
        if (game.modules.has(module)) booleanSetting(key, name, "world", false, { requiresReload: true });
    }

    register(SETTINGS.playerHandbookOptions, {
        scope: "client",
        config: false,
        restricted: true,
        type: Object,
        default: {
            class: true,
            races: true,
            backgrounds: true,
            feats: true,
            spells: true,
            existingPages: true,
            overridePages: true,
            folderTitle: "",
            styleOption: ""
        }
    });
}

/**
 * Before 14.7.0 the allowed spells and spell lists were plain settings, which other modules (Nik's DnD5e Tweaks) read.
 * These two stay readable: their value is worked out from the rules on each read. Nothing is ever stored under them,
 * and the "client" scope keeps Foundry from returning the old world values.
 */
function registerCompatibilitySettings() {
    for (const [key, getValue] of [
        ["spells", () => index.getAllowedUuids("spell")],
        ["spellLists", getLoadedSpellLists]
    ]) {
        register(key, { scope: "client", config: false, get default() { return getValue(); } });
    }
}

/** Registered once compendium names are known. */
export function registerCompendiumOverrideSetting() {
    register(SETTINGS.overrideCompendium, {
        name: "DCM.Settings.OverrideCompendium.Name",
        hint: "DCM.Settings.OverrideCompendium.Hint",
        config: true,
        scope: "world",
        default: "none",
        type: String,
        restricted: true,
        // Read each time the settings window opens, so compendiums created meanwhile are listed
        get choices() { return getOverrideCompendiumOptions(); },
        onChange: (value, options, userId) => {
            if (value === "default" && userId === game.userId) createOverrideCompendium();
        }
    });
}
