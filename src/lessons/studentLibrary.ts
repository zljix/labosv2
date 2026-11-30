import { appAsset, runtimeAsset } from '../platform/assets';
import type { Project } from '../project/model';
export type LibraryApp = 'A' | 'B';
export const libraryFile = (p: Project) =>
  p.language === 'micropython' ? 'vent_model_ucenik.py' : 'VentModelUcenik.cpp';
export function libraryMain(mp: boolean, variant: LibraryApp) {
  const name = 'program_' + variant.toLowerCase();
  if (mp)
    return [
      'try:',
      '    from ' + name + ' import pokreni',
      '    pokreni()',
      'except NotImplementedError as e:',
      '    print("Dopuni biblioteku:", e)',
      '',
    ].join('\n');
  return '#include "' + name + '.h"\n';
}
export function libraryMode(p: Project) {
  for (const app of ['A', 'B'] as const)
    if (p.files[p.entryFile]?.trim() === libraryMain(p.language === 'micropython', app).trim()) return app;
}
export function portableStudentCpp(s: string) {
  // Keep the pupil's function bodies intact. The small WASM SDK supplies math.h.
  if (s.includes('#include <cmath>') && !s.includes('#ifndef __wasm__'))
    s = s
      .replace('#include <cmath>', '#ifndef __wasm__\n#include <cmath>\n#endif')
      .replace(
        /^static_assert\(BIBLIOTEKA_DOVRSENA,.*$/m,
        (line) => '#ifndef __wasm__\n' + line + '\n#endif',
      );
  return s;
}
async function text(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw Error('Nedostaje datoteka učeničke biblioteke.');
  return response.text();
}
export async function studentLibraryFiles(mp: boolean) {
  const station = (file: string) =>
    text(appAsset('zbirke/V4_2/' + (mp ? 'MicroPython/' : 'Arduino/VentModelUcenik/') + file));
  const demo = (file: string) => text(runtimeAsset('pokusi/biblioteka/' + file));
  const files: Record<string, string> = {};
  const ext = mp ? '.py' : '.h';
  await Promise.all(
    ['program_a', 'program_b', 'postaja_sim'].map(async (name) => {
      files[name + ext] = await demo(name + ext);
    }),
  );
  if (mp) {
    files['vent_model_ucenik.py'] = await station('vent_model_ucenik.py');
    files['lab_podrska.py'] = await text(appAsset('zbirke/V4_3/lab_podrska_sim.py'));
    files['main.py'] = libraryMain(true, 'A');
  } else {
    files['VentModelUcenik.cpp'] = portableStudentCpp(await station('VentModelUcenik.cpp'));
    files['VentModelUcenik.h'] = (await station('VentModelUcenik.h')).replace(
      '#include <cmath>\n#include <cstdio>',
      '#ifdef __wasm__\n#ifdef isfinite\n#undef isfinite\n#endif\nnamespace std { inline bool isfinite(double x) { return __builtin_isfinite(x); } int snprintf(char*, size_t, const char*, ...); }\n#else\n#include <cmath>\n#include <cstdio>\n#endif',
    );
    files['main.ino'] = libraryMain(false, 'A');
  }
  return files;
}
