# PoB2 calculation adapter

The build window uses the built-in Exile Compass engine. This adapter is retained for development and tests.

Exile Compass retains its Vue editor and starts a separate Node/LuaJIT worker for each calculation. The worker loads the unmodified headless PoE 2 engine from [Path of Building Community](https://pathofbuilding.community/). XML is passed as data through stdin, not interpolated into Lua source. Results are bounded, checked and returned through builds-only IPC.

Prepare the optional Windows x64 runtime from the repository root:

```powershell
node scripts/setup-pob2.mjs
```

The script downloads about 45 MB to `.privacy-work/pob2-engine`, with Git blob integrity checks. It pins [Path of Building PoE2 v0.27.0, revision fe64d19](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/tree/fe64d19f40608af7595d4a737441c7651aa33e2f), tree `1_0`. It retains the upstream `LICENSE.md` (MIT and third-party notices). The runtime is not committed or automatically updated. An optional destination argument is supported. The adapter requires the prepared manifest format. x86 is not supported by this prototype runtime.

The build XML format uses `targetVersion="0_1"`; its passive spec uses `treeVersion="1_0"`. These identifiers must not be conflated. Class IDs use `classInternalId`, and no Ascendancy is an empty `ascendancyInternalId`. The worker verifies class, requested passive nodes and explicit newly generated main skill before returning results. Invalid results, timeouts and incompatible nodes produce an error; they never fall back to the simplified engine.

Imported builds retain their original skill groups, supports, items and configuration. This partial editor cannot yet edit their gear/skills for PoB2; such changes are refused. New builds support one Fireball from the upstream gem database and English item descriptions. Manual modifiers are not mapped. The displayed GGG tree and the PoB2 engine tree are separate snapshots; exact agreement with game patch 1.0.0c is unverified.

Checks: `npx vitest run --pool=threads tests/renderer/build-pob-document.test.ts tests/renderer/build-pob-calculations.test.ts tests/main/pob2-engine.test.ts`. To include real native calculations, set `POB2_RUNTIME` to the prepared folder before running the native test file. No game interaction is required.
