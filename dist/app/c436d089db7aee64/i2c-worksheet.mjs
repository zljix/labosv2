// The echo fixture retains its last message when power is toggled within one run.
export const echoCriteria = [
  { id: 'adresa', description: 'Pronađi 0x38 na napajanoj sabirnici prije slanja poruka.', maxPoints: 1 },
  { id: 'poruka-a', description: 'Upiši i pročitaj oba bajta poruke A (10 20).', maxPoints: 3 },
  { id: 'poruka-b', description: 'Nakon A upiši i pročitaj sva tri bajta poruke B (33 44 55).', maxPoints: 3 },
  { id: 'oporavak', description: 'Ispitaj neuspjelo čitanje, odsutnost i povrat adrese te pročitaj zadržanu poruku B prije novog upisa.', maxPoints: 3 },
];

function hex(bytes) {
  return Array.from(bytes.slice(0, 12), b => b.toString(16).padStart(2, '0').toUpperCase()).join(' ')
    + (bytes.length > 12 ? ' …' : '');
}

export function observeEchoBus(host) {
  const probe = host.i2cProbe.bind(host), tx = host.i2cTx.bind(host), rx = host.i2cRx.bind(host);
  const rows = [], passed = [false, false, false, false];
  const address = 0x38;
  let phase = 'početak', lastWrite = '', wrote = false, missingRead = false, foundAgain = false;
  let omitted = 0;
  function record(operation, value) {
    if (rows.length < 60) rows.push({phase, operation, value});
    else omitted++;
  }

  host.i2cProbe = (id, addr) => {
    if (addr !== address) return probe(id, addr);
    const present = phase !== 'prekid' && probe(id, addr);
    record('Traženje 0x38', present ? 'Pronađen' : 'Odsutan');
    if (phase === 'početak' && present && !wrote) passed[0] = true;
    if (phase === 'oporavak' && present) foundAgain = true;
    if (phase === 'prekid') {
      phase = 'oporavak';
      record('Napajanje modela', 'Ponovno uključeno');
    }
    return present;
  };
  host.i2cTx = (id, addr, bytes, stop) => {
    if (addr !== address) return tx(id, addr, bytes, stop);
    const count = phase === 'prekid' ? -19 : tx(id, addr, bytes, stop);
    record('Upis na 0x38', count < 0 ? 'Odbijen' : hex(bytes));
    if (count === bytes.length) {
      wrote = true;
      lastWrite = hex(bytes);
      if (phase === 'oporavak') phase = 'nakon novog upisa';
    }
    return count;
  };
  host.i2cRx = (id, addr, count, stop) => {
    if (addr !== address) return rx(id, addr, count, stop);
    const result = phase === 'prekid' ? -19 : rx(id, addr, count, stop);
    if (typeof result === 'number') {
      record('Čitanje s 0x38', 'Odbijeno');
      if (phase === 'prekid') missingRead = true;
      return result;
    }
    const value = hex(result);
    record('Čitanje s 0x38', value);
    if (phase === 'početak' && value === lastWrite) {
      if (value === '10 20') passed[1] = true;
      if (value === '33 44 55') {
        passed[2] = passed[1];
        phase = 'prekid';
        record('Napajanje modela', 'Isključeno');
      }
    } else if (phase === 'oporavak' && foundAgain && missingRead && value === '33 44 55') {
      passed[3] = true;
    }
    return result;
  };
  return (completed = true) => ({
    rows, omitted, completed,
    criteria: echoCriteria.map((c, i) => ({...c, passed:completed && passed[i], points:completed && passed[i] ? c.maxPoints : 0,
      explanation:(completed && passed[i] ? 'Potvrđeno. ' : 'Još nije potvrđeno. ') + c.description})),
  });
}
