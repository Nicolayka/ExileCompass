# Builds

Click the highlighted Builds button in the left settings sidebar. The editor opens in a separate large window that can be moved, resized and maximized. Its position and size are saved. Once the editor opens, Settings hides so it leaves the game area clear for item capture. Closing hides the editor and retains the draft until the app exits. This editor is in development. It uses the built-in Exile Compass calculation engine.

## Profiles

Create a build and set its name. The character section contains the elemental resistance penalty, notes and additional bonuses. Class, Ascendancy, level and point budgets are edited directly in the tree section. Save up to 8 separate builds, duplicate a profile or delete it with confirmation. Save or discard edits before switching profiles.

Use Save build to persist the profile. Each build has independent equipment, skills, passive allocation, additional effects and notes. Changes from another window are detected when saving.

## Passive tree

Nodes, coordinates, connections, class attributes and class-specific effects come from [GGG’s official export](https://github.com/grindinggear/poe2-skilltree-export). The snapshot retrieved on 2026-12-20 contains 5592 positioned nodes. All 27 Ascendancy names, classes, node names and tooltips follow the interface language (RU/EN). Localization covers all 5592 nodes and 324 overrides. Russian text uses PoE2DB data with supplemental translations where upstream strings are missing. Original English calculation data stays separate.

The centre shows the official class illustration. Selecting an Ascendancy replaces it with the matching portrait, including the separate Abyssal Lich variant. Original GGG icons, frames, allocation states and curved connections are used. Map labels are hidden by default and can be enabled with Show node names. Descriptions appear on hover and in the selected-node panel.

Level, quest points, available passive points and Ascendancy points are above the map. Enter the passive budget manually or calculate it from level and quests. If the budget is below the allocation, saving is blocked until the allocation or budget is corrected.

Drag to pan and use the mouse wheel or buttons to zoom. Search by name or modifier, inspect a node and choose Allocate path. The editor finds a shortest path from your allocated tree and checks the available points. Attribute nodes allow Strength, Dexterity or Intelligence. Refund dependent branches before removing a connecting node. The Ascendancy has its own tree section and point budget.

Changing class clears the allocation. Changing Ascendancy refunds its nodes. An allocation from another snapshot remains stored, while calculation requires explicitly selecting the current snapshot and reallocating points.

Each row shows the remaining weapon set quota and its maximum in parentheses. The tooltip shows how much you can actually spend. Total usage is the shared path plus the most heavily allocated set. The campaign grants up to 24 weapon set points, and Olroth’s Boon adds one. Select a set in the node popup to allocate a route to it. These allowances use the total passive budget. The tree settings let you specify quest reward progress. Manifold Master converts six more points and unlocks set III. Witchhunter’s Weapon Master converts up to 100 points.

## Equipment and skills

Copy equipment from the existing upgrade plan, capture individual items through the shared countdown or paste their descriptions. Item classes are checked against the selected slots. Quivers contribute only with bows, and only quivers contribute from the off hand while a bow is equipped. Incompatible items stay in the draft and produce a calculation warning. Edits to copied equipment belong to the build.

Select I, II or the unlocked III above the equipment grid. Both hand slots are saved for each set and used in that set’s calculations. Armour and jewellery are shared. JSON preserves every set.

All items is the default view and includes personal items, bases and uniques. The Jewels filter shows nine bases and sixteen unique entries, including the three Grand Spectrum variants. Bases without inherent modifiers show the prefix and suffix pools with roll ranges.

The item catalogue includes personal items, ready-to-use templates, bases, uniques and affixes. Filter by weapons and quivers, armour, jewellery, jewels, flasks, charms or other items. Search names and modifiers in either language. The reference preserves base properties, requirements and roll ranges. Use the version and variant selectors on a unique item to see that combination’s properties. The Russian reference uses game terminology and editorial translations for additional descriptions. Copy an item from the game and use Save to catalogue to preserve its actual rolls independently of history.

In Find an outfit, enter minimum resistances, life or energy shield as needed. The optimizer evaluates items from your catalogue, history, the gear plan and the draft, preserves requirements of usable skills, and shows final stats and the impact of each swap. Applying the outfit edits the draft. Select a supported jewel from your catalogue, history or a saved build in an allocated socket.

Pasting an item opens a preview for every compatible slot. For capture, select a slot in the editor first. The captured item stays assigned to that slot until applied, even if another slot is highlighted. If the item does not fit, select the intended slot and capture again. For example, a ring can be compared against both equipped rings. Preview cards retain their left and right slot order. A two-handed sword is offered for the main hand, with the off-hand option available when Giant’s Blood is active. Equip updates the draft, and Save build persists the change.

Preview quality on supported bases in the catalogue or on copied items in the equipment editor. Catalyst simulations use the tags from an advanced copy of a ring, amulet or supported jewel. Projections use the rounded properties shown by the game.

The PoB2 v0.27.0 catalogue includes 230 skill gems, 60 Spirit gems, 657 supports, and 297 granted-skill entries. Enter a name or goal in Russian or English, such as “zap enemies” or “freeze groups of enemies”, to compare recommendations and descriptions. Matching runs locally using names, descriptions, and skill types. The usable-only filter checks the gem’s starting level against your character. Eviscerate shows its sword and Frenzy Charge requirements. Parry separates shield, dagger, one-handed sword, and two-handed sword variants.

Each gem shows its required uncut gem type and minimum level. For example, War Banner requires a level 4 Uncut Spirit Gem and Rapid Attacks II requires a level 4 Uncut Support Gem. Character requirements are shown separately. The results count reflects the current filter and includes granted skills in the full skill catalogue.

Select a level or use Increase level for skill and Spirit gems. The level selector includes corrupted level 21. Open Support Gems on the selected skill to socket a compatible support, or replace it with a higher rank from the same family. Compatibility covers skill types, conflicts within a group, and repeated Lineage or Spirit-reserving supports across the build. Individual spectre and companion stats depend on the creature. Spirit requirements are checked per skill. Gem quality and attached supports are saved with the profile. Ascendancy sources are also listed for the current class.

Seven spells show single-hit DPS. Essence Drain covers its projectile hit and Unearth covers its bone spike hit. Damage calculations for catalogue attacks and persistent skills are outside the current model. The manual spell editor is available beside the catalogue. The data snapshot is pinned to PoB2 v0.27.0. [Data source and validation](../../data/build-skills.md).

Enter support and condition effects explicitly, including their source. Use negative values for reductions. Increased/reduced modifiers add together, while more/less modifiers multiply. Permanent rewards can be entered in the character section. Check for duplicate effects between recognized equipment and manual bonuses.

## Calculations

Choose a skill in Calculations. Editing the draft updates the results and the left sidebar immediately. The sections show DPS, damage and cast rate, defences, resistances, resources, and attributes. Expand a stat to see its base value, multipliers, limits, and modifier sources. For builds with passives assigned to weapon sets, the selector changes which passives apply. Set III is available with Manifold Master allocated. Calculations and gear previews use the editor’s shared equipment.

The mini-summary highlights DPS and average hit, and groups attributes, resources, defences, recovery and resistances. The summary shows each stat as a compact label-value row, including all five hit thresholds. EHP follows the scenario in Calculations → Defence. Values display up to three decimal places. Hover a number to see its full calculated value.

Sets I and II are available to all classes. Set III requires Manifold Master. Reassign ordinary set III passives before refunding Manifold Master or changing Ascendancy.

Set target armour in Calculation settings to estimate physical damage. Armour is applied separately to the average normal hit and average critical hit. Blank armour defaults to zero. Elemental and chaos damage use the configured target resistances.

The overlay menu and editor header label Builds as In development. Hit calculations apply unconditional penetration from the tree, equipment and manual modifiers to the relevant damage types. The breakdown shows penetration sources and target resistance before and after it. Penetration stops at zero and preserves existing negative resistance.

Level-one base life is 28, increasing by 12 per level and 2 per Strength. Level-one base mana is 34, increasing by 4 per level and 2 per Intelligence. Default maximum resistance is 75%, with a 90% maximum resistance ceiling. The elemental penalty is entered manually and excludes chaos. Formula references cover [life](https://mobalytics.gg/poe-2/guides/life), [mana](https://mobalytics.gg/poe-2/guides/mana), [attributes](https://poe2db.tw/us/Attributes) and [critical hits](https://poe2db.tw/Critical_Hits).

Spells support five damage types. Enter base values in Skills or apply the Fireball preset. DPS assumes one hit per cast and continuous casting. Physical hits account for configured target armour. Basic sword and bow hits, the Lightning Arrow hit and the opening Ice Strike hit are modelled, including their conversion. Damage over time, ailments, minions, radius and unique jewels, and special Ascendancy mechanics are outside the built-in model. Unrecognized effects appear below the calculations.

[Equipment and loot](equipment.md) · [Guides](../README.md)

Click a node to highlight the shortest route from the allocated tree and its required intermediate nodes. The detail panel shows passive/Ascendancy point costs and any shortage. Previewing spends no points; use Allocate path to apply it.

The build window groups profile selection and saving in a top command bar, with tabs for editor sections. The map fills the main area; the left inspector contains class, Ascendancy, expandable level/point settings and selected-node details. Search and zoom sit above the map. Editor help is collapsed, other section forms have a readable maximum width, and panels adapt to narrow windows.

The welcome screen offers illustrated class selection and opens the new build tree. Import is available on the welcome screen and in the editor: Exile Compass JSON, PoB2 code/XML, and export links https://poe.ninja/poe2/pob/… and https://poe2db.tw/pob/… . For regular Ninja character profile URLs, copy the PoB code from the character page. A preview lists transferred data and warnings before opening a new unsaved profile. Save or discard current changes first. JSON export writes the current valid draft to a selected folder and preserves imported original XML.

PoB2 import is partial: the active compatible tree, compatible game item text and gems recognized in the active skill set. Incompatible trees are skipped; unhandled items/skills remain in original XML. Attribute and variant choices are read from Overrides; without those data, attribute nodes default to Strength. Budgets require review. The built-in engine uses the data transferred to the editor. PoB support gems and configuration remain in the original XML. If a site responds with HTTP 403, paste its PoB code. JSON is limited to 1 MB, XML to 500 KB.

The selected Ascendancy tree appears inside the central portrait and has a separate section. Portrait offsets, the full frame layer and start highlight orientation are corrected. Locked alternative branches are not drawn simultaneously. Added placeholder reward points were removed on request; the game reward ring is not reproduced. The tree uses GGG’s preview export for PoE 2 1.0.0. Full verification against PoE 2 1.0.1 Hotfix 4 is pending. Artwork © Grinding Gear Games.

Reset tree is in the map toolbar and asks for confirmation. Allocated nodes groups Strength, Dexterity and Intelligence and shows their total bonuses. Each numbered button opens its own passive on the map.

Allocated nodes with variants offer a selector in the detail panel. For example, choosing a warband in Lessons in War reveals its actual dependent passives instead of blank placeholders. Refund dependent nodes before changing the variant. Choices persist in JSON.

The tree sidebar shows class, Ascendancy, point budgets, and live stats for the current draft. Fit tree frames the current tree section. Hover details appear beside the node. In narrow windows, the panel moves below the map.

The entire tree is framed on opening. The controls above the map switch between the main tree and Ascendancy and display spent and available points. Search results zoom to the node, and game icons appear at closer zoom levels.

The top bar groups build selection, creation, saving, import and export. The character summary is available on every tab. Equipment uses a slot layout with a separate editor for the selected item. Select a skill to edit it. Imported PoB2 trees use pink for weapon set I, green for set II and gold for shared nodes. The sets are labelled near search and in node details. Assignments come from the import. For an allocated node, choose Shared passive, Weapon set I or Weapon set II in the side panel. Set III is available with Manifold Master allocated. The editor checks that shared and weapon set paths stay connected. The largest weapon set allocation counts against the main passive budget. Assignments are saved with the build. The editor does not yet validate the individual weapon set point cap from quest rewards and special effects.

The equipment grid uses differently sized cells, with weapon slots at the sides, armour in the center and jewellery nearby. Clicking a cell highlights it and opens its editor. Filled cells display an item name and rarity background. Hover a cell for its full label.

The equipment tab can preview items from history, the gear plan, or built-in unique templates with fixed rolls. Allocated ordinary passive tree sockets accept identified basic jewels via paste or capture. Supported direct modifiers are applied. Radius and unique effects are outside the model. Refunding a socket suspends its bonuses and keeps the jewel in the draft.

Equipped items are shown as cards with rarity, stats, requirements and modifiers. Equipment slots have fixed positions.

Item cards use the price-check colour groups. Affix names and tiers appear when supplied by the copied description.

The compact card uses tight row spacing and shows Corrupted in red above the item flavour text.

Unique item flavour text is retained in the card even when the copied description has no quotation marks.

Add **Basic weapon hit** under **Skills** with a sword or bow in the main hand. Set hit chance and the target's elemental and chaos resistance. **Calculations** shows each damage type from the weapon through modifiers and resistance to average hit and DPS. Equipment previews use the same result. This model covers one direct hit. Enemy armour, attack gems, conversion, and added damage from other slots are outside its scope.

The sidebar shows one statistic per row with values aligned on the right. Resistance overcap appears beneath the effective value.

Calculations provides Overview, Damage, Defence, Resources and Limitations tabs. DPS and average hit display one decimal; rate, time and critical chance display two. Expanded rows show the base, equipment and tree contributions, and their modifiers.

Click a node to highlight its path and open its details. Hold and drag to pan the tree.

Click a node and confirm the path beside it. Attribute nodes offer Strength, Dexterity and Intelligence. Use Rename build in the toolbar to rename a saved profile.

The top tree panel shows remaining shared points and the allocated passive count for the available weapon sets. Select an allocated passive, then choose its set or Shared passive. Recalculating the budget shows level − 1 + quest points and the allocated total.

In Master at Arms, click a locked Warband position, allocate the path to its selector, and choose a Warband in the same popup.

Hover or focus a Warband button to preview its four passives. Selecting the Warband reveals those nodes on the tree.

Choose Lightning Arrow or Ice Strike and equip the appropriate weapon. Enable the available supports in Skills. For Tsoatha, allocate the passive, enable the thrown-weapon scenario and paste the sacrificed weapon. The breakdown shows the added lightning damage and DPS contribution.

Calculations → Defence shows single-hit thresholds for all five damage types at full life and energy shield. Enter incoming damage to inspect mitigation. Equipment previews show threshold changes.

Calculations → Resources shows life and mana regeneration and the estimated mana balance of the active skill. Defence shows energy shield recharge rate and delay. Gear previews compare recovery rates.

In Calculations → Defence, choose the damage type and enemy accuracy to estimate EHP. The editor separates the single-hit threshold, damaging hits, and expected attempts after block and evasion.

The evasion breakdown separates inherent rating, equipment, and applied modifiers.

Expanded stat rows show rounding and limits when either changes the displayed result.

Use the GitHub and Discord links in the build window header to report bugs, inaccuracies, and missing mechanics.

The passive tree uses the official PoE 2 1.0.1 export. Open Tree on a build from the previous snapshot, review the nodes to refund and move the compatible allocations to the draft. Save to apply the migration. The catalogue shows updated ranges for 22 jewellery affixes. Previously captured items retain their actual rolls.

To remove a saved profile, select Delete build and confirm.

A weapon-set passive must be reachable through shared nodes and nodes assigned to the same set. A saved build with a broken path opens for repair and lists the affected nodes. Restore the paths to resume calculation and saving. PoB2 imports include passive points granted to the main tree by Ascendancy nodes. Manual total budgets retain their entered values.
