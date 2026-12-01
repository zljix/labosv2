export type Trial = {
  method: 'POST' | 'GET';
  value: number; // Humidity for POST, requested record ID for GET.
  predictedStatus: number;
  predictedCount: number;
};
export const trialLimit = 100;
export function readTrials(raw: unknown): Trial[] {
  if (
    !Array.isArray(raw) ||
    raw.length > trialLimit ||
    !raw.every(
      (t) =>
        t &&
        (t.method === 'POST' || t.method === 'GET') &&
        Number.isFinite(t.value) &&
        (t.method === 'POST' || (Number.isSafeInteger(t.value) && t.value > 0)) &&
        [200, 201, 400, 404].includes(t.predictedStatus) &&
        Number.isInteger(t.predictedCount) &&
        t.predictedCount >= 0 &&
        t.predictedCount <= trialLimit,
    )
  )
    throw Error('Nevaljan dnevnik pokusa s vlagom.');
  return raw.map(({ method, value, predictedStatus, predictedCount }) => ({
    method,
    value,
    predictedStatus,
    predictedCount,
  }));
}

export function replayTrials(trials: Trial[]) {
  const values: number[] = [];
  return trials.map((trial) => {
    const before = values.length;
    let status: number, id: number | undefined, humidity: number | undefined;
    if (trial.method === 'GET') {
      humidity = values[trial.value - 1];
      status = humidity === undefined ? 404 : 200;
      if (status === 200) id = trial.value;
    } else if (trial.value >= 0 && trial.value <= 100) {
      humidity = trial.value;
      id = values.push(humidity);
      status = 201;
    } else {
      status = 400;
    }
    const count = values.length;
    return {
      ...trial,
      before,
      count,
      id,
      humidity,
      status,
      correct: status === trial.predictedStatus && count === trial.predictedCount,
    };
  });
}
export function assessHumidity(trials: Trial[], interpretation?: string) {
  const rows = replayTrials(trials);
  const post = (v: number) => rows.find((r) => r.method === 'POST' && r.value === v && r.correct);
  const rejected = rows.filter((r) => r.status === 400 && r.correct && r.count === r.before);
  const lookup = rows.find(
    (r, index) =>
      r.status === 200 &&
      r.correct &&
      rows
        .slice(0, index)
        .some(
          (e, i) =>
            e.status === 201 && e.id === r.id && rows.slice(i + 1, index).some((x) => x.status === 400),
        ),
  );
  const rejection = (v: number) => rejected.find((r) => r.value === v);
  const label = (r?: (typeof rows)[number]) =>
    r
      ? r.method +
        ' ' +
        r.value +
        ' → HTTP ' +
        r.status +
        ', zapisi ' +
        r.before +
        ' → ' +
        r.count +
        (r.id === undefined ? '' : ', ID ' + r.id + ', vlaga ' + r.humidity + ' %')
      : 'Nedostaje izvedeni zahtjev s točnim predviđanjem odgovora i broja zapisa.';
  const extra = rejected.find((r) => r.value < 0);
  return [
    { pass: !!post(65), explanation: label(post(65)) },
    { pass: !!post(0) && !!post(100), explanation: [label(post(0)), label(post(100))].join(' / ') },
    { pass: !!rejection(101) && !!extra, explanation: [label(rejection(101)), label(extra)].join(' / ') },
    {
      pass: !!lookup && interpretation === 'retained',
      explanation:
        label(lookup) +
        (interpretation === 'retained'
          ? ' · Zaključak: prethodni zapis sačuvan.'
          : ' · Provjeri zaključak o prethodnom zapisu.'),
    },
  ];
}
