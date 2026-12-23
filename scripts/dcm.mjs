import { ContentSelector } from "./apps/content-selector.mjs";
import { NewContentReview } from "./apps/new-content.mjs";
import { SourceSelector } from "./apps/source-selector.mjs";
import { registerContentIndexFields } from "./content.mjs";
import { index } from "./index.mjs";
import { patchCompendiumBrowser } from "./integrations/compendium-filters.mjs";
import { patchHeromancer } from "./integrations/heromancer.mjs";
import { patchQuickInsert } from "./integrations/quick-insert.mjs";
import { patchSpotlightOmnisearch } from "./integrations/spotlight.mjs";
import { error, log } from "./lib.mjs";
import { migrateLegacyClientSettings, migrateLegacyWorldSettings, migrateToRules } from "./migrations.mjs";
import { initNewContentCheck } from "./new-content.mjs";
import { migrateOverrideSetting } from "./presentation/override-compendium.mjs";
import { initSettings, registerCompendiumOverrideSetting } from "./register-settings.mjs"
import { localizeSettingLabels, MODULE_NAME, SETTINGS } from "./settings.mjs";
import { registerSpellLists } from "./spell-lists.mjs";
import { registerInterfaceButtons, registerSystemButtons } from "./ui-integration.mjs";

Hooks.once("init", () => {
    // Copy browser-stored settings from the old module ID before anything reads them
    migrateLegacyClientSettings();
    initSettings();
    registerContentIndexFields();
    registerInterfaceButtons();

    if (dnd5e.settings.rulesVersion === "legacy") SETTINGS.race.label = "DCM.Type.Races";

    /** For macros and other modules. */
    game.modules.get(MODULE_NAME).api = {
        /** Whether players may see an entry: `isAllowed({documentName: "Item", type: "spell", uuid})`. */
        isAllowed: entry => index.isAllowed(entry),
        /** UUIDs players may use, by content type (see SETTINGS.itemtypes). Everything installed if not filtered. */
        listAllowed: type => index.listAllowed(type),
        openContentSelector: type => ContentSelector.open(type),
        openSourceSelector: type => SourceSelector.open(type),
        openNewContent: () => NewContentReview.open()
    };
})

Hooks.once("i18nInit", () => {
    // Translate the content type and grouping labels once the language files are loaded
    localizeSettingLabels();
})

Hooks.once("setup", () => {
    // Other modules may read the allowed content in their own ready hook, before the one below has finished
    index.rebuild();
})

Hooks.once("ready", async () => {
    // Copy world settings from the old module ID once; the page reloads afterwards
    if (await migrateLegacyWorldSettings()) return;

    registerCompendiumOverrideSetting();

    // Filter first: nothing below may delay it
    index.rebuild();
    patchCompendiumBrowser();
    registerSystemButtons();

    // One broken integration must not take the others down
    for (const [name, step] of [
        ["the settings update", async () => {
            await migrateToRules();
            await migrateOverrideSetting();
        }],
        ["spell lists", registerSpellLists],
        ["Quick Insert", patchQuickInsert],
        ["Spotlight Omnisearch", patchSpotlightOmnisearch],
        ["Hero Mancer", patchHeromancer],
        ["the check for new content", initNewContentCheck]
    ]) {
        try {
            await step();
        } catch (err) {
            error(`Problem with ${name}`, err);
        }
    }
    log("Ready")
})
