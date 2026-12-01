import type { Draft } from '../grade4/drafts';
import { encodeEvidence, readAttachments } from './physical';
export function PhysicalWork({
  d,
  change,
  busy,
  run,
}: {
  d: Draft;
  change: (p: Partial<Draft>) => void;
  busy: boolean;
  run: (task: () => Promise<void>) => void;
}) {
  const files = d.attachments ?? [];
  return (
    <section className="g4-panel">
      <h2>Rad na školskoj postaji</h2>
      <p>
        U zapisnik unesi opremu ili razvojno okruženje, postupak, očekivani rezultat i stvarna očitanja s
        jedinicama. Priloži dokaz koji zadatak traži. Nastavnik pregledava dokaz i praktičnu izvedbu.
      </p>
      <label>
        Dodaj dokaz (do 3 MiB ukupno)
        <input
          type="file"
          multiple
          disabled={busy}
          onChange={(e) => {
            const selected = Array.from(e.target.files ?? []);
            e.target.value = '';
            run(async () => {
              if (selected.reduce((n, f) => n + f.size, 0) > 3 * 1024 * 1024)
                throw Error('Odabrani prilozi prelaze 3 MiB.');
              const add = await Promise.all(selected.map(encodeEvidence));
              change({ attachments: readAttachments([...files, ...add]) });
            });
          }}
        />
      </label>
      {files.map((f, i) => (
        <p key={f.name}>
          {f.name}{' '}
          <button
            disabled={busy}
            onClick={() => change({ attachments: files.filter((_, idx) => idx !== i) })}
          >
            Ukloni prilog {f.name}
          </button>
        </p>
      ))}
    </section>
  );
}
