import { fresh, type Draft, type RequestData } from '../grade4/drafts';
import { modelSource } from '../grade4/web-source';
import type { WebResult } from '../grade4/web-check';
type Run = (d: Draft, mode: 'request', req: RequestData) => Promise<WebResult>;

// Later parts start after the previous part's change, including the pending migration in I4.2.
const locationModel = modelSource
  .replace('naziv!: string;', 'naziv!: string;\n  lokacija!: string;')
  .replace(
    'naziv: { type: String }',
    'naziv: { type: String }, lokacija: { type: String, default: "škola" }',
  );
const humidityPost = `  if (zahtjev.putanja === "/vlaga" && zahtjev.metoda === "POST") {
    let p;
    try { p = JSON.parse(zahtjev.tekst); } catch { return {status:400}; }
    if (!p || typeof p.vrijednost !== "number" || !Number.isFinite(p.vrijednost) || p.vrijednost < 0 ||
        p.vrijednost > 100 || p.jedinica !== "%" || !Number.isSafeInteger(p.vrijeme) || p.vrijeme < 0 || typeof p.uredaj !== "string") return {status:400};
    const uredaj = await baza.getRepository("Uredaj").findOneBy({id:p.uredaj});
    if (!uredaj) return {status:400};
    const rep = baza.getRepository("Mjerenje");
    const row = await rep.save(rep.create({uredaj, vrijednost:p.vrijednost, jedinica:"%", vrijeme:p.vrijeme}));
    return {status:201, tijelo:izlaz(row)};
  }\n`;
const humidityGet = `  if (zahtjev.putanja === "/vlaga" && zahtjev.metoda === "GET") {
    const rows = await baza.getRepository("Mjerenje").find({where:{jedinica:"%"},relations:{uredaj:true},order:{id:"ASC"}});
    return {status:200,tijelo:rows.map(izlaz)};
  }\n`;
export async function independentProject(id: string, run: Run) {
  const next = fresh('iot2', id);
  const [topic, part] = id.slice(1).split('.').map(Number);
  if (topic > 4) next.model = locationModel;
  if (topic > 9 || (topic === 9 && part > 1)) {
    const routes = humidityPost + (topic > 9 || part > 2 ? humidityGet : '');
    next.api = next.api.replace('  const adresa =', routes + '  const adresa =');
  }
  for (const [uredaj, vrijednost, vrijeme] of [
    ['P1', 22, 1000],
    ['P2', 27, 2000],
  ]) {
    const result = await run(next, 'request', {
      metoda: 'POST',
      putanja: '/mjerenja',
      tekst: JSON.stringify({ uredaj, vrijednost, vrijeme, jedinica: '°C' }),
    });
    if (result.response?.status !== 201) throw Error('Početna mjerenja nisu spremljena.');
    next.bytes = result.bytes;
  }
  if (id === 'I4.2') next.model = locationModel;
  return next;
}
