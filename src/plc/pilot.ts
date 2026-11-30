import { referenceProgram, referenceWires } from './exercises';
import type { Controls, Wire } from './panel';
import { compile, type Language, type Program } from './program';
import { initialScan, step } from './runtime';

export type PilotId = 'PLC02' | 'PLC04' | 'PLC05' | 'PLC10';
type Signal = 'I1' | 'I2' | 'I3' | 'I5' | 'Q1' | 'Q2' | 'Q3' | 'Q4' | 'H1' | 'N';
interface Checkpoint {
  action: string;
  controls: Partial<Controls>;
  cycles: number;
  expected: number[];
}
interface Sequence {
  title: string;
  omitReturn?: boolean;
  steps: Checkpoint[];
}
export interface Protocol {
  id: PilotId;
  title: string;
  purpose: string;
  signals: Signal[];
  readout: string;
  observation: string;
  sequences: Sequence[];
}

const row = (action: string, controls: Partial<Controls>, expected: number[], cycles = 1): Checkpoint => ({
  action,
  controls,
  cycles,
  expected,
});

export const protocols: Protocol[] = [
  {
    id: 'PLC02',
    title: 'Samodržanje START–STOP',
    purpose: 'Utvrdi kada Q1 pamti START i što se dogodi kad pritisneš ili otpustiš STOP.',
    signals: ['I1', 'I2', 'Q1', 'H1'],
    readout:
      'I1 prati START, I2 mirni kontakt STOP-a, Q1 izlaz, a H1 zelenu lampicu. U Soft Comfortu očitaj I1, I2 i Q1. H1 opažaj na panelu.',
    observation: 'Usporedi dva redoslijeda otpuštanja. Objasni kako Q1 može biti uključen dok je H1 ugašena.',
    sequences: [
      {
        title: 'E-06 sa sedam vodova',
        steps: [
          row('Uključi S0. Oba su tipkala otpuštena.', {}, [0, 1, 0, 0]),
          row('Pritisni START.', { START: true }, [1, 1, 1, 1]),
          row('Otpusti START.', { START: false }, [0, 1, 1, 1]),
          row('Pritisni STOP.', { STOP: true }, [0, 0, 0, 0]),
          row('Zadrži STOP i pritisni START.', { START: true }, [1, 0, 0, 0]),
          row('Otpusti STOP dok držiš START.', { STOP: false }, [1, 1, 1, 1]),
          row('Ponovno pritisni STOP. Drži START.', { STOP: true }, [1, 0, 0, 0]),
          row('Otpusti START pa u sljedećem koraku STOP.', { START: false }, [0, 0, 0, 0]),
          row('Otpusti STOP.', { STOP: false }, [0, 1, 0, 0]),
        ],
      },
      {
        title: 'E-06 s prekinutim povratom H1',
        omitReturn: true,
        steps: [
          row('Novi pokus. Pri S0 = 0 izostavi H1− → M7. Uključi S0.', {}, [0, 1, 0, 0]),
          row('Pritisni START i usporedi Q1 i H1.', { START: true }, [1, 1, 1, 0]),
        ],
      },
    ],
  },
  {
    id: 'PLC04',
    title: 'Odgoda uključenja i isključenja',
    purpose: 'TON uključuje Q1 nakon 3 s neprekinutog signala. TOF zadržava Q2 još 2 s nakon pada signala.',
    signals: ['I1', 'Q1', 'Q2'],
    readout:
      'I1 prati S1. Vrijeme odgode mjeri od ciklusa u kojem se promjena ulaza prvi put očitala. Apsolutno vrijeme u tablici počinje s pokusom.',
    observation:
      'Upiši opaženo trajanje TON-a i TOF-a u oba okruženja. Objasni što kratki pritisak čini vremenu TON-a.',
    sequences: [
      {
        title: 'Neposredno prije i na pragu',
        steps: [
          row('Pritisni S1 i započni mjerenje TON-a.', { S1: true }, [1, 0, 1]),
          row('Zadrži S1 do 2,9 s od prvog očitanja.', {}, [1, 0, 1], 29),
          row('Zadrži još 0,1 s do praga od 3,0 s.', {}, [1, 1, 1]),
          row('Otpusti S1 i započni mjerenje TOF-a.', { S1: false }, [0, 0, 1]),
          row('Pričekaj 1,9 s od očitanog otpuštanja.', {}, [0, 0, 1], 19),
          row('Pričekaj još 0,1 s do praga od 2,0 s.', {}, [0, 0, 0]),
        ],
      },
      {
        title: 'Prekid prije isteka TON-a',
        steps: [
          row('U novom pokusu pritisni S1.', { S1: true }, [1, 0, 1]),
          row('Drži još 2,0 s.', {}, [1, 0, 1], 20),
          row('Otpusti S1 prije isteka.', { S1: false }, [0, 0, 1]),
          row('Ponovno pritisni S1.', { S1: true }, [1, 0, 1]),
          row('Zadrži 2,9 s od novog pritiska.', {}, [1, 0, 1], 29),
          row('Zadrži do 3,0 s od novog pritiska.', {}, [1, 1, 1]),
        ],
      },
    ],
  },
  {
    id: 'PLC05',
    title: 'Brojilo na uzlaznom bridu',
    purpose:
      'CTU povećava broj pri novom prijelazu I1 s 0 na 1. Q1 se uključuje pri trećem događaju, a reset I2 ima prednost.',
    signals: ['I1', 'I2', 'N', 'Q1'],
    readout:
      'I1 prati S1, I2 prati reset S2, N je broj registriranih događaja, a Q1 pokazuje dosegnut prag. Zapiši redoslijed pritisaka ako ga na postaji ne možeš uskladiti s jednim ciklusom.',
    observation:
      'Zapiši broj nakon dugog prvog pritiska i nakon resetiranja. Opiši što treba učiniti sa S1 da nastane novi događaj.',
    sequences: [
      {
        title: 'Tri događaja, istodobni reset i novi početak',
        steps: [
          row('Uključi S0. Oba su tipkala otpuštena.', {}, [0, 0, 0, 0]),
          row('Pritisni S1.', { S1: true }, [1, 0, 1, 0]),
          row('Zadrži S1 još pet ciklusa.', {}, [1, 0, 1, 0], 5),
          row('Otpusti S1.', { S1: false }, [0, 0, 1, 0]),
          row('Pritisni S1 drugi put.', { S1: true }, [1, 0, 2, 0]),
          row('Otpusti S1.', { S1: false }, [0, 0, 2, 0]),
          row('Pritisni S1 treći put.', { S1: true }, [1, 0, 3, 1]),
          row('Otpusti S1.', { S1: false }, [0, 0, 3, 1]),
          row('Pritisni S1 i S2 u istom ciklusu.', { S1: true, S2: true }, [1, 1, 0, 0]),
          row('Otpusti samo S2. S1 ostaje pritisnut.', { S2: false }, [1, 0, 0, 0]),
          row('Otpusti S1.', { S1: false }, [0, 0, 0, 0]),
          row('Ponovno pritisni S1.', { S1: true }, [1, 0, 1, 0]),
        ],
      },
    ],
  },
  {
    id: 'PLC10',
    title: 'Prekid pakiranja i novi start',
    purpose:
      'Prati što se događa s transportom, alarmom i brojem komada pri gubitku kutije, potvrdi alarma i novom pokretanju.',
    signals: ['I5', 'N', 'Q1', 'Q2', 'Q3', 'Q4'],
    readout:
      'I5 označava kutiju. N broji komade. Q1 daje nalog za transport koji na P01 pokazuje H1, Q2 označava dovršenu seriju, Q3 prekid, a Q4 zujalicu.',
    observation:
      'Zapiši kada je prestao transport i što ga je ponovno pokrenulo. Usporedi učinak F1 i F2 te zabilježi poruku na TDE-u.',
    sequences: [
      {
        title: 'Gubitak kutije tijekom automatske serije',
        steps: [
          row(
            'Pokreni novi pokus u ručnom načinu, bez kutije. Očitaj Q4 prije prve naredbe.',
            {},
            [0, 0, 0, 0, 0, 0],
          ),
          row('Odaberi automatski rad i postavi kutiju (LS).', { SW1: true, LS: true }, [1, 0, 0, 0, 0, 0]),
          row('Kutija miruje još 2,0 s.', {}, [1, 0, 0, 0, 0, 0], 20),
          row('Pritisni START.', { START: true }, [1, 0, 1, 0, 0, 0]),
          row(
            'Otpusti START i približi prvi predmet senzoru B1.',
            { START: false, B1: true },
            [1, 1, 1, 0, 0, 0],
          ),
          row('Zadrži predmet pred senzorom.', {}, [1, 1, 1, 0, 0, 0], 3),
          row('Udalji predmet od B1.', { B1: false }, [1, 1, 1, 0, 0, 0]),
          row('Ukloni kutiju dok je transport uključen.', { LS: false }, [0, 1, 0, 0, 1, 1]),
          row('Vrati kutiju. Pričekaj dulje od 2 s.', { LS: true }, [1, 1, 0, 0, 1, 1], 22),
          row('Pritisni F1 da utišaš zujalicu.', { F1: true }, [1, 1, 0, 0, 1, 0]),
          row(
            'Otpusti F1. Provjeri ostaje li prekid prikazan i zujalica utišana.',
            { F1: false },
            [1, 1, 0, 0, 1, 0],
          ),
          row('Pritisni F2 za novu seriju.', { F2: true }, [1, 0, 0, 0, 0, 0]),
          row('Otpusti F2. START je još otpušten.', { F2: false }, [1, 0, 0, 0, 0, 0]),
          row('Pritisni START za novu seriju.', { START: true }, [1, 0, 1, 0, 0, 0]),
        ],
      },
    ],
  },
];

export function runPilot(
  protocol: Protocol,
  language: Language,
  program: Program = referenceProgram(protocol.id),
  wires: Wire[] = referenceWires(protocol.id),
) {
  const code = compile(program, language);
  return protocol.sequences.map((sequence) => {
    const connections = sequence.omitReturn ? wires.filter((pair) => !pair.includes('H1-')) : wires;
    let scan = initialScan();
    let controls: Controls = { power: true };
    const rows = sequence.steps.map((check) => {
      controls = { ...controls, ...check.controls };
      for (let i = 0; i < check.cycles; i++) scan = step(scan, code, connections, controls);
      const values = protocol.signals.map((signal) =>
        signal === 'N'
          ? scan.image.count
          : Number(!!(scan.sampled[signal] ?? scan.image.bits[signal] ?? scan.panel.loads[signal])),
      );
      const matches = !scan.trip && values.every((value, i) => value === check.expected[i]);
      return {
        action: check.action,
        cycle: scan.index,
        ms: scan.time,
        expected: check.expected,
        values,
        matches,
        fault: scan.trip,
      };
    });
    return { title: sequence.title, rows };
  });
}
