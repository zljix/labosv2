import { useState, type ReactNode } from 'react';
import type { Frame, Inputs } from '../scenarios';
import {
  History,
  InstrumentView,
  Readings,
  Scene,
  type Instrument,
  type Reading,
  type SceneTarget,
} from './Scene';

const hr = new Intl.NumberFormat('hr-HR', { maximumFractionDigits: 3 });
const number = (v: unknown, unit = '') =>
  typeof v === 'number' && Number.isFinite(v) ? hr.format(v) + (unit ? ' ' + unit : '') : '—';
const value = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '—');
const state = (v: unknown, yes: string, no: string) => (v === true ? yes : v === false ? no : 'Nema izlaza');
interface View {
  kind: Instrument;
  title: string;
  readings: Reading[];
  on?: boolean;
  level?: number;
}
export function frameView(topic: string, { input: u, output: o }: Frame): View {
  const lamp = (readings: Reading[]): View => ({
    kind: 'lamp',
    title: state(o.relej, 'Svjetiljka svijetli', 'Svjetiljka je ugašena'),
    on: o.relej,
    readings,
  });
  switch (topic) {
    case 'Z1':
      return lamp([
        ['Dodir (x, y)', `${value(u.x)}, ${value(u.y)} px`],
        ['Odluka programa', state(o.zona, 'Unutar tipke', 'Izvan tipke')],
      ]);
    case 'Z2':
      return {
        kind: 'level',
        title: state(o.valjano, 'Uzorak ulazi u graf', 'Prekid na grafu'),
        on: o.valjano,
        readings: [
          ['Senzor', u.temperatura === null ? 'Izostalo očitanje' : number(u.temperatura, '°C')],
          typeof o.razlog === 'string'
            ? ['Odluka programa', o.razlog]
            : ['Dosadašnji maksimum', number(o.maksimum, '°C')],
        ],
      };
    case 'Z3':
      return lamp([
        ['Učenik kaže', value(u.govor)],
        ['Namjera', value(o.namjera)],
        ['Povratna poruka', value(o.odgovor)],
      ]);
    case 'Z4':
      return {
        kind: 'signal',
        title: state(o.isporuka, 'Paket je stigao u školu', 'Paket nije stigao u školu'),
        on: o.isporuka,
        readings: [
          ['Veza i udaljenost', `${value(u.veza)} · ${number(u.metri, 'm')}`],
          ['Put paketa', value(o.put)],
          ['Ishod prijenosa', value(o.razlog)],
        ],
      };
    case 'Z6':
      return {
        kind: 'level',
        title: state(o.lokalniAlarm, 'Lokalni alarm je uključen', 'Lokalni alarm je isključen'),
        on: o.lokalniAlarm,
        level: o.vlagaTla_posto,
        readings: [
          ['Očitanje sonde', number(u.adc, 'ADC')],
          ['Vlaga uz korijen', number(o.vlagaTla_posto, '%')],
          [
            'Zadnje u pregledniku',
            o.preglednik
              ? `${number(o.preglednik.vlaga, '%')} · ${value(o.preglednik.id)}`
              : 'Nema primljenog uzorka',
          ],
        ],
      };
    case 'U1':
      return {
        kind: 'lamp',
        title:
          typeof o.PWM === 'number'
            ? `Upravljanje diodom · PWM ${number(o.PWM)} / 255`
            : 'Program nije vratio PWM',
        on: typeof o.PWM === 'number' ? o.PWM > 0 : undefined,
        level: typeof o.PWM === 'number' ? (o.PWM * 100) / 255 : undefined,
        readings: [
          ['Regulator · ADC', number(u.adc)],
          ['Preračunani napon', number(o.napon_V, 'V')],
        ],
      };
    case 'U2':
      return {
        kind: 'counter',
        title: 'Brojač pritisaka · ' + number(o.broj),
        on: o.prihvat,
        readings: [
          ['Tipkalo', state(u.tipka, 'Pritisnuto', 'Otpušteno')],
          ['Uzlazni brid', state(o.brid, 'Opažen', 'Nema brida')],
          ['Brojač prima događaj', state(o.prihvat, 'Da', 'Ne')],
        ],
      };
    case 'U3':
      return {
        kind: 'door',
        title: state(o.otvoreno, 'Zasun je otključan', 'Zasun je zaključan'),
        on: o.otvoreno,
        readings: [
          ['Čitač kartice', value(u.oznaka)],
          ['Odluka programa', value(o.odluka)],
          ['Položaj serva', number(o.servo_stupnjevi, '°')],
        ],
      };
    case 'U4':
    case 'U5':
    case 'U6':
      return lamp([
        ['Korisnik i radnja', `${value(u.uloga)} · ${value(u.radnja)}`],
        ['Povjerenje u vezu', state(u.povjerenje, 'Potvrđeno', 'Nepotvrđeno')],
        ['Odluka usluge', value(o.odluka)],
      ]);
    default:
      return lamp([
        ['Okolina', `${value(u.prostor)} · ${number(u.lux, 'lx')}`],
        ['Prisutnost', state(u.prisutan, 'Netko je u prostoru', 'Prostor je prazan')],
        ['Upravljanje', `${value(u.nacin)} · prag ${number(u.prag, 'lx')}`],
      ]);
  }
}
export function framePicture(topic: string, f: Frame) {
  const { input, output } = f;
  if (topic === 'U3' && typeof output.otvoreno === 'boolean') return output.otvoreno ? 'alt' : 'base';
  if (topic === 'U2' && typeof input.tipka === 'boolean') return input.tipka ? 'alt' : 'base';
  if (topic === 'U1' && typeof output.PWM === 'number') return output.PWM > 0 ? 'base' : 'alt';
  if (topic === 'Z6' && typeof output.vlagaTla_posto === 'number')
    return output.vlagaTla_posto <= 25 ? 'alt' : 'base';
  if (!['Z1', 'Z3', 'U4', 'U5', 'U6', 'U7', 'U8', 'U9'].includes(topic) || typeof output.relej !== 'boolean')
    return undefined;
  if (['U7', 'U8', 'U9'].includes(topic) && input.prisutan === false)
    return output.relej ? 'prazna-upaljena' : 'prazna-ugasena';
  return output.relej ? 'base' : 'alt';
}
export function FrameHistory({ topic, rows }: { topic: string; rows: Frame[] }) {
  return (
    <History rows={rows}>
      {(f) => {
        const view = frameView(topic, f);
        return (
          <div data-picture={framePicture(topic, f)}>
            <InstrumentView
              kind={view.kind}
              text={view.title}
              detail={'Vrijeme u pokusu · ' + number(f.input.vrijeme, 'ms')}
              on={view.on}
              level={view.level}
            />
            <Readings items={view.readings} />
          </div>
        );
      }}
    </History>
  );
}

type Stimulus = [label: string, input: Inputs];
function stimuli(id: string, previous?: Frame): Stimulus[] {
  const time = Number(previous?.input.vrijeme ?? 0);
  const topic = id.split('.')[0];
  switch (topic) {
    case 'Z1':
      return id === 'Z1.2'
        ? [
            ['Dodir na x = 265', { x: 265, y: 100 }],
            ['Dodir na x = 285', { x: 285, y: 100 }],
          ]
        : [
            ['Dodirni sredinu', { x: 160, y: 115 }],
            ['Dodirni rub', { x: 250, y: 115 }],
            ['Dodirni pokraj tipke', { x: 251, y: 115 }],
          ];
    case 'Z2':
      return id === 'Z2.2'
        ? [
            ['Prekini očitanje', { temperatura: null }],
            ['Očitaj 0 °C', { temperatura: 0 }],
            ['Očitaj 120 °C', { temperatura: 120 }],
          ]
        : [
            ['Očitaj 24 °C', { temperatura: 24 }],
            ['Očitaj 60 °C', { temperatura: 60 }],
            ['Očitaj 61 °C', { temperatura: 61 }],
          ];
    case 'Z3':
      return [
        ['Reci „uključi svjetlo”', { govor: 'uključi svjetlo' }],
        ['Reci „isključi svjetlo”', { govor: 'isključi svjetlo' }],
        id === 'Z3.2'
          ? ['Reci „upali svjetlo”', { govor: 'upali svjetlo' }]
          : ['Reci „otvori prozor”', { govor: 'otvori prozor' }],
      ];
    case 'Z4':
      return id === 'Z4.2'
        ? [
            ['BLE uz pristupnik', { veza: 'BLE', metri: 10, mreza: true, pristupnik: true }],
            ['Odspoji pristupnik', { veza: 'BLE', metri: 10, mreza: true, pristupnik: false }],
          ]
        : [
            ['Približi čvor na 10 m', { metri: 10 }],
            ['Udalji čvor na 120 m', { metri: 120 }],
          ];
    case 'Z6':
      return [
        ['Navlaži tlo', { adc: 1200 }],
        ['Osuši tlo', { adc: 2800 }],
        ...(id === 'Z6.3' || id === 'Z6.4'
          ? ([
              ['Prekini vezu', { mreza: false }],
              ['Vrati vezu', { mreza: true }],
            ] as Stimulus[])
          : []),
      ];
    case 'U1':
      return [
        ['Regulator na minimum', { adc: 0 }],
        ['Regulator na sredinu', { adc: 2048 }],
        ['Regulator na maksimum', { adc: 4095 }],
        ...(id === 'U1.2' ? ([['Ispitni kod 4600', { adc: 4600 }]] as Stimulus[]) : []),
      ];
    case 'U2':
      return [
        ['Pritisni tipkalo', { tipka: true, vrijeme: time + 100 }],
        ['Otpusti tipkalo', { tipka: false, vrijeme: time + 4 }],
        ['Ponovi pritisak nakon 6 ms', { tipka: true, vrijeme: time + 6 }],
      ];
    case 'U3':
      return [
        ['Prinesi karticu A', { oznaka: 'A' }],
        ['Prinesi nepoznatu karticu', { oznaka: '?' }],
        ['Pričekaj bez kartice', { oznaka: 'bez očitanja' }],
      ];
    case 'U4':
    case 'U5':
    case 'U6':
      return [
        ['Naredba čitatelja', { uloga: 'čitatelj', radnja: 'uključi', povjerenje: true }],
        ['Naredba upravitelja', { uloga: 'upravitelj', radnja: 'uključi', povjerenje: true }],
        ['Upravitelj bez povjerenja u vezu', { uloga: 'upravitelj', radnja: 'uključi', povjerenje: false }],
      ];
    default:
      return [
        ['Uđi u tamnu učionicu', { prostor: 'učionica', lux: 100, prisutan: true, nacin: 'AUTO', prag: 200 }],
        ['Pusti dnevno svjetlo', { lux: 300 }],
        ['Napusti učionicu', { prisutan: false }],
        ...(id === 'U8.3'
          ? ([
              ['Ručno uključi', { nacin: 'UKLJ' }],
              ['Vrati automatiku', { nacin: 'AUTO' }],
            ] as Stimulus[])
          : []),
      ];
  }
}
export function FrameScene({
  target,
  frames,
  step,
  sequence,
  busy,
  children,
}: {
  target: SceneTarget;
  frames: Frame[];
  step: (u: Inputs) => void;
  sequence: () => void;
  busy: boolean;
  children?: ReactNode;
}) {
  const options = stimuli(target.id, frames.at(-1));
  const [selected, select] = useState(0);
  return (
    <Scene target={target}>
      <div className="scene-choice">
        <label>
          Događaj u prizoru
          <select value={selected} onChange={(e) => select(Number(e.target.value))}>
            {options.map(([label], i) => (
              <option key={label} value={i}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="primary" disabled={busy} onClick={() => step(options[selected][1])}>
          Izvedi događaj
        </button>
        <button type="button" disabled={busy} onClick={sequence}>
          Prikaži zadani niz
        </button>
      </div>
      {children}
      <FrameHistory topic={target.id.split('.')[0]} rows={frames} />
    </Scene>
  );
}
