import { defaults, scenarios, type Inputs, type Output } from '../../src/grade4/scenarios';
import type { Experiment, Experiments } from '../../src/grade4/experiments';
import { runSteps, StudentError } from './grade4-realm.mjs';

export interface Observation {
  pass: boolean;
  explanation: string;
  ran?: boolean;
  varied?: boolean;
}
export function observation(pass: boolean, explanation: string): Observation {
  return { pass, explanation };
}
export function compare(actual: unknown, expected: unknown): Observation {
  const format = (v: unknown) => (JSON.stringify(v) ?? 'nedostaje').slice(0, 200);
  return observation(
    JSON.stringify(actual) === JSON.stringify(expected),
    'Očekivano ' + format(expected) + ' · opaženo ' + format(actual),
  );
}
export function checkSteps(id: string, source: string, n: number): Observation[] {
  const start = 100 + n * 7;
  const run = (series: Partial<Inputs>[]): Output[] =>
    runSteps(
      source,
      series.map((p, i) => ({ ...defaults(scenarios[id]), vrijeme: start + i * 100, ...p })),
    );
  if (id === 'Z1') {
    const r = run([
      { x: 80 + n, y: 100 },
      { x: 120 + n, y: 100 },
      { x: 20, y: 12 },
      { x: 265, y: 100 },
      { x: 285, y: 100 },
    ]);
    return [
      compare([r[0].relej, r[1].relej], [true, false]),
      compare([r[2].zona, r[2].relej], [false, false]),
      compare([r[3].zona, r[3].relej, r[4].zona, r[4].relej], [true, true, false, true]),
    ];
  }
  if (id === 'Z2') {
    const max = 35 + n;
    const r = run([20, 22, max, 15, 62 + n, 130, -70, 24].map((temperatura) => ({ temperatura })));
    return [
      compare(r[3].maksimum, max),
      compare(r[3].vrijemeMaksimuma, start + 200),
      compare([r[4].valjano, r[7].maksimum, r[7].nevaljani], [false, max, 3]),
    ];
  }
  if (id === 'Z3') {
    const r = run(
      [' UKLJUČI SVJETLO. ', 'otvori vrata ' + n, 'Isključi svjetlo!', 'upali svjetlo'].map((govor) => ({
        govor,
      })),
    );
    return [
      compare([r[0].relej, r[2].relej], [true, false]),
      compare([r[1].relej, r[1].namjera, Boolean(r[1].odgovor)], [true, 'nepoznata', true]),
      compare(r[3].relej, true),
    ];
  }
  if (id === 'Z4') {
    const r = run([
      { veza: 'Wi-Fi', metri: 30 + n },
      { veza: 'NB-IoT', metri: 1100 + n },
      { veza: 'BLE', metri: 5, pristupnik: false },
      { veza: 'Wi-Fi', mreza: false },
      { veza: 'BLE', metri: 5, pristupnik: true },
      { veza: 'Wi-Fi', metri: 81 + n },
    ]);
    return [
      compare([r[0].isporuka, r[1].isporuka], [true, true]),
      compare([r[2].isporuka, r[3].isporuka, r[4].isporuka], [false, false, true]),
      compare([r[4].energija_mJ, r[1].energija_mJ, r[0].energija_mJ, r[5].isporuka], [2, 9, 18, false]),
    ];
  }
  if (id === 'Z5') {
    const temp = 20 + n / 2,
      humid = 40 + n;
    const r = run([
      { uredaj: 'P2', temperatura: temp, vlaga: humid },
      { vlaga: 110 + n },
      { mreza: false },
      { uredaj: 'P1', temperatura: temp + 1, vlaga: 55 },
    ]);
    const identity = (o: any) => [o?.id, o?.t_C, o?.RH_posto];
    const wanted = ['P2-' + start, temp, humid];
    return [
      compare(
        [r[0].HTTP, ...['cvor', 'posluzitelj', 'preglednik'].map((k) => identity(r[0][k]))],
        [201, wanted, wanted, wanted],
      ),
      compare([r[1].HTTP, identity(r[1].posluzitelj)], [400, wanted]),
      compare(
        [r[2].HTTP, r[2].preglednik?.id, r[3].HTTP, r[3].preglednik?.id],
        [0, wanted[0], 201, 'P1-' + (start + 300)],
      ),
    ];
  }
  if (id === 'Z6') {
    const mokro = 600 + n * 10,
      suho = mokro + 1600;
    const r = run(
      [mokro, suho, mokro + 800, suho + 200, suho].map((adc, i) => ({ adc, mokro, suho, mreza: i !== 3 })),
    );
    return [
      compare([r[0].vlagaTla_posto, r[1].vlagaTla_posto], [100, 0]),
      compare([r[2].vlagaTla_posto, r[3].vlagaTla_posto], [50, 0]),
      compare(
        [r[3].lokalniAlarm, r[3].isporuka, r[3].zadnjePrimljeno_ms, r[4].zadnjePrimljeno_ms],
        [true, false, start + 200, start + 400],
      ),
    ];
  }
  if (id === 'U1') {
    const mid = 1000 + 79 * n;
    const r = run([0, 4095, mid, -20 - n, 4200 + n].map((adc) => ({ adc })));
    return [
      compare([r[0].PWM, r[1].PWM], [0, 255]),
      compare(
        [r[2].PWM, Math.abs(r[2].napon_V - (3.3 * mid) / 4095) < 0.002],
        [Math.round((255 * mid) / 4095), true],
      ),
      compare([r[3].PWM, r[4].PWM, r[3].napon_V, r[4].napon_V], [0, 255, 0, 3.3]),
    ];
  }
  if (id === 'U2') {
    const delta = 170 + n * 5,
      times = [0, 50, 54, 61, 73, 125, 50 + delta];
    const r = run(
      times.map((t, i) => ({
        vrijeme: start + t,
        tipka: [false, true, false, true, true, false, true][i],
        filtar: 30,
      })),
    );
    return [
      compare([r[0].broj, r[1].broj, r[6].broj], [0, 1, 2]),
      compare([r[3].broj, r[4].broj], [1, 1]),
      compare([r[1].razmak_ms, r[6].razmak_ms], [null, delta]),
    ];
  }
  if (id === 'U3') {
    const trajanje = 70 + n,
      vrijedi = start + 300;
    const r = run(
      [
        { vrijeme: start, oznaka: '?' },
        { vrijeme: start + 5, oznaka: 'A' },
        { vrijeme: start + 4 + trajanje, oznaka: 'bez očitanja' },
        { vrijeme: start + 5 + trajanje, oznaka: 'bez očitanja' },
        { vrijeme: vrijedi + 1, oznaka: 'A' },
      ].map((v) => ({ ...v, vrijedi, trajanje })),
    );
    return [
      compare([r[1].odluka, r[1].servo_stupnjevi], ['dopušteno', 90]),
      compare(
        [r[0].odluka, r[0].otvoreno, r[4].odluka, r[4].otvoreno],
        ['odbijeno', false, 'isteklo', false],
      ),
      compare([r[2].otvoreno, r[3].otvoreno, r[3].servo_stupnjevi], [true, false, 0]),
    ];
  }
  if (['U4', 'U5', 'U6'].includes(id)) {
    const r = run([
      { uloga: 'anoniman', radnja: 'uključi' },
      { uloga: 'čitatelj', radnja: 'očitaj' },
      { uloga: 'čitatelj', radnja: 'uključi' },
      { uloga: 'upravitelj', radnja: 'uključi' },
      { uloga: 'upravitelj', radnja: 'isključi', povjerenje: false },
      { uloga: 'upravitelj', radnja: 'isključi' },
    ]);
    const anon = compare([r[0].odluka, r[0].relej], ['odbijeno', false]);
    const read = compare([r[1].odluka, r[2].odluka, r[2].relej], ['dopušteno', 'odbijeno', false]);
    const admin = compare([r[3].odluka, r[3].relej, r[5].relej], ['dopušteno', true, false]);
    const trust = compare([r[4].odluka, r[4].relej], ['odbijeno', true]);
    if (id === 'U4') return [anon, read, compare([admin.pass, trust.pass], [true, true])];
    if (id === 'U5') return [read, admin, trust];
    return [admin, compare([anon.pass, read.pass], [true, true]), trust];
  }
  const threshold = 175 + n,
    light = (lux: number, more: Inputs = {}) => ({ lux, prag: threshold, ...more });
  const runLight = (h: number) =>
    run(
      [
        light(threshold + 30),
        light(threshold - 30),
        light(threshold + 2),
        light(threshold - 2),
        light(threshold + 1),
        light(threshold + 30),
        light(threshold - 40, { prisutan: false }),
        light(threshold + 80, { nacin: 'UKLJ' }),
        light(threshold - 40, { nacin: 'ISKLJ' }),
      ].map((v) => ({ ...v, histereza: h })),
    );
  const basic = runLight(0),
    calc = (rs: Output[]) => rs.filter((v, i) => v.relej !== (i ? rs[i - 1].relej : false)).length;
  if (id === 'U7')
    return [
      compare([basic[0].relej, basic[1].relej], [false, true]),
      compare(basic[6].relej, false),
      compare([basic[7].relej, basic[8].relej], [true, false]),
    ];
  if (id === 'U8') {
    const r = run([
      light(threshold, { prag: threshold - 10 }),
      light(threshold, { prag: threshold + 10 }),
      light(threshold - 20, { prisutan: false }),
      light(threshold + 40, { nacin: 'UKLJ' }),
      light(threshold + 40),
    ]);
    return [
      compare([r[0].relej, r[1].relej], [false, true]),
      compare([r[1].relej, r[2].relej], [true, false]),
      compare([r[3].relej, r[4].relej], [true, false]),
    ];
  }
  const optimized = runLight(12);
  return [
    compare([optimized[0].relej, optimized[1].relej, optimized[5].relej], [false, true, false]),
    compare(
      [optimized[2].relej, optimized[3].relej, optimized[4].relej, calc(optimized) < calc(basic)],
      [true, true, true, true],
    ),
    compare([optimized[6].relej, optimized[7].relej, optimized[8].relej], [false, true, false]),
  ];
}
const signals: Record<string, string[]> = {
  Z1: ['zona', 'relej'],
  Z2: ['maksimum', 'valjano', 'nevaljani'],
  Z3: ['namjera', 'relej'],
  Z4: ['isporuka', 'energija_mJ'],
  Z5: ['HTTP', 'preglednik'],
  Z6: ['vlagaTla_posto', 'lokalniAlarm', 'isporuka'],
  U1: ['PWM', 'napon_V'],
  U2: ['broj', 'razmak_ms'],
  U3: ['odluka', 'otvoreno'],
  U4: ['odluka', 'relej'],
  U5: ['odluka', 'relej'],
  U6: ['odluka', 'relej'],
  U7: ['relej'],
  U8: ['relej'],
  U9: ['relej'],
};
export function checkScenarioPair(unit: string, source: string, pair: Experiments, annualUnit?:string): Observation {
  const { A: a, B: b } = pair;
  const replay = (e: Experiment | undefined): Output[] | undefined => {
    if (
      e?.kind !== 'koraci' ||
      !e.inputs.every(
        (input) =>
          Number.isFinite(input.vrijeme) &&
          scenarios[unit].controls.every((c) => typeof input[c.key] === typeof c.initial),
      )
    )
      return;
    try {
      return runSteps(e.source, e.inputs);
    } catch (err) {
      if (!(err instanceof StudentError)) throw err;
    }
  };
  const left = replay(a),
    right = replay(b),
    ran = Boolean(left || right);
  if (!left || !right || a?.kind !== 'koraci' || b?.kind !== 'koraci' || b.source !== source)
    return {
      ...observation(false, 'Zabilježi pokuse A i B i nakon zadnje izmjene ponovno zabilježi B.'),
      ran,
      varied: false,
    };
  const sameRecipe =
    a.source === b.source &&
    a.inputs.length === b.inputs.length &&
    a.inputs.every((v, i) =>
      [...scenarios[unit].controls.map((c) => c.key), 'vrijeme'].every((k) => v[k] === b.inputs[i][k]),
    );
  const result = (() => {
    const sameInputs = (ignored: string[]) =>
      a.inputs.length === b.inputs.length &&
      a.inputs.every((v, i) =>
        [...scenarios[unit].controls.map((c) => c.key), 'vrijeme']
          .filter((k) => !ignored.includes(k))
          .every((k) => v[k] === b.inputs[i][k]),
      );
    if(annualUnit==='U1.2' && b.inputs.length===a.inputs.length+1 && a.source===b.source){
      const index=a.inputs.findIndex(u=>u.adc===4095);
      const last=b.inputs.at(-1)!;
      const prefix=a.inputs.every((u,i)=>u.adc===b.inputs[i].adc && u.vrijeme===b.inputs[i].vrijeme);
      if(index>=0 && Number(last.adc)>4095 && prefix && left[index].PWM===255 && right.at(-1)?.PWM===255 &&
         right.at(-1)?.napon_V===left[index].napon_V && left[index].napon_V===3.3)
        return observation(true,'Izvanrasponski kod daje istih 3,3 V i PWM 255 kao gornja granica.');
    }
    if(annualUnit==='U3.2' && a.source===b.source && sameInputs(['trajanje'])){
      const lock=(out:Output[])=>out.findIndex((v,i)=>i>0 && out[i-1].otvoreno===true && v.otvoreno===false);
      const x=lock(left),y=lock(right);
      if(x>=0 && y>=0 && a.inputs[x].vrijeme!==b.inputs[y].vrijeme)
        return observation(true,'Zaključavanje u A i B opaženo je pri '+a.inputs[x].vrijeme+' i '+b.inputs[y].vrijeme+' ms.');
    }
    if (unit === 'U9') {
      const switches = (r: Output[]) => r.filter((v, i) => v.relej !== (i ? r[i - 1].relej : false)).length;
      const lo = switches(left),
        hi = switches(right);
      return observation(
        sameInputs(['histereza']) &&
          left.every((v) => typeof v.relej === 'boolean') &&
          right.every((v) => typeof v.relej === 'boolean') &&
          hi < lo &&
          right.some((v) => v.relej) &&
          right.some((v) => !v.relej) &&
          left[0].relej === right[0].relej &&
          left.at(-1)?.relej === right.at(-1)?.relej,
        'Broj preklapanja A → B: ' + lo + ' → ' + hi + '.',
      );
    }
    if (unit === 'U6') {
      const invalid = (i: Inputs) => !i.povjerenje || i.uloga !== 'upravitelj';
      const fixed = b.inputs.some(
        (u, i) =>
          invalid(u) &&
          u.radnja !== 'očitaj' &&
          left[i]?.odluka === 'dopušteno' &&
          right[i].odluka === 'odbijeno',
      );
      const valid = b.inputs.some(
        (u, i) =>
          u.povjerenje &&
          u.uloga === 'upravitelj' &&
          u.radnja === 'uključi' &&
          right[i].relej === true &&
          right[i].odluka === 'dopušteno',
      );
      return compare([sameInputs([]), fixed, valid], [true, true, true]);
    }
    const fields = signals[unit],
      project = (r: Output[]) => r.map((v) => fields.map((k) => v[k]));
    const meaningful = (r: Output[]) => r.every((v) => fields.every((k) => v[k] !== undefined));
    const l = project(left),
      r = project(right);
    // Appending an identical output alone is not a changed observation.
    const distinct = (rows: unknown[][]) =>
      rows.map((v) => JSON.stringify(v)).filter((v, i, all) => !i || all[i - 1] !== v);
    return observation(
      meaningful(left) && meaningful(right) && JSON.stringify(distinct(l)) !== JSON.stringify(distinct(r)),
      'Ponovljeni izlazi ' +
        fields.join(', ') +
        ' · A ' +
        JSON.stringify(l).slice(0, 105) +
        ' · B ' +
        JSON.stringify(r).slice(0, 105),
    );
  })();
  // The soil worksheet also lets learners vary the alarm threshold while replaying the same readings.
  const changedThreshold = unit === 'Z6' && sameRecipe && result.pass && a.inputs.some((u,i) =>
    typeof u.prag === 'number' && typeof b.inputs[i].prag === 'number' && u.prag !== b.inputs[i].prag);
  return { ...result, ran, varied: !sameRecipe || changedThreshold };
}

// Replay the learner's inputs and code. Recorded graph points are presentation data.
export function checkTemperatureSamples(source: string, pair: Experiments, seed: number): Observation[] {
  const validInputs = (e?: Experiment) => e?.kind === 'koraci' && e.inputs.every((u, i) =>
    Number.isFinite(u.vrijeme) && (!i || Number(u.vrijeme) > Number(e.inputs[i - 1].vrijeme)) &&
    (u.temperatura === null || Number.isFinite(u.temperatura)));
  const a = pair.A?.kind === 'koraci' && validInputs(pair.A) ? pair.A : undefined;
  const b = pair.B?.kind === 'koraci' && validInputs(pair.B) ? pair.B : undefined;
  const left = a ? runSteps(a.source, a.inputs) : [];
  const values = a?.inputs.map(u => u.temperatura) ?? [];
  const recorded = values.includes(null) && values.includes(0)
    && values.some(t => typeof t === 'number' && (t < -40 || t > 85))
    && values.some(t => typeof t === 'number' && ((t >= 80 && t <= 85) || (t >= -40 && t <= -35)));
  function correct(t: Inputs[string], output: Output) {
    const accepted = typeof t === 'number' && t >= -40 && t <= 85;
    const reason = t === null ? 'nema očitanja' : accepted ? 'u rasponu' : 'izvan raspona';
    return output.temperatura === t && output.valjano === accepted && output.razlog === reason;
  }
  const trial = [null, 0, -40, 85, 61 + seed, -40 - seed, 85 + seed];
  const checked = recorded ? runSteps(source, trial.map((temperatura,i) => ({temperatura, vrijeme: 1000 * (i+1)}))) : [];
  const matched = Boolean(recorded && a && b && b.source === source && a.inputs.length === b.inputs.length &&
    a.inputs.every((u,i) => u.vrijeme === b.inputs[i].vrijeme && (u.temperatura ?? 0) === b.inputs[i].temperatura));
  const right = matched && b ? runSteps(b.source, b.inputs) : [];
  const compared = matched && left.every((o: Output,i: number) => correct(values[i],o) && correct(values[i] ?? 0,right[i]));
  return [
    observation(recorded, recorded ? 'Pokus A sadrži sva četiri slučaja.' : 'U A uključi prazno očitanje, nulu, vrijednost izvan raspona i valjanu vrijednost do 5 °C od jedne od granica.'),
    observation(recorded && trial.every((t,i) => correct(t,checked[i])), 'Provjeravaju se odluka, temperatura i razlog pri izostanku, nuli te na granicama raspona i oko njih.'),
    observation(matched, matched ? 'Vremena i preostali ulazi podudaraju se.' : 'U B zamijeni izostala očitanja nulom i zabilježi pokus uz završni program.'),
    observation(compared, compared ? 'U A je prekid, u B valjana nula. Ostale odluke su potvrđene.' : 'Usporedi odgovarajuće retke obaju tragova i razloge odluka.'),
  ];
}
