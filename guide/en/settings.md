[Exile Compass](../../README.md) · [All sections](../README.md) · [Русский](../ru/settings.md)

# Settings and data

Settings are grouped into General, Overlay frame, Trading, Campaign and farming, Equipment and loot, Game data, What’s new and About. Top tabs stay pinned while scrolling.

- **Hotkeys:** General → Hotkeys, searchable by tool name or combination. Record a press or select keys, then save.
- **Appearance:** decorative and simple grey themes, opacity, saved positions and sizes. Pinning prevents moving and resizing.
- **Trading:** DND, sound, volume, custom audio, conversation display and reply templates.
- **Quest guidance:** Trading → Price check → Search, after manual capture.
- **Price-check background opacity:** Trading → Price check → Search. The separate 30–100% slider works in both themes.
- **Item position frame:** Trading → Price check → Search. Choose any color and a square, circle or diamond shape, with a preview. The selection is saved in your profile and applied to the frame at the capture position.
- **Sources:** Client.txt and production_Config.ini under General → Game and files, with explanations.
- **What’s new:** versioned changes, shown for the installed version after updating.

Personal settings, logs and plans are excluded from the public repository. Profiles live in ExileCompass beside the game; service data may use AppData/ExileCompass. MarketRitual remains a migration source.

About contains contacts, sources and third-party licences. “More than … installations” is a rounded count of EXE downloads across releases, not unique installs. Update checks open the release page; this documentation does not change the endpoint.

## Screenshots

[![Hotkey search](../../assets/readme/en/gallery-settings-018.png)](../../assets/readme/en/gallery-settings-018.png)

The settings window automatically remembers its size and position. Reopening restores its geometry; if the monitor is unavailable, the window is moved onto an available display.

Toggle the “Your item” column in Trading → Price check → Search using “Show my item values in listing previews”. It is enabled by default and saved in the profile. When disabled, listing properties use the full card width.

“Highlight selected stats in listing previews” under Price check → Search controls gold outlines on matching stats. It is enabled by default, saved in the profile and independent of the “Your item” column.

The item position frame supports no animation, blinking, a smooth pulse with a colored fill, and an orbiting contour highlight with a trail. Animation follows the selected color and shape, appears immediately in the preview and is saved in the profile. Older profiles keep a static frame.

Under Overlay → Game window and skills → Enlarged skill icons, take a screenshot, select both corners of an icon including its in-game indicator, set destination X/Y percentages, scale and opacity, then save. Up to 8 crops refresh up to 10 times a second while the game is active. This is a live copy of visible UI: cooldown animations and numbers come from the game, with no keypress-based timer. If the game displays no indicator, no countdown is invented. Copies are click-through. Source regions are limited to 512×512 game pixels; copies overlapping source icons are hidden to prevent recursive capture. Reselect after changing the window aspect ratio. Images stay in memory and are not written to disk.

About → Components and licenses → Exile-UI · MIT includes Lailloken attribution, the original project link and the complete MIT text for Act-Decoder materials. The notice is available offline even before downloading the catalogue.

The same section includes Path of Building Community (PoE 2), with its GitHub repository and the MIT license for the build reference.

In campaign layouts, side buttons open map selection, information and the legend; rotation, mirroring, zoom and opacity sit below the drawing. Help and legend are click-to-open in Russian and English.

Each quick-menu action and category has a separate corner i button. Descriptions open only on click, do not launch the tool and do not appear on ordinary hover. Click again, click outside or press Escape to close. Descriptions are available in Russian and English; title alignment is unchanged.

Enlarged skill icon setup uses a dedicated skill-bar capture mode with its own prompts and 3 → 2 → 1 countdown, without Sekhema map instructions.

Capture includes only the bottom-right skill bar and enlarges it for icon selection. The area is anchored to the corner and scales with game window height; selected icons retain full-window coordinates. Intended for the standard keyboard and mouse HUD.

Skill icons are detected in the capture automatically. Empty dark slots are skipped; key labels are excluded from occupancy checks. Click a green frame to add one skill or use Add all detected skills. Two-corner manual selection remains available for missed icons. For best results, capture the bar while skills are off cooldown.

Detection fits the complete panel borders: five lower slots and three upper slots. All eight frame positions are saved automatically for each game client size and reused after restart. For another resolution, scaled positions are checked first; mismatched borders trigger a new search. Empty slots are not added as skills. After changing the game UI scale, click Re-detect slot borders.

On the Overlay page, enlarged skills and game window settings are grouped under Game window and skills. Both sections start collapsed and open when their heading is clicked. Enlarged skills carry the same In development badge as campaign map sample collection.

Window layouts and Game window and skills have separate bordered blocks. The latter lists the collapsed game window and stash grid section first, followed by enlarged skills and cooldowns with the In development badge.

The native window title displays only Exile Compass. Inside settings, the current version appears beside the app name and remains available in About.

Settings content reserves space for the vertical scrollbar. Expanding lists and licence disclosures no longer changes the page width or reflows the description at the top.

About → Community and feedback provides styled Discord and GitHub links. GitHub opens the Exile Compass project page. Failed update checks suggest trying later or checking the version manually on GitHub; the project link also works when automatic checking fails.

Outgoing cards show the seller’s character name below the item. Under Trading → Requests → Trade card buttons, configure incoming and outgoing cards independently. Check a button to show it, and drag it to reorder or move between rows. Choose one or two rows; the default uses two. Hidden buttons are listed below, with a separate reset for each direction. Alt + ← / → reorders buttons with the keyboard. Click Save to apply the layout.

English reply language uses the EN label in trade cards and button settings.

Buttons use compact horizontal entries. Drag the dotted handle with the mouse; the marker shows the insertion point, including in another row.

Only the inner area of each icon is enlarged, without its key badge; selection outlines match the actual live crop. Older selections are cropped without a new screenshot too. Click Save to retain skills and their settings. When reopening settings, the screenshot is absent because images are not stored on disk; selected skills remain available. Edit position, scale and opacity directly. Change selected skills takes a new screenshot only when selecting different icons.

The area is always square: 80% of the slot side, inset 10% from the left and 20% from the top. Manual selection also preserves a square shape. It starts below the top strip and ends above the action key badge.

Under Overlay → Game window and skills → Enlarged skill icons, Show enlarged skills hides or restores the entire set without changing individual toggles or positions. Enable Show only for the skills you need.

The game-window diagram shows life and mana globes, flasks, charms, menu buttons, skills, the experience bar, the minimap and the quest tracker to scale. Drag each icon separately on the diagram. Icons snap to game-window edges and neighbouring icons with an 8-pixel gap. Horizontal row and Vertical column arrange enabled icons and wrap when space runs out. Arrow keys move 1 pixel, or 10 with Shift. Esc cancels the current drag. Click Save to apply the layout in game. New icons get free positions, and old icons stored at identical positions are automatically separated. No new screenshot is needed for placement; thumbnails appear after capture, while reopening shows skill numbers.

The overlay displays the in-game animation inside each icon; it does not calculate cooldowns separately.

Selected icons in the screenshot show numbers matching their settings blocks. Grabbing an icon on the diagram hides settings and continues placement at actual size over the game. Settings return 2 seconds after release. Grabbing any icon during that delay cancels the countdown; another countdown starts on release. Edge and neighbour snapping with an 8-pixel gap remain available. Esc cancels placement; closing the game or changing its window safely ends editing. The resulting position returns to the settings form; click Save.

Overall skill opacity adjusts the full set from 20% to 100% and multiplies each icon’s individual opacity. Click Save to retain it.

Skills are numbered by their source positions, from left to right across the top row, then the bottom row. Saved selections use the same order.

For enlarged skills, click detected frames to toggle selection (bright green means selected, dim grey means deselected). Transfer selected and Add all detected replace the current set. Read name starts a 3-second countdown: hover over that skill in the game. OCR locates the turquoise title across the screenshot as the tooltip moves or changes width. It uses the configured game language, falling back to the app language, and requires the matching Windows OCR language. Edit the result if needed and save through the main settings button.

The independent build editor is available through the highlighted Builds button in the left settings sidebar. Profiles, the tree, items, skills and the initial calculation engine are described in the [build guide](builds.md).

The sidebar groups pages under Application, Game tools and Data and help. A separate highlighted Builds button opens the standalone editor.

Shortcut recording is labelled “Record by pressing”. The label does not imply a fixed key count; supported combinations depend on the action.
