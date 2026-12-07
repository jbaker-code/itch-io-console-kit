// usage: node audit-kit.mjs <sdkRoot> <kitRoot> - runs the SDK's two audits over a kit's src, scripts, bin
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const [sdk, kit] = process.argv.slice(2);
const { deleteAudit, scratchAudit, listSources } = await import(pathToFileURL(path.join(sdk, 'src/tests/lib/source-audit.mjs')).href);
const files = listSources(kit, ['src', 'scripts', 'bin'].filter((d) => fs.existsSync(path.join(kit, d))));
const hits = files.flatMap((rel) => { const t = fs.readFileSync(path.join(kit, rel), 'utf8'); return [...scratchAudit(rel, t), ...deleteAudit(rel, t, { isTest: rel.startsWith('src/tests/') })]; });
console.log(`${files.length} files, ${hits.length} findings`); for (const h of hits) console.log('  ' + h);
