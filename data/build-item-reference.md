# Build item reference

The reference uses the Path of Building Community PoE 2 v0.27.0 data at revision `fe64d19f40608af7595d4a737441c7651aa33e2f`. It includes 1,910 bases, 507 unique entries and 10,188 modifier entries. Item data © Grinding Gear Games. [PoB2 source](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/tree/fe64d19f40608af7595d4a737441c7651aa33e2f/src/Data) · [MIT notice](../assets/pob2/LICENSE.txt)

The Russian layer uses RePoE PoE 2 1.0.1.2.2, the checked-in bilingual trade and passive-tree dictionaries, and the editorial supplement in [build-item-ru.tsv](../scripts/build-item-ru.tsv). Real item copies preserve their original game text and values. [RePoE Russian data](https://repoe-fork.github.io/poe2/Russian/)

To regenerate, prepare the pinned x64 runtime with `scripts/setup-pob2.mjs`. Set up `.privacy-work/catalog-l10n` with `base_items.min.json`, `mods.min.json` and `uniques.min.json` from the Russian RePoE directory. Save the English `mods.min.json` as `mods.en.min.json` in the same directory.

```powershell
node scripts/read-pob2-generated-uniques.cjs .privacy-work/pob2-engine > .privacy-work/generated-uniques-output.txt
node scripts/export-build-items.mjs
```

The export preserves the original one-based selector indices, roll ranges and version eligibility. The catalogue displays the selected properties in either language. The quality preview for real item copies uses their displayed, rounded values.

Jewel base cards list available prefixes and suffixes from the pinned PoB2 mod pool. Eligibility uses the first matching spawn-weight tag. The export also writes the weapon base-to-class index used for compact PoB2 equipment imports.
