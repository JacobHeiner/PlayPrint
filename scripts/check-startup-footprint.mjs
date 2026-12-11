import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import ts from 'typescript';

// Raw bytes are deterministic across Node/zlib versions. Leave room above
// the V7.1.9 baseline without quietly giving back the V7 optimization.
export const startupRawByteLimit = 1_580_000;
const root = new URL('../', import.meta.url);
const qrModules = new Set(['app/domain/profile-qr.js', 'app/vendor/qrcode-generator.mjs']);

export function startupFootprint() {
  const html = readFileSync(new URL('index.html', root), 'utf8');
  const scripts = [...html.matchAll(/<script type="module" src="([^"]+)"/g)].map(([,src])=>src);
  const importMap = html.match(/<script type="importmap" id="release-imports">([\s\S]*?)<\/script>/);
  if (!scripts.length || !importMap) throw Error('Missing built entry or release import map; run npm run build first.');
  const imports = new Map(Object.entries(JSON.parse(importMap[1]).imports).map(([key, value]) =>
    [key.startsWith('.') ? new URL(key, root).href : key, new URL(value, root)]));
  const seen = new Set(), files = [];
  let rawBytes = 0, gzipBytes = 0;

  function visit(url) {
    if (seen.has(url.href)) return;
    if (url.protocol !== 'file:' || !url.pathname.startsWith(root.pathname))
      throw Error('Static startup imports must resolve inside this release: ' + url.href);
    seen.add(url.href);
    const file = url.pathname.slice(root.pathname.length);
    const data = readFileSync(url);
    files.push(file);
    rawBytes += data.byteLength;
    gzipBytes += gzipSync(data).byteLength;
    const tree = ts.createSourceFile(file, data.toString('utf8'), ts.ScriptTarget.Latest, false, ts.ScriptKind.JS);
    for (const node of tree.statements) {
      if (!(ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) || !node.moduleSpecifier) continue;
      const specifier = node.moduleSpecifier.text;
      const relative = specifier.startsWith('.') ? new URL(specifier, url) : undefined;
      const next = imports.get(relative?.href ?? specifier) ?? relative;
      if (!next) throw Error('Unmapped static startup import: ' + specifier + ' in ' + file);
      visit(next);
    }
  }
  for (const src of scripts) visit(new URL(src, root));
  return { files, rawBytes, gzipBytes };
}

export function startupProblems({ files, rawBytes }) {
  const problems = [];
  for (const file of files) {
    if (qrModules.has(file)) problems.push('Profile QR work must stay off the startup path: ' + file);
  }
  if (rawBytes > startupRawByteLimit)
    problems.push(`Startup JS exceeds ${startupRawByteLimit} raw bytes; inspect the new static imports or review the budget.`);
  return problems;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = startupFootprint();
  console.log(`Static startup JS: ${result.files.length} modules, ${result.rawBytes} raw bytes, ${result.gzipBytes} estimated gzip bytes.`);
  for (const problem of startupProblems(result)) {
    console.error(problem);
    process.exitCode = 1;
  }
}
