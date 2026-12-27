# Passive tree localization

Game text © Grinding Gear Games. The original source snapshot is `build-tree.json`; `build-tree.ru.json` is display-only localization.

Russian public data: https://poe2db.tw/data/passive-skill-tree/1.0/data_ru.json
English cross-check: https://poe2db.tw/data/passive-skill-tree/1.0/data_us.json
Retrieved 2026-12-21. Source SHA-256 and tree version are embedded in the locale document.

The original snapshot covered 5,592 node IDs and 324 overrides. English node names were checked against the bundled GGG snapshot before matching by ID. Two override translations use corresponding node entries. Remaining untranslated upstream strings use the explicitly recorded `manualSupplement`; these are project translations, not claimed official translations. HTML and game glossary markup are rendered as plain text. A few descriptions were adjusted to preserve the bundled snapshot’s mechanics rather than newer source wording; see `snapshotAdjustments`.

This text layer does not change calculation formulas, IDs, saved allocations or the source snapshot version. Any update must check ID/name alignment, numeric mechanics, class/Ascendancy variants and RU/EN display. The source GGG commit is labelled 1.0.0 preview, not 1.0.0c.

Отряды Мастера оружия сверены по экспорту GGG и PoE2DB. В RU исправлен слитный текст в Благословении Тсоаты и согласовано название Проводника штормовых морей. Художественные строки взяты из GGG отдельно и отображаются в исходном языке экспорта.

24.12.2026 — Current tree: [GGG 1.0.1 export](https://github.com/grindinggear/poe2-skilltree-export/commit/1a72b08b75823aae3110523a81f164a99511e7e7), 5,629 positioned records and 337 overrides. RePoE Russian data for 1.0.1 supplied new node names. Existing aligned translations were reused for unchanged text and numeric templates, with explicit project translations for 14 missing names and 14 new stat lines. GGG data defines the link topology and numeric mechanics.
