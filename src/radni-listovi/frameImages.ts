import { litPixel } from './frameCheck';

// Enlarge each source pixel without interpolation so pupils can count at the edge.
export function frameImage(bytes: number[]) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#12312e';
  for (let y = 0; y < 64; y++)
    for (let x = 0; x < 128; x++)
      if (litPixel(bytes, x, y)) ctx.fillRect(x * 4, y * 4, 4, 4);
  return canvas.toDataURL('image/png');
}
