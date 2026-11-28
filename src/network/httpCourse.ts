import type { Project } from '../project/model';
import { savedTrial, trialFile, responseFile } from '../grading/snapshot';
import type { CheckResult, Criterion, Trial } from '../grading/collections';
import { readRecipe } from './httpLab';
import { networkCriterionId } from './unit2Sections';

export const seriesNames = ['Početnih 2000 ms', 'Izmjena na 3000 ms', 'Povratak na 2000 ms'];
export const courseDetails = {
  'V2.2': {
    title: 'Razmak između novih mjerenja',
    instructions:
      'Spremi tri pokretanja s intervalima 2000, 3000 i ponovno 2000 ms. Za svako označi tri uzastopna uzorka i izračunaj dva razmaka. Ispitaj osvježavanje stranice i četiri temperature u načinu AUTO.',
    question: 'Iz kojih vrijednosti možeš izračunati razmak dvaju uzastopnih mjerenja?',
    answers: [
      'Iz vremena dvaju uzastopnih uzoraka istog pokretanja pločice.',
      'Iz vremena dvaju klikova na Osvježi.',
      'Iz prvog vremena prije i prvog vremena poslije ponovnog pokretanja.',
    ],
    answer: '1',
    criteria: [
      'Početna serija sadrži tri uzastopna valjana uzorka istog pokretanja.',
      'Ispravno je izračunan prvi početni razmak od približno 2000 ms.',
      'Ispravno je izračunan drugi početni razmak od približno 2000 ms.',
      'U izmijenjenom programu prvi izmjereni razmak iznosi približno 3000 ms.',
      'U izmijenjenom programu drugi izmjereni razmak iznosi približno 3000 ms.',
      'U novom pokretanju nakon vraćanja oba izmjerena razmaka ponovno su približno 2000 ms.',
      'Dva ručna osvježavanja prikazala su isti broj i isto vrijeme uzorka.',
      'U jednom pokretanju 26,5 → 27 → 26,5 → 26 °C daje zatvoreno, otvoreno, otvoreno, zatvoreno uz odgovarajući LED21.',
    ],
    weights: [1, 1, 1, 1, 1, 1, 1, 1],
  },
  'V2.3': {
    title: 'Od HTTP zahtjeva do potvrde na uređaju',
    instructions:
      'U Mreži usporedi uzorak, pošalji OPEN, označi traženi HTTP zahtjev s odgovorom, pronađi potvrdu i vrati AUTO. Provjeri promatranu oznaku. Zatim pokreni postojeći lokalni model MQTT-a i spremi drugi pokus.',
    question: 'Kako broker usmjerava MQTT poruku prema odgovarajućem pretplatniku?',
    answers: [
      'Prema broju mjerenja u poruci.',
      'Prema temi na koju je primatelj pretplaćen.',
      'Prema HTTP statusu 200.',
    ],
    answer: '2',
    criteria: [
      'Označen je isti svježi uzorak u izlazu pločice i na mrežnoj stranici.',
      'Učenik je odabrao zahtjev i uspješni odgovor svoje izvedbe koji nose OPEN ili njegovu potvrdu.',
      'Broj odabrane razmjene odgovara potvrđenom OPEN s otvorenim ciljem i izmjerenim izlazima.',
      'Pločica je nakon OPEN potvrdila AUTO i vratila cilj u skladu s temperaturom.',
      'Za drugu oznaku nema podataka, lokalno je nastao novi uzorak, a povratkom je ponovno prikazan u07.',
      'Spremljeni lokalni MQTT program obrađuje poruke, potvrde i stvarne izlaze sklopa.',
    ],
    weights: [1, 1, 1, 1, 1, 3],
  },
};
export type CourseExercise = keyof typeof courseDetails;
export const advancedExercise = (key: string): CourseExercise | undefined =>
  key === 'iot/V2.2' ? 'V2.2' : key === 'iot/V2.3' ? 'V2.3' : undefined;
export function courseCriteria(id: CourseExercise): Criterion[] {
  const d = courseDetails[id];
  return [
    ...d.criteria.map((description, i) => ({
      id: networkCriterionId(i),
      description,
      maxPoints: d.weights[i],
    })),
    { id: 'tumacenje', description: d.question, maxPoints: 2 },
  ];
}
export async function courseChecks(id: CourseExercise, p: Project, run: (t: Trial) => Promise<CheckResult>) {
  const key = 'iot/' + id,
    timing = id === 'V2.2';
  const boots = new Set<string>();
  const runs: boolean[][] = [];
  const sources: (string | undefined)[] = [];
  for (let index = 0; index < (timing ? 3 : 2); index++) {
    let saved: ReturnType<typeof savedTrial>, recipe: ReturnType<typeof readRecipe>;
    const network = timing || index === 0;
    try {
      saved = savedTrial(p, index);
      if (network) recipe = readRecipe(JSON.parse(p.files[trialFile(index)]).network, p);
    } catch {
      /* Incomplete evidence affects only its own series. */
    }
    if (saved && (!network || (recipe && !boots.has(recipe.boot)))) {
      if (recipe) boots.add(recipe.boot);
      const files = saved.project.files;
      // Compare executable source from the two independent runs, excluding generated artifacts.
      sources[index] = JSON.stringify(
        Object.keys(files)
          .sort()
          .map((k) => [k, files[k]]),
      );
      const result = await run({ key, index, ...saved, network: recipe, label: '', version: 2 });
      runs[index] = network ? (result.conditions ?? []) : [result.passed];
    }
  }
  const [a = [], b = [], c = []] = runs;
  const changed = !!sources[1] && sources[0] !== sources[1];
  const restored = changed && !!sources[2] && sources[2] !== sources[1] && b[5];
  const flags = timing
    ? [
        a[0],
        a[1],
        a[2],
        changed && b[1],
        changed && b[2],
        restored && c[1] && c[2],
        runs.some((r) => r?.[3]),
        runs.some((r) => r?.[4]),
      ]
    : [a[0], a[1], a[2], a[3], a[4], b[0]];
  flags.push(p.files[responseFile] === courseDetails[id].answer);
  return courseCriteria(id).map((criterion, i) => {
    const passed = !!flags[i];
    return {
      ...criterion,
      passed,
      points: passed ? criterion.maxPoints : 0,
      explanation: passed
        ? criterion.id === 'tumacenje'
          ? 'Odabrano je ispravno tumačenje.'
          : 'Potvrđeno ponovnim izvođenjem spremljenog pokusa.'
        : criterion.id === 'tumacenje'
          ? 'Usporedi odabrani odgovor sa svojim opažanjem.'
          : 'U spremljenom radu još nedostaje dokaz iz ovog kriterija.',
    };
  });
}
