# DnD Content Manager
![Foundry Core Compatible Version](https://img.shields.io/badge/dynamic/json.svg?url=https%3A%2F%2Fraw.githubusercontent.com%2Fnschoenwald%2Fniks-dnd5e-content-manager%2Fmain%2Fmodule.json&label=Foundry%20Version&query=$.compatibility.verified&colorB=orange)
![Dynamic Json Bade](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fnschoenwald%2Fniks-dnd5e-content-manager%2Fmain%2Fmodule.json&query=$.relationships.systems%5B%3A1%5D.compatibility.minimum&label=DnD%205e%20Minimum%20Version&color=orange)
![Dynamic Json Bade](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fnschoenwald%2Fniks-dnd5e-content-manager%2Fmain%2Fmodule.json&query=$.relationships.systems%5B%3A1%5D.compatibility.verified&label=DnD%205e%20Verified%20Version&color=orange)
[![Latest Downloads](https://img.shields.io/github/downloads/nschoenwald/niks-dnd5e-content-manager/latest/module.zip?label=latest%20downloads)](https://github.com/nschoenwald/niks-dnd5e-content-manager/releases/latest)
[![Total Downloads](https://img.shields.io/github/downloads/nschoenwald/niks-dnd5e-content-manager/module.zip?label=total%20downloads)](https://github.com/nschoenwald/niks-dnd5e-content-manager/releases)

![Repository License](https://img.shields.io/github/license/nschoenwald/niks-dnd5e-content-manager)

A content manager for D&amp;D 5e in Foundry VTT. Requires Foundry **14.371** and D&amp;D 5e **6.1.2** or newer.

> #### About this fork
> This is Nik's fork of [jennis0's DnD Content Manager](https://github.com/jennis0/dcm) for Foundry V14. It is
> installed as a separate module, **Nik's DnD Content Manager** (`niks-dnd5e-content-manager`), so Foundry's update
> check always uses this fork. See [Installation](#installation).
>
> **Switching from the original module:** install this one, then in each world disable "DnD Content Manager", enable
> "Nik's DnD Content Manager" and log in as GM. Your settings (sources, allowed content, filters, journal options)
> are copied over automatically the first time and the page reloads once. When all worlds are done, uninstall the
> original module.

> #### Older Versions
> For Foundry V13 or D&D 5e before 6.1.2, use [version 14.6.1](https://github.com/nschoenwald/niks-dnd5e-content-manager/releases/tag/14.6.1).

Have you ever wanted to:
- Replace a core subclass, spell, or feat with a homebrew version?
- Use some options from a source book without including them all?
- Manage monsters from many different sources, removing unwanted duplicates?
- Use the Foundry Tasha's module with the new PHB, but hide the Tasha's features which have been replaced?
- Combine premium modules with other sources, such as the DDB Importer, without duplicates?
- Add new spell lists without having to create a module?
  
Or even just have more control over exactly what your players can pick from to better suit the tone or setting of a campaign? And don't want to give you players a long list of which options to avoid or have to spend time figuring out which versions of identically named items to pick?

If so, this module is for you.

The goal of the DCM is to give DMs full control over what options are available to players. It allows you to choose exactly which classes, subclasses, species, feats, backgrounds, items, spells, monsters, vehicles and bastion facilities show up in the built-in Compendium Browser, turning it into a single source of available options for you and your players.

## Installation

This module isn't in Foundry's package browser. To install it, open **Add-on Modules** on Foundry's setup screen, click **Install Module**, paste this URL into **Manifest URL** and click **Install**:

```
https://github.com/nschoenwald/niks-dnd5e-content-manager/releases/latest/download/module.json
```

## Key Features
- Manage exactly which classes, subclasses, species, backgrounds, feats, spells, items, monsters, vehicles and bastion facilities appear in the Compendium Browser
- **New content review:** see what module updates and new modules added, and allow it with one click
- Allow whole books including everything added to them later, or pick every entry yourself
- Changes reach every connected player right away, without a reload
- Compendiums you use are switched on in D&D 5e's own compendium sources automatically
- Generate formatted journals with the approved options for your players, including full spell lists for each class
- Load new class and subclass spell lists without writing a module
- Quickly identify duplicate items coming from multiple sources
- Filter the Player Content Configuration menu by module and by source book to work through one source at a time
- GM View: GMs can switch the Compendium Browser to show everything, unfiltered, with one click
- Available in English, German and French (French reviewed by Kameleau)
- Integrates with [Quick Insert](https://foundryvtt.com/packages/quick-insert), [Spotlight Omnisearch](https://foundryvtt.com/packages/spotlight-omnisearch) and Hero Mancer, so only your chosen content is available there too

![image](https://github.com/user-attachments/assets/712473d8-6576-4130-83ae-43f100e68cf5)

## Usage
The module has a manual: click the question mark in the title bar of its windows. In short:
1. Click **Configure Player Content** in the Compendium sidebar (also in the module settings).
2. Click the cog in the title bar. For each type of content, tick **Apply Management** and the compendiums to take content from.
3. Back in the first window, tick what your players may use.
4. (Optional) Create journals with these options using the book button in the Compendium sidebar.
5. (Optional) Turn on filtering for Quick Insert, Spotlight Omnisearch or Hero Mancer in the module settings and reload.

Everything not ticked is hidden in the Compendium Browser. Nothing is deleted, duplicated or copied. Recreate the player journals when options change.

If a type is managed but nothing is ticked, players see none of it. GMs get a reminder at login.

### Reviewing New Content
When a module update adds entries to one of your sources, or a new module brings new compendiums, you get a message after login and a red button with the number of new entries and compendiums in the Compendium sidebar. Click it to see them grouped by type:
- **Allow everything** makes all of it available to your players.
- **Save selection** makes only the ticked entries available. For a new compendium you choose whether to keep it hidden, allow everything or pick entries. The rest isn't offered again.
- **Decide later** changes nothing.

New entries also have a "New" label in the configuration menu until you have reviewed them. When you start managing a type, everything installed at that point counts as known. Spell lists aren't checked. The message can be turned off in the module settings.

### Sources
The source menu lists the compendiums with the selected type of content and how many entries they have.
- Unticking a compendium hides its content but keeps your selection for later.
- **Allow new entries** makes everything added to a compendium later available automatically. The current selection doesn't change; if nothing is selected yet, everything is allowed.
- D&D 5e has its own list of compendiums the Compendium Browser shows. When you allow something, its compendium is switched on there too. A warning triangle marks sources that are still switched off there; click it to switch them on. The module never switches one off.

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

### Allowing Single Entries
Open an item, monster or vehicle from a compendium, click the **⋮** button in the sheet's title bar and choose **Allow for Players (DCM)** or **Hide from Players (DCM)**. If its compendium isn't one of your sources, the entry opens the source menu instead.

The configuration menus, the Compendium sidebar buttons and the sheet toggle are available to the GM and to any user with the **Modify Configuration Settings** permission (set in Foundry's Configure Permissions menu), so you can let an Assistant GM or a trusted player manage the allowed content.

[DCM-demo.webm](https://github.com/user-attachments/assets/5599f62d-e2ae-4390-91f6-2115491de756)

### Adding Spell Lists
Adding new spell lists is easy with the DCM. Go to the Spell Lists tab in the configuration menu, and select the lists you want to be used. All selected lists will be loaded the next time you reload the window.

#### Module Spell Lists
Right now there isn't a way to unload spell lists registered by modules so it's not possible to remove spells loaded by the SRD, PHB or Tashas modules (though the SRD and Tasha's spells can be hidden by ensuring the SRD spell compendium is not set as a source in the main Compendium Browser settings).

As a work-around, the spell list journal pages generated by the Player Handbook function only include spells allowed by the spell filtering you specify (if enabled), so the SRD/Tasha spells can be removed from these complete lists by not including them in the accepted spell selection.

### Clearing, Exporting and Importing
- **Clear Settings** can tidy up entries of modules you removed, reset the sources, or reset the selections.
- **Export Settings** and **Load Settings** move everything to another world. Files from older versions still work.

### For Developers
`game.modules.get("niks-dnd5e-content-manager").api` offers `isAllowed({documentName, type, uuid})`, `listAllowed(type)`, `openContentSelector(type)`, `openSourceSelector(type)` and `openNewContent()`.

## Limitations
- Items and actors that are only in the world, not in a compendium, are never filtered. Class and monster features aren't either.
- Changes to spell lists need a reload.

## License
This package is under an MIT license and the Foundry Virtual Tabletop Limited License Agreement for module development.

## Acknowledgements
This module wouldn't be possible without the core D&D 5E system, the UI heavily borrows from the excellent dev work on the Compendium Browser makes extensive re-use of it's styling, so a big thank you to the developers!
Additional thanks to folks from the League of Extraordinary FoundryVTT Developers discord for answer some no-doubt silly questions

#### D&D 5e Code Re-use
The packaging code in /scripts/packaging, which compiles the compendium, was originally written by the dnd5e system authors. It is re-published in accordance with the MIT License.

## Modules by Nik

All modules by Nik, with what they do: **[nschoenwald.github.io](https://nschoenwald.github.io/)**
