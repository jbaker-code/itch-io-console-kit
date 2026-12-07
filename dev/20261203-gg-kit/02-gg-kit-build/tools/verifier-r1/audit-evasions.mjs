// usage: node audit-evasions.mjs <sdkRoot> - feeds scratchAudit snippets that put scratch straight in the temp dir
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const { scratchAudit } = await import(pathToFileURL(path.join(process.argv[2], 'src/tests/lib/source-audit.mjs')).href);
const cases = {
  'import alias': "import { tmpdir as td } from 'node:os';\nconst d = path.join(td(), 'x');\n",
  'method alias': "import os from 'node:os';\nconst T = os.tmpdir;\nconst d = path.join(T(), 'x');\n",
  'destructure': "import os from 'node:os';\nconst { tmpdir } = os;\nconst d = path.join(tmpdir(), 'x');\n",
  'dynamic import': "const d = path.join((await import('node:os')).tmpdir(), 'x');\n",
  'namespace import': "import * as os from 'node:os';\nconst d = path.join(os.tmpdir(), 'x');\n",
  'concat': "import os from 'node:os';\nconst d = os.tmpdir().concat('/x');\n",
  'array join': "import os from 'node:os';\nconst d = [os.tmpdir(), 'x'].join('/');\n",
  'writeFileSync direct': "import os from 'node:os';\nfs.writeFileSync(os.tmpdir() + '/x.txt', 'a');\n",
  'mkdtemp prefix': "import os from 'node:os';\nfs.mkdtempSync(path.join(os.tmpdir(), 'x-'));\n",
  'TMPDIR env bracket': "const d = path.join(process.env['TMPDIR'], 'x');\n",
  "literal /tmp": "const d = '/tmp/itch-io-game-gear-kit/x';\nfs.mkdirSync(d);\n",
};
for (const [name, text] of Object.entries(cases)) console.log(`${name.padEnd(22)} ${scratchAudit('src/x.mjs', text).length ? 'CAUGHT' : 'missed'}`);
