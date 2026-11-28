import { buildFile, validateArtifact } from '../../public/arduino-contract.mjs';
import { runtimeAsset } from '../platform/assets';
import type { Project } from '../project/model';

export function courseBuildPaths(id: string, index: number, version = 2) {
  if (id === 'V2.2') return ['pokusi/http/pocetni.json', 'pokusi/http/interval-3000.json'];
  if (id === 'V2.3' && index === 1)
    return [version === 3 ? 'pokusi/mqtt/pocetni.json' : 'pokusi/network/pocetni-mqtt.json'];
  return ['pokusi/http/pocetni.json'];
}
export async function preparedCourseBuild(p: Project, paths: string[]) {
  for (const path of paths) {
    const response = await fetch(runtimeAsset(path));
    if (!response.ok) continue;
    const candidate = await response.json();
    try {
      return await validateArtifact(p, candidate);
    } catch {
      /* Each prepared binary belongs only to the exact matching source. */
    }
  }
}

export async function switchComparisonProgram(p: Project, mode: 'http' | 'mqtt') {
  const metadata = JSON.parse(p.files['zbirka.json']);
  const old = metadata.networkMode ?? 'http';
  if (old === mode) return p.files;
  const files = { ...p.files };
  const ext = p.language === 'micropython' ? 'py' : 'ino';
  const adapter = 'mreza.' + (ext === 'py' ? 'py' : 'h');
  async function source(path: string) {
    const response = await fetch(runtimeAsset('pokusi/' + path));
    if (!response.ok) throw Error('Program iz ove izvedbe nije dostupan.');
    return response.text();
  }
  files['program-' + old + '.txt'] = files[p.entryFile];
  if (metadata.gradingVersion === 3) {
    files['prijenos-' + old + '.txt'] = files[adapter];
    files[adapter] = files['prijenos-' + mode + '.txt'] ?? (await source(mode + '/' + adapter));
  } else if (old === 'http') {
    files['prijenos-http.txt'] = files[adapter];
    delete files[adapter];
  }
  if (mode === 'http') files[adapter] = files['prijenos-http.txt'] ?? (await source('http/' + adapter));
  files[p.entryFile] =
    files['program-' + mode + '.txt'] ??
    (mode === 'http'
      ? await source('http/main.' + ext)
      : metadata.gradingVersion === 3
        ? await source('mqtt/main.' + ext)
        : (await source('network/main.' + ext)).replace('"HTTP"', '"MQTT"'));
  files['zbirka.json'] = JSON.stringify({ ...metadata, networkMode: mode });
  if (p.language === 'arduino-cpp') {
    const key = buildFile(p);
    delete files[key];
    const artifact = await preparedCourseBuild(
      { ...p, files },
      courseBuildPaths('V2.3', mode === 'http' ? 0 : 1, metadata.gradingVersion),
    );
    if (artifact) files[key] = JSON.stringify(artifact);
  }
  return files;
}
