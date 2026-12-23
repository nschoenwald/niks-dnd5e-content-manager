import { index } from "../index.mjs";
import { inPlaceFilter, isModuleActive, log } from "../lib.mjs";
import { getSetting, SETTINGS } from "../settings.mjs";

const isActive = () => isModuleActive("spotlight-omnisearch") && getSetting(SETTINGS.filterSpotlight);

/** Filters Spotlight Omnisearch's index whenever it is built. */
export function patchSpotlightOmnisearch() {
    if (!isActive()) return;
    Hooks.on("spotlightOmnisearch.indexBuilt", spotlightIndex => {
        inPlaceFilter(spotlightIndex, ({ data }) => index.isAllowed(data ?? {}), "Spotlight entry", e => e?.data?.uuid);
    });
    log("Filtering Spotlight Omnisearch");
}

/** Spotlight only builds its index at startup, so it has to be told about changes. Slow, hence the long delay. */
export const rebuildSpotlight = foundry.utils.debounce(() => {
    if (isActive()) CONFIG.SpotlightOmnisearch?.rebuildIndex();
}, 2000);
