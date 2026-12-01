export const frameCriteria = [
  { id: 'reference', description: 'Obje slike imaju upaljene referentne piksele (2, 2) i (5, 2).', maxPoints: 2 },
  { id: 'prije', description: 'Na prvoj je slici pun pravokutnik 6 × 4 od (120, 20), na praznoj pozadini.', maxPoints: 4 },
  { id: 'poslije', description: 'Na drugoj je slici pravokutnik pomaknut za 5 piksela udesno. Stari položaj je obrisan i ostaju tri vidljiva stupca.', maxPoints: 4 },
];

export function litPixel(frame: ArrayLike<number>, x: number, y: number) {
  return Boolean(frame[x + (y >> 3) * 128] & (1 << (y & 7)));
}

function shapeMatches(frame: ArrayLike<number> | undefined, left: number) {
  if (frame?.length !== 1024) return false;
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 128; x++) {
      if (y === 2 && (x === 2 || x === 5)) continue;
      const expected = x >= left && x < left + 6 && y >= 20 && y < 24;
      if (litPixel(frame, x, y) !== expected) return false;
    }
  }
  return true;
}

export function checkFrames(frames: ArrayLike<number>[]) {
  const [before, after] = frames;
  const passed = [
    frames.length === 2 && frames.every(f => f.length === 1024 && litPixel(f, 2, 2) && litPixel(f, 5, 2)),
    shapeMatches(before, 120), shapeMatches(after, 125),
  ];
  return frameCriteria.map((c, i) => ({ ...c, passed: passed[i], points: passed[i] ? c.maxPoints : 0,
    explanation: (passed[i] ? 'Potvrđeno. ' : 'Još nije potvrđeno. ') + c.description }));
}
