type Context = CanvasRenderingContext2D;
type Point = [number, number];
export interface NetworkDrawingOptions {
  field: boolean;
  compact?: boolean;
  tech: string;
  distance: number;
  gateway: boolean;
  network: boolean;
  delivered: boolean | null;
  packet: string;
  block: 'radio' | 'gateway' | 'network' | 'unknown' | null;
  progress: number;
  selected: 'sensor' | 'receiver' | 'service';
}

const ink = '#163f46';
const muted = '#4d7673';
const teal = '#007769';
const orange = '#b1472f';

function line(c: Context, points: Point[], stroke: string, width = 2) {
  c.beginPath();
  points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
  c.strokeStyle = stroke;
  c.lineWidth = width;
  c.stroke();
}

function shape(c: Context, points: Point[], fill: string, stroke?: string) {
  c.beginPath();
  points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = 1.5; c.stroke(); }
}

function box(c: Context, x: number, y: number, w: number, h: number, r: number, fill: string, stroke?: string) {
  c.beginPath(); c.moveTo(x+r, y);
  c.arcTo(x+w, y, x+w, y+h, r); c.arcTo(x+w, y+h, x, y+h, r);
  c.arcTo(x, y+h, x, y, r); c.arcTo(x, y, x+w, y, r);
  c.closePath(); c.fillStyle = fill; c.fill();
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = 1.5; c.stroke(); }
}

function oval(c: Context, x: number, y: number, rx: number, ry: number, fill: string) {
  c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fillStyle = fill; c.fill();
}

function label(c: Context, x: number, y: number, value: string, size: number, color: string, weight = 600, maxWidth?: number) {
  c.font = weight + ' ' + size + 'px "Segoe UI", Arial, sans-serif';
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = color;
  c.fillText(value, x, y, maxWidth);
}

function crop(c: Context, x: number, ground: number, k: number) {
  c.save(); c.translate(x, ground); c.scale(k, k);
  line(c, [[0, 0], [1, -35], [4, -59]], '#64734a', 2);
  for (let i = 0; i < 4; i++) {
    const y = -41 + i * 8, side = i % 2 ? 1 : -1;
    c.save(); c.translate(2, y + 3); c.rotate(side * 0.52);
    oval(c, side * 6, -2, 8, 3.8, i % 2 ? '#57945a' : '#427b55');
    c.restore();
  }
  oval(c, -3, -36, 3.4, 3.5, '#d37e53');
  oval(c, 5, -25, 3.5, 3.6, '#cd7148');
  c.restore();
}

function greenhouse(c: Context, x: number, y: number, width: number, h: number) {
  const end = x + width, depth = 22;
  const roof = y - h, eave = y - h * 0.51;
  shape(c, [[x, y], [x, eave], [x+22, roof], [end-depth, roof], [end, eave], [end, y]], '#daece0', '#88a9a0');
  for (let n = 0; n < width / 14 - 1; n++) crop(c, x+14+n*14, y-2, 0.45);
  for (let xx = x+22; xx < end-10; xx += 24) {
    line(c, [[xx-8, y], [xx-8, eave], [xx, roof+1]], '#95b3a5', 1.4);
  }
  line(c, [[x, eave], [end, eave]], '#9db7a5', 1);
  line(c, [[x+22, roof], [end-depth, roof]], '#faffed', 3);
}

function background(c: Context, field: boolean) {
  const sky = c.createLinearGradient(0, 0, 0, 210);
  sky.addColorStop(0, field ? '#deedf0' : '#e5f1ee');
  sky.addColorStop(1, '#faf1d9'); c.fillStyle = sky; c.fillRect(0, 0, 800, 260);
  oval(c, 716, 40, 23, 23, '#fbefd0');
  c.beginPath(); c.moveTo(0, 108); c.bezierCurveTo(134, 54, 243, 145, 355, 93);
  c.bezierCurveTo(545, 11, 598, 121, 800, 77); c.lineTo(800, 154); c.lineTo(0, 154); c.closePath();
  c.fillStyle = '#c9dbcd'; c.fill();
  c.beginPath(); c.moveTo(0, 132); c.bezierCurveTo(134, 110, 211, 96, 316, 122);
  c.bezierCurveTo(482, 163, 632, 91, 800, 123); c.lineTo(800, 200); c.lineTo(0, 200); c.closePath();
  c.fillStyle = '#b4cbb3'; c.fill();
  if (field) {
    c.fillStyle = '#c4cda8'; c.fillRect(0, 144, 800, 100);
    for (let i = -3; i < 13; i++) {
      shape(c, [[i*91, 145], [i*91+10, 145], [i*136+15, 225], [i*136-15, 225]], '#a2b794');
    }
    greenhouse(c, 12, 151, 196, 60);
    greenhouse(c, 231, 153, 113, 41);
    shape(c, [[415, 150], [439, 150], [633, 235], [488, 235]], '#e4d6b8');
  } else {
    // Three glazed bays give the electronics bench a recognisable setting.
    for (let x = -30; x <= 815; x += 167) {
      line(c, [[x, 0], [x, 145]], '#b6c8c0', 5);
      line(c, [[x+3, 0], [x+3, 145]], '#ecf3e8', 2);
    }
    line(c, [[0, 77], [800, 77]], '#c1d0c3', 4);
    c.fillStyle = '#e2e4d5'; c.fillRect(0, 145, 800, 75);
    box(c, 0, 143, 800, 7, 0, '#9bb1a5');
    shape(c, [[0, 194], [800, 194], [800, 216], [0, 216]], '#dcb88a');
    c.fillStyle = '#a68160'; c.fillRect(0, 216, 800, 8);
    for (let x = 14; x < 82; x += 28) {
      shape(c, [[x-9, 178], [x+10, 178], [x+7, 197], [x-6, 197]], '#a86d52');
      box(c, x-10, 175, 21, 5, 2, '#c78a67'); crop(c, x+1, 175, 0.64);
    }
  }
}

function sensor(c: Context, x: number, field: boolean) {
  if (field) {
    line(c, [[x, 159], [x, 211]], '#786d54', 6);
    line(c, [[x+2, 164], [x+2, 207]], '#a19572', 1);
  } else {
    // Probe and cable attached to the board.
    c.beginPath(); c.moveTo(x-25, 171); c.bezierCurveTo(x-39, 170, x-32, 199, x-48, 195);
    c.strokeStyle = '#536662'; c.lineWidth = 2.4; c.stroke();
    line(c, [[x-48, 195], [x-60, 190]], '#8a9b95', 4);
  }
  box(c, x-28, 138, 56, 49, 5, '#547066', ink);
  box(c, x-23, 141, 45, 37, 3, '#d8e6d3');
  box(c, x-17, 146, 33, 17, 2, '#285c58');
  label(c, x-1, 155, 'T1', 13, '#edf8ca', 700);
  for (let j = 0; j < 5; j++) line(c, [[x-13+j*6, 171], [x-11+j*6, 171]], '#667c68', 2);
  line(c, [[x+18, 137], [x+18, 117]], ink, 3);
  oval(c, x-21, 182, 1.5, 1.5, '#c0d0b6');
}

function receiver(c: Context, x: number, tech: string, off: boolean) {
  if (tech === 'NB-IoT') {
    shape(c, [[x-22, 198], [x-4, 122], [x+4, 122], [x+22, 198]], '#ccd4bc', muted);
    line(c, [[x-17, 184], [x+12, 163], [x-9, 147], [x+5, 132]], muted, 2.4);
    line(c, [[x+17, 184], [x-12, 163], [x+9, 147]], muted, 2.4);
    line(c, [[x, 129], [x, 111]], ink, 3);
    box(c, x-13, 118, 6, 20, 2, '#e3eadc', muted);
    box(c, x+7, 118, 6, 20, 2, '#e3eadc', muted);
  } else if (tech === 'BLE') {
    box(c, x-23, 139, 46, 58, 6, '#d8e0d1', ink);
    box(c, x-17, 145, 34, 31, 4, '#46655e');
    line(c, [[x-6, 168], [x+5, 155], [x-1, 149], [x-1, 172], [x+5, 166], [x-6, 154]], '#e6f4e3', 1.8);
    oval(c, x, 184, 3, 3, off ? '#8a8980' : '#60a875');
  } else {
    for (const dx of [-24, 21]) {
      line(c, [[x+dx, 171], [x+dx, 132]], ink, 4);
      line(c, [[x+dx, 142], [x+dx, 129]], '#6c837b', 4);
    }
    shape(c, [[x-39, 176], [x-27, 163], [x+24, 163], [x+37, 176]], '#90aba0', ink);
    box(c, x-39, 176, 76, 17, 4, '#45645f', ink);
    for (let i = 0; i < 4; i++) oval(c, x-23+i*8, 184, 1.7, 1.7, i === 3 ? '#c39a66' : '#a9cf9c');
  }
}

function terminal(c: Context, x: number, delivered: boolean | null) {
  box(c, x-37, 131, 74, 56, 5, '#426059', ink);
  box(c, x-31, 138, 62, 39, 2, '#eaf3dc');
  label(c, x, 157, 'HTTP', 14, '#466963', 700);
  c.fillStyle = '#647d72'; c.fillRect(x-4, 187, 8, 9);
  box(c, x-19, 195, 38, 4, 2, '#526b61');
  oval(c, x+29, 182, 1.7, 1.7, delivered === true ? '#c9ef9c' : '#9aada2');
}

function connection(c: Context, start: number, end: number, color: string, lane: number, dashed = false) {
  c.setLineDash(dashed ? [3, 7] : []);
  line(c, [[start, lane], [end-3, lane]], color, dashed ? 2 : 3.5);
  c.setLineDash([]);
  shape(c, [[end-7, lane-5], [end+1, lane], [end-7, lane+5]], color);
}

function packetChip(c: Context, x: number, y: number, value: string, failed: boolean, compact: boolean) {
  const text = value || 'Paket';
  const size = compact ? 25 : 13;
  const height = compact ? 33 : 22;
  c.font = '700 ' + size + 'px "Segoe UI", Arial, sans-serif';
  const w = Math.min(compact ? 195 : 115, Math.max(50, c.measureText(text).width + 19));
  const cx = Math.max(8+w/2, Math.min(792-w/2, x));
  box(c, cx-w/2, y-height/2, w, height, height/2, failed ? '#8d3c2c' : '#165e57');
  label(c, cx, y, text, size, '#ffffff', 700, w-12);
}

export function drawNetworkIllustration(c: Context, options: NetworkDrawingOptions): void {
  const o = options;
  const compact = Boolean(o.compact);
  // Moving the same sensor distinguishes the near and far positions on this schematic.
  const proportion = Number.isFinite(o.distance) ? Math.min(1, Math.max(0, (o.distance - 10) / 110)) : 0;
  const sx = o.field ? 248 - proportion * 150 : 127;
  const rx = 418, tx = 677, lane = 84;
  c.save(); c.lineJoin = 'round'; c.lineCap = 'round';
  background(c, o.field);
  for (const [x, r] of [[sx, 45], [rx, 50], [tx, 55]]) oval(c, x, 200, r, 5, '#68806c44');
  const focusX = o.selected === 'sensor' ? sx : o.selected === 'receiver' ? rx : tx;
  oval(c, focusX, 164, 52, 48, '#fffae39c');
  c.beginPath(); c.ellipse(focusX, 164, 52, 48, 0, 0, Math.PI*2);
  c.strokeStyle = '#537f70'; c.lineWidth = 1.5; c.setLineDash([3,5]); c.stroke(); c.setLineDash([]);
  sensor(c, sx, o.field); receiver(c, rx, o.tech, o.tech === 'BLE' && !o.gateway); terminal(c, tx, o.delivered);

  const firstOK = o.delivered === true || (o.delivered === false && o.block === 'network');
  const failureX = o.block === 'radio' ? sx+(rx-sx)*0.63 : o.block === 'gateway' ? rx :
    o.block === 'network' ? rx+(tx-rx)*0.53 : (rx+tx)/2;
  for (const x of [sx, rx, tx]) {
    c.setLineDash([2,4]); line(c, [[x, lane+5], [x, 108]], '#678579', 1.5); c.setLineDash([]);
    oval(c, x, lane, 4.5, 4.5, '#f4f4e4');
  }
  // An unknown program-defined failure does not locate the break on a particular link.
  const knownFailure = o.delivered === false && o.block !== 'unknown' && o.block !== null;
  const neutral = '#84998c';
  connection(c, sx, rx, firstOK ? teal : neutral, lane, !firstOK);
  connection(c, rx, tx, o.delivered === true ? teal : neutral, lane, o.delivered !== true);
  if (knownFailure) {
    const from = failureX <= rx ? sx : rx;
    connection(c, from, failureX, orange, lane);
    oval(c, failureX, lane, 10, 10, orange);
    line(c, [[failureX-3, lane-3], [failureX+3, lane+3]], '#fff', 2);
    line(c, [[failureX+3, lane-3], [failureX-3, lane+3]], '#fff', 2);
  }
  if (o.delivered !== null) {
    const endpoint = o.delivered ? tx : knownFailure ? failureX : sx;
    const progress = Math.max(0, Math.min(1, o.progress));
    packetChip(c, sx+(endpoint-sx)*progress, lane-21, o.packet, o.delivered === false, compact);
  }
  c.fillStyle = '#f6f7ed'; c.fillRect(0, 222, 800, 38);
  line(c, [[0, 222], [800, 222]], '#c2cabb', 1);
  const labelSize = compact ? 25 : 15;
  const firstReceiver = o.tech === 'BLE' ? 'BLE pristupnik' : o.tech === 'NB-IoT' ? 'Bazna postaja' :
    compact ? 'Wi-Fi točka' : 'Wi-Fi pristupna točka';
  label(c, sx, 241, compact ? 'Čvor T1' : 'Senzorski čvor', labelSize, ink);
  label(c, rx, 241, firstReceiver, labelSize, ink, 600, compact ? 185 : 165);
  label(c, tx, 241, 'Usluga HTTP', labelSize, ink);
  if (Number.isFinite(o.distance)) {
    const left = sx+7, right = rx-8, y = compact ? 23 : 31;
    const size = compact ? 26 : 14;
    line(c, [[left, y-4], [left, y+4], [left, y], [right, y], [right, y-4], [right, y+4]], '#778d7b', 1);
    const value = o.distance.toLocaleString('hr-HR') + ' m';
    c.font = '600 ' + size + 'px "Segoe UI", Arial, sans-serif';
    const width = Math.min(c.measureText(value).width+14, right-left-12);
    box(c, (left+right-width)/2, y-size/2-2, width, size+4, 5, '#e5eee5');
    label(c, (left+right)/2, y, value, size, ink, 600, width-6);
  }
  c.restore();
}
