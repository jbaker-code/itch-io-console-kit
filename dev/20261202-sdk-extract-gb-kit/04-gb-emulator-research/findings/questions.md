# Open questions (for the orchestrator or the project owner)

Nothing blocked the round. These are decisions and unverified items that came out of it.

1. Is a tier A kit allowed to ship an emulator whose binary contains a Nintendo boot ROM (boytacean 0.15.0's wasm contains `DMG_BOOT`)? If not, boytacean is only usable from a rebuilt wasm. See `emulator-survey.md`, licence evidence, boytacean row. Not legal advice; the survey only reports file contents.
2. Should the adapter factory be allowed to be async for wasm cores? In Node all four wasm paths worked with async instantiation; whether a browser requires it (module over 4 KB) was not tested here.
3. Does the owner expect `squares.gb(c)` to make sound? Every emulator reports it silent (3 candidate writes to the sound registers in the ROM, against 28 in gb-sounds). If sound is expected, the ROM has a problem, not the emulators.
4. The kit's two licence tiers (A permissive, B copyleft) do not say where MPL-2.0 (mGBA) or a project with no LICENSE file (gameboy-emulator by roblouie, ISC only in `package.json`) falls. Not needed for the recommendation; needed only if either is considered.
