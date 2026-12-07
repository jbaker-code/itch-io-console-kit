# Questions, 01-port

No open question blocks this round. Two things for Jason to decide when convenient, neither needed for the port:

1. **A fresh clone of the kit cannot `npm install` on its own.** `package.json` has three `file:` links: the SDK (`file:../itch-io-console-kit`, new) and the two tooling links that were already there (`@codercowboy/claude-tpm`, `jason-code`, two levels up). A stranger cloning `github.com/jbaker-code/itch-io-nes-kit` gets an install error until the SDK is published or sits beside the kit. The README now says the SDK has to be next to the kit; whether to publish the SDK (or vendor it) is yours to call.
2. **The Game Boy kit's unit-test scratch is never cleaned** (`inventory.md`): three of its unit files compare a realpath'd `scratchDir` path against `path.resolve(os.tmpdir())`, so the guard is always false on macOS and `$TMPDIR/itch-io-gb-kit/gb-cli/` and `gb-config-cli/` keep their run folders. A one-word fix per file in `../itch-io-gb-kit`, outside this round's boundary.
