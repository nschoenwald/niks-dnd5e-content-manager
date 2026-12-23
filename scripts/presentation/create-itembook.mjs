import { SETTINGS } from "../settings.mjs";
import {
    copyPage, createHandbookJournal, findOverridePage, getOverridePages, htmlTable, link, loadAllowedItems, makePage
} from "./common.mjs";

/** First page of a journal: an introduction above the index. */
function makeIndexPage(label, content) {
    return makePage(label, `<p>${game.i18n.format("DCM.Handbook.IndexIntro", { label })}</p>${content}`);
}

const makeList = links => `<ul class="columns-two">${links.map(l => `<li>${l}</li>`).join("\n")}</ul>`;

/** Formats ability names as "Strength, Dexterity and Constitution", or "Any" for all of them. */
function formatAbilities(abilities) {
    if (abilities.length === Object.keys(CONFIG.DND5E.abilities).length) return game.i18n.localize("DCM.Handbook.AnyAbility");
    if (abilities.length < 2) return abilities[0] ?? game.i18n.localize("DCM.Handbook.NotSet");
    return game.i18n.format("DCM.Handbook.AbilityList", { list: abilities.slice(0, -1).join(", "), last: abilities.at(-1) });
}

/** Table with the ability scores and feat each background gives (2024 rules). */
async function makeBackgroundTable(backgrounds) {
    const getGrants = b => (b.advancement?.byType.ItemGrant ?? []).flatMap(g => g.configuration.items.map(i => i.uuid));
    const granted = await dnd5e.utils.bulkFromUuid(new Set(backgrounds.flatMap(getGrants)));
    const notSet = game.i18n.localize("DCM.Handbook.NotSet");

    return htmlTable(
        ["Background", "AbilityScores", "Feat"].map(k => game.i18n.localize(`DCM.Handbook.Column.${k}`)),
        backgrounds.map(background => {
            const scores = background.advancement?.byType.AbilityScoreImprovement?.[0]?.configuration;
            const abilities = scores && Object.entries(CONFIG.DND5E.abilities)
                .filter(([key]) => (key in scores.fixed) && !scores.locked.has(key)).map(([, a]) => a.label);
            const feat = getGrants(background).map(uuid => granted.get(uuid)).find(i => i?.type === "feat");
            return [
                link(background.uuid, background.name),
                abilities ? formatAbilities(abilities) : notSet,
                feat ? link(feat.uuid, feat.name) : notSet
            ];
        })
    );
}

/**
 * Creates a journal with one page per item (species, backgrounds).
 * @returns {Promise<JournalEntry|null>} Null if there is nothing to show.
 */
export async function createItembook(type, folder, { overridePages, styleOption }) {
    const items = await loadAllowedItems(type);
    if (!items.length) return null;
    const label = SETTINGS[type].label;

    const overrides = overridePages ? await getOverridePages(type) : new Map();
    const pages = items.map(item => {
        const override = findOverridePage(overrides, item);
        return override ? copyPage(override, { name: item.name, title: { show: true, level: 1 } })
            : makePage(item.name, `<p>@Embed[${item.uuid} caption=false]</p>`);
    });

    const index = (type === "background") && (dnd5e.settings.rulesVersion === "modern")
        ? await makeBackgroundTable(items)
        : makeList(pages.map(p => link(`.${p._id}`, p.name)));
    return createHandbookJournal({
        title: label, type, folder, sheet: styleOption, pages: [makeIndexPage(label, index), ...pages]
    });
}

/**
 * Creates a journal with one page per kind of item, listing all of them (feats).
 * @returns {Promise<JournalEntry|null>} Null if there is nothing to show.
 */
export async function createGroupedItembook(type, folder, { styleOption }) {
    const items = await loadAllowedItems(type);
    if (!items.length) return null;
    const label = SETTINGS[type].label;

    const groups = [...Map.groupBy(items, i => i.system.type.subtype || "")].map(([subtype, groupItems]) => {
        const typeLabel = groupItems[0].system.type.label;
        const name = subtype && typeLabel ? game.i18n.format("DCM.Handbook.ItemTypePlural", { type: typeLabel }) : label;
        const page = makePage(name, groupItems.map(item =>
            `<h2>${link(item.uuid, item.name)}</h2><p>@Embed[${item.uuid} caption=false inline=true]</p>`).join("\n<hr>\n"));
        return { name, page, items: groupItems };
    }).sort((a, b) => a.name.localeCompare(b.name, game.i18n.lang));

    const index = groups.map(({ name, page, items: groupItems }) => {
        const list = makeList(groupItems.map(i => link(`.${page._id}#${i.name.slugify()}`, i.name)));
        return groups.length > 1 ? `<h2>${name}</h2>${list}` : list;
    }).join("\n");
    return createHandbookJournal({
        title: label, type, folder, sheet: styleOption, pages: [makeIndexPage(label, index), ...groups.map(g => g.page)]
    });
}
