import { zipSync, strToU8 } from 'fflate';
import { pathNames, type Unit } from './catalog';
import type { Draft } from './drafts';
const esc = (x: string) => x.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
export function report(d: Draft, u: Unit) {
  const lines = [
    pathNames[d.path] + ' · 4. razred',
    u.id + ' · ' + u.title,
    'Ishodi ' + u.outcomes,
    'Zadatak',
    u.task,
    'Dokaz rada',
    u.proof,
    'Zaključak učenika',
    d.note || '—',
    'Lokalna samoprovjera',
    ...d.checks.map(
      (v) => (v.pass ? '✓ ' : '✗ ') + v.label + ' | očekivano ' + v.expected + ' | opaženo ' + v.actual,
    ),
    ...(['A', 'B'] as const).flatMap((slot) => {
      const e = d.experiments?.[slot];
      if (!e) return ['Pokus ' + slot + ' · nije zabilježen'];
      return [
        'Pokus ' + slot,
        ...(e.kind === 'koraci'
          ? [JSON.stringify(e.inputs), ...e.source.split('\n')]
          : [
              e.request.metoda + ' ' + e.request.putanja + ' ' + e.request.tekst,
              ...[e.model, e.api, e.orm].flatMap((source) => source.split('\n')),
            ]),
      ];
    }),
    'Trag sadašnjeg pokusa',
    ...d.frames.map((f) => JSON.stringify(f.input) + ' → ' + JSON.stringify(f.output)),
    'Trag za usporedbu',
    ...d.baseline.map((f) => JSON.stringify(f.input) + ' → ' + JSON.stringify(f.output)),
    'Dokazi sheme i sadržaja baze',
    ...(d.evidence ?? []).flatMap((v) => v.split('\n')),
    'HTTP zahtjevi i odgovori',
    ...d.logs.map(
      (l) =>
        l.request.metoda +
        ' ' +
        l.request.putanja +
        ' ' +
        l.request.tekst +
        ' → ' +
        l.response.status +
        ' ' +
        JSON.stringify(l.response.tijelo ?? null),
    ),
    ...[d.source, d.model, d.api, d.orm].filter(Boolean).flatMap((s) => ['Izvor programa', ...s.split('\n')]),
  ];
  const xml = (s: string) => strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + s);
  return zipSync({
    '[Content_Types].xml': xml(
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    ),
    '_rels/.rels': xml(
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    ),
    'word/document.xml': xml(
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
        lines
          .map(
            (s) =>
              '<w:p><w:r><w:t xml:space="preserve">' +
              esc(s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')) +
              '</w:t></w:r></w:p>',
          )
          .join('') +
        '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr></w:body></w:document>',
    ),
  });
}
