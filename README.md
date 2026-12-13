# DnD Content Manager
![Foundry Core Compatible Version](https://img.shields.io/badge/dynamic/json.svg?url=https%3A%2F%2Fraw.githubusercontent.com%2Fnschoenwald%2Fniks-dnd5e-content-manager%2Fmain%2Fmodule.json&label=Foundry%20Version&query=$.compatibility.verified&colorB=orange)
![Dynamic Json Bade](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fnschoenwald%2Fniks-dnd5e-content-manager%2Fmain%2Fmodule.json&query=$.relationships.systems%5B%3A1%5D.compatibility.minimum&label=DnD%205e%20Minimum%20Version&color=orange)
![Dynamic Json Bade](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fnschoenwald%2Fniks-dnd5e-content-manager%2Fmain%2Fmodule.json&query=$.relationships.systems%5B%3A1%5D.compatibility.verified&label=DnD%205e%20Verified%20Version&color=orange)
[![Latest Downloads](https://img.shields.io/github/downloads/nschoenwald/niks-dnd5e-content-manager/latest/module.zip?label=latest%20downloads)](https://github.com/nschoenwald/niks-dnd5e-content-manager/releases/latest)
[![Total Downloads](https://img.shields.io/github/downloads/nschoenwald/niks-dnd5e-content-manager/module.zip?label=total%20downloads)](https://github.com/nschoenwald/niks-dnd5e-content-manager/releases)

![Repository License](https://img.shields.io/github/license/nschoenwald/niks-dnd5e-content-manager)

A content manager for D&amp;D 5e in FoundryVTT. Supports 5e v4+

> #### About this fork
> This is Nik's fork of [jennis0's DnD Content Manager](https://github.com/jennis0/dcm) for Foundry V14. It is
> installed as a separate module, **Nik's DnD Content Manager** (`niks-dnd5e-content-manager`), so Foundry's update
> check always uses this fork. See [Installation](#installation).
>
> **Switching from the original module:** install this one, then in each world disable "DnD Content Manager", enable
> "Nik's DnD Content Manager" and log in as GM. Your settings (sources, allowed content, filters, journal options)
> are copied over automatically the first time and the page reloads once. When all worlds are done, uninstall the
> original module.

> #### Older Version of Foundry
> Foundry v12 and D&D v3.3.1/v4.4 are supported by a previous release [v1.4.5](https://github.com/jennis0/dcm/releases/download/v1.4.5/module.json). To manually install the module copy https://github.com/jennis0/dcm/releases/download/v1.4.5/module.json into the Manifest URL textbox on the install module page

Have you ever wanted to:
- Replace a core subclass, spell, or feat with a homebrew version?
- Use some options from a source book without including them all?
- Manage monsters from many different sources, removing unwanted duplicates?
- Use the Foundry Tasha's module with the new PHB, but hide the Tasha's features which have been replaced?
- Combine premium modules with other sources, such as the DDB Importer, without duplicates?
- Add new spell lists without having to create a module?
  
Or even just have more control over exactly what your players can pick from to better suit the tone or setting of a campaign? And don't want to give you players a long list of which options to avoid or have to spend time figuring out which versions of identically named items to pick?

If so, this module is for you.

The goal of the DCM is to give DMs full control over what options are available to players. It allows you to choose exactly which classes, subclasses, species, feats, backgrounds, items and spells show up in the built-in Compendium Browser, turning it into a single source of available options for you and your players.

## Installation

This module isn't in Foundry's package browser. To install it, open **Add-on Modules** on Foundry's setup screen, click **Install Module**, paste this URL into **Manifest URL** and click **Install**:

```
https://github.com/nschoenwald/niks-dnd5e-content-manager/releases/latest/download/module.json
```

## Key Features
- Manage exactly what classes, subclasses, backgrounds, feats, spells, items, and monsters appear within the compendium browser
- Generate formatted Journals to show your players that contain the approved player options, including full spell lists for each class
- Create and register new class and subclass spell lists without writing a new module
- Quickly identify duplicate items coming from multiple sources
- Filter the Player Content Configuration menu by module and by source book to work through one source at a time
- GM View: GMs can switch the Compendium Browser to show everything, unfiltered, with one click
- Available in English, German and French (French reviewed by Kameleau)
- Integrates with the [Quick Insert](https://foundryvtt.com/packages/quick-insert) and [Spotlight Omnisearch](https://foundryvtt.com/packages/spotlight-omnisearch) modules so only your chosen items are available within their search windows

![image](https://github.com/user-attachments/assets/712473d8-6576-4130-83ae-43f100e68cf5)

## Usage
Once installed it is simple to configure which options are available via the module settings or the Compendium Directory:
1. Open the Player Content Configuration menu from the Compendium sidebar or module settings menu.
2. Use the cog button in the top right to open the Source Selection menu and select the content types you want to filter and the sources you want to use for each content type, then close it.
3. Select the available items from each source in the Player Content Configuration Menu.
4. (Optional) You can make a set of journals containing these options using the Create Player Option Journal button on the compendium browser tab.
5. (Optional) To enable Spotlight Omnisearch or Quick Insert integration make sure you select this in the main settings menu and reload.

Once you've done this, any unselected content is hidden within the Compendium Browser. You can add or remove new options at any time, and unlike with creating compendium specifically for a particular game - there's no deletion, duplication or copying involved so no need to manage updates or changes! Though you'll need to re-generate the player journals when options change

### Filtering the Player Content Configuration
The sidebar of the Player Content Configuration menu helps you find entries:
- **Search** by name.
- **Module**: when a tab's sources come from more than one module, pick modules from the dropdown to show only their entries (world compendiums appear as "World", the D&D 5e system's own as its title). You can pick several; each one appears as a tag below the label, and its × removes it again. With nothing picked, all modules are shown.
- **Source**: works the same way for the source book shown in the Source column (e.g. "Player's Handbook 2024"). Entries without a source are listed as "No Source". The list only offers the sources of the modules currently picked.
- With a module or source picked, "Select All" only affects the entries shown. Combined with **Duplicates Only**, it shows which of the picked entries also exist in another compendium.
- **Group By**, **Unique Only** and **Duplicates Only** (on tabs that support grouping).

Switching tabs resets the filters.

### GM View in the Compendium Browser
GMs see an eye button in the Compendium Browser's title bar. Click it to switch that window to **GM View**, which shows all content, including what is hidden from players. A note above the results and the gold eye button show that GM View is on. Click the button again to go back to the player view. GM View only affects the window you switched, is never saved, and every newly opened Compendium Browser starts in the player view. Players don't see the button.

You can also enable or disable a single item from its sheet: open the item, click the **⋮** button in the sheet's title bar and choose **Enable Item in DCM** or **Disable Item in DCM**. If the item's compendium isn't one of your selected sources, the entry opens the Source Selection menu instead.

The configuration menus, the Compendium sidebar buttons and the item sheet toggle are available to the GM and to any user with the **Modify Configuration Settings** permission (set in Foundry's Configure Permissions menu), so you can let an Assistant GM or a trusted player manage the allowed content.

[DCM-demo.webm](https://github.com/user-attachments/assets/5599f62d-e2ae-4390-91f6-2115491de756)

### Adding Spell Lists
Adding new spell lists is easy with the DCM. Simply go to the Spell List tab in the content selector window, and select the lists you want to be used. All selected lists will be loaded the next time you reload the window.

#### Module Spell Lists
Right now there isn't a way to unload spell lists registered by modules so it's not possible to remove spells loaded by the SRD, PHB or Tashas modules (though the SRD and Tasha's spells can be hidden by ensuring the SRD spell compendium is not set as a source in the main Compendium Browser settings).

As a work-around, the spell list journal pages generated by the Player Handbook function only include spells allowed by the spell filtering you specify (if enabled), so the SRD/Tasha spells can be removed from these complete lists by not including them in the accepted spell selection.

## Limitations/Known Issues

#### Adding New Content
If new content is added it won't be available in the Compendium Browser until you've added it via the 'Approved Content' menu.

#### World Content
Currently we filter out items which are only in the world but not in a Compendium. 

## License
This package is under an MIT license and the Foundry Virtual Tabletop Limited License Agreement for module development.

## Acknowledgements
This module wouldn't be possible without the core D&D 5E system, the UI heavily borrows from the excellent dev work on the Compendium Browser makes extensive re-use of it's styling, so a big thank you to the developers!
Additional thanks to folks from the League of Extraordinary FoundryVTT Developers discord for answer some no-doubt silly questions

#### D&D5E Code Re-use
This module duplicates the code for a small number of HTML elements from the dnd5e v4.2 module to provide compatibility with dnd5e v3.3.1 and uses elements of the D&D 5e's packaging code for checking compendiums into Git. The code in /scripts/elements/ and /scripts/packaging was originally written by the dnd5e system authors. This code is re-published in accordance with the MIT License. 
