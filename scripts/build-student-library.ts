// Run from the repository root after building prototypes/s3-offline.
import { readFile, writeFile } from 'node:fs/promises';
import { createPractice } from '../src/lessons/collectionSimulation';
import { libraryMain } from '../src/lessons/studentLibrary';
import { compileFiles } from '../prototypes/s3-offline/compiler.mjs';
import { browserInput, validateArtifact } from '../public/s3-contract.mjs';
import { sha256 } from '../public/avr-contract.mjs';
const readPack = async (name: string) =>
  JSON.parse(await readFile('prototypes/s3-offline/release/' + name + '.json', 'utf8'));
globalThis.fetch = async (url) => {
  const name = String(url)
    .replace(/^\/app\/[^/]+\//, '')
    .replace(/^\//, '');
  if (name.includes('..')) throw Error('Nepoznata putanja izvora.');
  return new Response(await readFile('public/' + name));
};
const p = await createPractice({ track: 'iot', exercise: 'V4.2', edition: 'Arduino' }, { withBuild: false });
for (const mode of ['A', 'B'] as const) {
  p.files[p.entryFile] = libraryMain(false, mode);
  const input = browserInput(p),
    core = await readPack('core');
  const libs = await Promise.all(
    input.toolchain.libraries.map(async (l: { name: string; digest: string }) => {
      const pack = await readPack('lib-' + l.name);
      if (pack.digest !== l.digest) throw Error('Neodgovarajuća biblioteka ' + l.name);
      return { ...pack, name: l.name };
    }),
  );
  const bytes = await compileFiles(input.files, core, libs);
  const artifact = {
    format: 'esp32-lab-s3-build',
    version: 3,
    boardId: input.boardId,
    boardProfile: input.boardProfile,
    fqbn: input.fqbn,
    toolchain: input.toolchain,
    inputHash: await sha256(JSON.stringify(input)),
    wasmHash: await sha256(bytes),
    wasmBytes: bytes.length,
    memoryBytes: 2097152,
    wasm: Buffer.from(bytes).toString('base64'),
    diagnostics: '',
    messages: [],
  };
  await validateArtifact(p, artifact);
  await writeFile(
    'public/pokusi/biblioteka/pocetni-' + mode.toLowerCase() + '.json',
    JSON.stringify(artifact) + '\n',
  );
}
