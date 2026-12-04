import { InstrumentView, Readings } from './Scene';

export function TransferRoute({
  nodes,
  active,
  stopped,
}: {
  nodes: [string, string, string];
  active: boolean;
  stopped?: boolean;
}) {
  return (
    <ol
      className="scene-route"
      aria-label="Put obrade u ovom koraku"
      data-active={active}
      data-stopped={stopped === true}
    >
      {nodes.map((label, i) => (
        <li key={i}>
          <span aria-hidden="true" />
          {label}
        </li>
      ))}
    </ol>
  );
}
export function RequestOutcome({
  method,
  status,
  message,
  count,
  record,
}: {
  method: 'GET' | 'POST';
  status: number;
  message: string;
  count: number;
  record: string;
}) {
  return (
    <>
      <TransferRoute
        active
        nodes={
          method === 'POST'
            ? ['Senzorski čvor', 'REST usluga', 'Spremljen uzorak']
            : ['Preglednik', 'REST usluga', 'Traženi uzorak']
        }
        stopped={status >= 400}
      />
      <InstrumentView
        kind="storage"
        text={
          'HTTP ' +
          status +
          ' · ' +
          ({
            200: 'Uzorak pronađen',
            201: 'Uzorak spremljen',
            400: 'Zahtjev odbijen',
            404: 'Uzorak nije pronađen',
          }[status] ?? 'Odgovor usluge')
        }
        on={status < 400}
      />
      <Readings
        items={[
          [method === 'POST' ? 'Čvor šalje' : 'Klijent traži', message],
          ['Uzorak u odgovoru', record],
          ['Broj zapisa u usluzi', String(count)],
        ]}
      />
    </>
  );
}
