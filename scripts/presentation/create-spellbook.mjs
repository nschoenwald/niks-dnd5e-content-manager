import { index } from "../index.mjs";
import { SETTINGS } from "../settings.mjs";
import { createHandbookJournal, makeSpellPage } from "./common.mjs";

/**
 * Creates the journal listing every spell players may use.
 * @returns {Promise<JournalEntry|null>} Null if there is nothing to show.
 */
export async function createSpellbook(folder, { styleOption }) {
    const spells = await index.listAllowed("spell");
    if (!spells.length) return null;
    return createHandbookJournal({
        title: SETTINGS.spell.label, type: "spell", folder, sheet: styleOption,
        pages: [makeSpellPage(game.i18n.localize("DCM.Handbook.SpellList"), spells, 1)]
    });
}
