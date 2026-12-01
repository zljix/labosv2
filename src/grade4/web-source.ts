// The same editable TypeScript runs in the pupil's station and in verification.
export const modelSource = `class Uredaj {
  id!: string;
  naziv!: string;
}
class Mjerenje {
  id!: number;
  uredaj!: Uredaj;
  vrijednost!: number;
  jedinica!: string;
  vrijeme!: number;
}

const uredaj = new EntitySchema({
  name: "Uredaj", target: Uredaj, tableName: "uredaji",
  columns: { id: { type: String, primary: true }, naziv: { type: String } }
});
const mjerenje = new EntitySchema({
  name: "Mjerenje", target: Mjerenje, tableName: "mjerenja",
  columns: {
    id: { type: Number, primary: true, generated: true },
    vrijednost: { type: "real" }, jedinica: { type: String },
    vrijeme: { type: Number }, biljeska: { type: String, default: "servis" }
  },
  relations: {
    uredaj: { type: "many-to-one", target: "Uredaj", nullable: false,
      joinColumn: { name: "uredaj_id" }, onDelete: "RESTRICT" }
  }
});
return [uredaj, mjerenje];`;

export const apiSource = `// Zahtjev ima metodu, putanju i JSON tekst. Baza je TypeORM DataSource.
class UlazniDTO {
  constructor(public uredaj: string, public vrijednost: number,
              public jedinica: string, public vrijeme: number) {}
}
class IzlazniDTO {
  constructor(public id: number, public uredaj: string, public vrijednost: number,
              public jedinica: string, public vrijeme: number) {}
}
const izlaz = (m) => new IzlazniDTO(m.id, m.uredaj.id, m.vrijednost, m.jedinica, m.vrijeme);
async function obradi(zahtjev, baza) {
  const adresa = new URL(zahtjev.putanja, "https://plastenik.test");
  const dijelovi = adresa.pathname.split("/").filter(Boolean);
  if (dijelovi[0] !== "mjerenja" || dijelovi.length > 2) return { status: 404 };
  const id = dijelovi.length === 2 ? Number(dijelovi[1]) : null;
  if (id !== null && (!Number.isInteger(id) || id < 1)) return { status: 404 };
  const mjerenja = baza.getRepository("Mjerenje");
  const uredaji = baza.getRepository("Uredaj");
  const jedan = () => mjerenja.findOne({ where: { id }, relations: { uredaj: true } });
  if (zahtjev.metoda === "GET") {
    if (id !== null) {
      const zapis = await jedan();
      return zapis ? { status: 200, tijelo: izlaz(zapis) } : { status: 404 };
    }
    const upit = mjerenja.createQueryBuilder("m").innerJoinAndSelect("m.uredaj", "u");
    if (adresa.searchParams.has("uredaj"))
      upit.andWhere("u.id = :u", { u: adresa.searchParams.get("uredaj") });
    if (adresa.searchParams.has("od"))
      upit.andWhere("m.vrijeme >= :od", { od: Number(adresa.searchParams.get("od")) });
    if (adresa.searchParams.has("do"))
      upit.andWhere("m.vrijeme <= :do", { do: Number(adresa.searchParams.get("do")) });
    return { status: 200, tijelo: (await upit.orderBy("m.id").getMany()).map(izlaz) };
  }
  if (zahtjev.metoda === "DELETE" && id !== null) {
    const rezultat = await mjerenja.delete(id);
    return { status: rezultat.affected ? 204 : 404 };
  }
  if (!(zahtjev.metoda === "POST" && id === null || zahtjev.metoda === "PUT" && id !== null))
    return { status: 405 };
  let ulaz;
  try {
    const p = JSON.parse(zahtjev.tekst);
    ulaz = new UlazniDTO(p.uredaj, p.vrijednost, p.jedinica, p.vrijeme);
  } catch { return { status: 400, tijelo: { greska: "JSON" } }; }
  if (typeof ulaz.vrijednost !== "number" || !Number.isFinite(ulaz.vrijednost) ||
      ulaz.jedinica !== "°C" || ulaz.vrijednost < -40 || ulaz.vrijednost > 85 ||
      !Number.isSafeInteger(ulaz.vrijeme) || ulaz.vrijeme < 0 || typeof ulaz.uredaj !== "string")
    return { status: 400, tijelo: { greska: "Vrijednost, jedinica, vrijeme ili uređaj." } };
  const uredaj = await uredaji.findOneBy({ id: ulaz.uredaj });
  if (!uredaj) return { status: 400, tijelo: { greska: "Nepoznat uređaj." } };
  if (id !== null && !(await jedan())) return { status: 404 };
  const zapis = await mjerenja.save(mjerenja.create({
    ...(id === null ? {} : { id }), uredaj, vrijednost: ulaz.vrijednost,
    jedinica: ulaz.jedinica, vrijeme: ulaz.vrijeme
  }));
  return { status: id === null ? 201 : 200, tijelo: izlaz(zapis) };
}
return obradi;`;

export const ormSource = `// Slobodan pokus nad vlastitom bazom. Svako pokretanje predstavlja novi uzorak.
const uredaji = baza.getRepository("Uredaj");
const mjerenja = baza.getRepository("Mjerenje");
const uredaj = await uredaji.findOneByOrFail({ id: "P1" });
const zapis = mjerenja.create({
  uredaj, vrijednost: 23.5, jedinica: "°C", vrijeme: 1000
});
await mjerenja.save(zapis);
return await mjerenja.find({ relations: { uredaj: true }, order: { id: "ASC" } });`;

export function initialApi(id: string) {
  // Retain a working guided example. The independent change is specified per unit.
  if (id === 'I7')
    return apiSource.replace('rezultat.affected ? 204 : 404', '200 /* odredi status za oba rezultata */');
  if (id === 'I8' || id === 'I13')
    return apiSource.replace('ulaz.vrijednost > 85', 'ulaz.vrijednost > 150 /* provjeri radni raspon */');
  if (id === 'I11') return apiSource.replace('tijelo: izlaz(zapis) } :', 'tijelo: zapis } :');
  return apiSource;
}

export const locationModel = modelSource
  .replace('naziv!: string;', 'naziv!: string;\n  lokacija!: string;')
  .replace(
    'naziv: { type: String }',
    'naziv: { type: String }, lokacija: { type: String, default: "škola" }',
  );
