import { index } from "../index.mjs";
import { inPlaceFilter, isModuleActive, log } from "../lib.mjs";
import { getSetting, SETTINGS } from "../settings.mjs";

const PATCHED = Symbol("dcmPatched");

/** Filters Quick Insert's search results. */
export async function patchQuickInsert() {
    if (!isModuleActive("quick-insert") || !getSetting(SETTINGS.filterQuickInsert)) return;

    // The search library is only created on first use
    if (!globalThis.QuickInsert.searchLib) await globalThis.QuickInsert.forceIndex();
    const searchLib = globalThis.QuickInsert.searchLib;
    if (!searchLib || searchLib[PATCHED]) return;

    const search = searchLib.search;
    searchLib.search = function(...args) {
        const results = [...search.apply(this, args)];
        inPlaceFilter(results,
            ({ item }) => index.isAllowed({ documentName: item.documentType, type: item.subType, uuid: item.uuid }),
            "Quick Insert result", r => r?.item?.uuid);
        return results;
    };
    searchLib[PATCHED] = true;
    log("Filtering Quick Insert");
}
