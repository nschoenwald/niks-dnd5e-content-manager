import { ContentSelector } from "./apps/content-selector.mjs";
import { NewContentReview } from "./apps/new-content.mjs";
import { PlayerHandbookMenu } from "./apps/player-handbook.mjs";
import { SourceSelector } from "./apps/source-selector.mjs";
import { enableDnd5eSources } from "./dnd5e-sources.mjs";
import { index } from "./index.mjs";
import { getNewContentCount } from "./new-content.mjs";
import { setAllowed } from "./rules.mjs";
import { canModifySettings, getSetting, SETTINGS } from "./settings.mjs";

/**
 * Adds the DCM toggle to a compendium entry's header controls (the ⋮ menu). Called from synchronous hooks, so it must
 * not await anything: controls added after the hook returns are ignored. The state is read again on click.
 * @param {DocumentSheetV2} app
 * @param {ApplicationHeaderControlsEntry[]} controls - Modified in place.
 */
function addToggleControl(app, controls) {
    const doc = app.document;
    // Only compendium entries are managed. Items on actors and contents of containers can't be toggled on their own
    if (!doc?.pack || doc.isEmbedded || doc.system.container) return;
    const type = index.getType(doc.documentName, doc.type);
    if (!type || (type === "feat" && doc.system.type.value !== "feat")) return;

    const isSource = () => index.isSource(type, doc.pack);
    const isAllowed = () => index.isAllowed({
        documentName: doc.documentName, type: doc.type, uuid: doc.uuid, featType: doc.system.type?.value
    });

    let icon = "fa-solid fa-ban";
    let label = "DCM.ItemToggle.SourceDisabled";
    if (isSource()) {
        icon = isAllowed() ? "fa-solid fa-eye" : "fa-solid fa-eye-slash";
        label = isAllowed() ? "DCM.ItemToggle.Disable" : "DCM.ItemToggle.Enable";
    }

    controls.unshift({
        action: "dcmToggleItem",
        icon,
        label,
        onClick: () => {
            if (!isSource()) {
                SourceSelector.open(type);
                return;
            }
            const allow = !isAllowed();
            setAllowed(type, [doc.uuid], allow);
            if (allow) enableDnd5eSources([doc.pack]);
            ui.notifications.info(game.i18n.format(allow ? "DCM.ItemToggle.Enabled" : "DCM.ItemToggle.Disabled",
                { name: doc.name }));
        }
    });
}

/** Creates a button for the Compendium sidebar. */
function createSidebarButton({ classes, icon, label, onClick }) {
    const button = document.createElement("button");
    button.type = "button";
    button.classList.add(...classes);
    const text = game.i18n.localize(label);
    if (icon) {
        button.innerHTML = `<i class="${icon}" inert></i>`;
        button.dataset.tooltip = text;
        button.setAttribute("aria-label", text);
    } else button.textContent = text;
    button.addEventListener("click", onClick);
    return button;
}

/** Shows the number of new entries on the sidebar button, and hides the button when there are none. */
function updateNewContentButton(count = getNewContentCount()) {
    for (const button of document.querySelectorAll(".dcm-button-row .new-content-button")) {
        button.hidden = !count;
        button.querySelector(".count").textContent = count;
        const label = game.i18n.format("DCM.NewContent.SidebarTooltip", { count });
        button.dataset.tooltip = label;
        button.setAttribute("aria-label", label);
    }
}

/** Adds the module's buttons to the top of the Compendium sidebar. */
function injectSidebarButtons(app, html) {
    if (!canModifySettings() || html.querySelector(".dcm-button-row")) return;
    const row = document.createElement("div");
    row.classList.add("dcm-button-row");

    const newContent = createSidebarButton({
        classes: ["new-content-button"],
        icon: "fas fa-sparkles",
        label: "DCM.NewContent.Title",
        onClick: () => NewContentReview.open()
    });
    newContent.insertAdjacentHTML("beforeend", '<span class="count"></span>');

    row.append(
        createSidebarButton({
            classes: ["content-manager-button"],
            label: "DCM.ContentSelector.SidebarButton",
            onClick: () => ContentSelector.open()
        }),
        newContent,
        createSidebarButton({
            classes: ["player-handbook-button"],
            icon: "fas fa-book-sparkles",
            label: "DCM.Handbook.SidebarTooltip",
            onClick: () => PlayerHandbookMenu.open()
        })
    );
    html.querySelector(".header-actions")?.prepend(row);
    updateNewContentButton();
}

/** Registers the sidebar buttons. Must run before the sidebar is first rendered. */
export function registerInterfaceButtons() {
    if (!getSetting(SETTINGS.injectCompendiumButtons)) return;
    Hooks.on("renderCompendiumDirectory", injectSidebarButtons);
    Hooks.on("dcm.newContentChecked", updateNewContentButton);
}

/** Registers the toggle on compendium entries, for users who can change the module's settings. */
export function registerSystemButtons() {
    if (!canModifySettings() || !getSetting(SETTINGS.injectItemButton)) return;
    Hooks.on("getHeaderControlsItemSheet5e", addToggleControl);
    Hooks.on("getHeaderControlsNPCActorSheet", addToggleControl);
    Hooks.on("getHeaderControlsVehicleActorSheet", addToggleControl);
}
