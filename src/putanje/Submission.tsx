import { useEffect, useState } from 'react';
import { download } from '../project/archive';
import { savedVersion, seal, versions } from './archive';
export function Submission({
  scope,
  id,
  title,
  collect,
  disabled = false,
}: {
  scope: string;
  id: string;
  title: string;
  disabled?: boolean;
  collect: () => Promise<{
    files: Record<string, Uint8Array>;
    expected: string[];
    starts?: Record<string, string>;
  }>;
}) {
  const [rows, setRows] = useState<Awaited<ReturnType<typeof versions>>>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    setRows([]);
    setError('');
    versions(scope)
      .then((v) => {
        if (active) setRows(v);
      })
      .catch((e) => {
        if (active) setError(String(e));
      });
    return () => {
      active = false;
    };
  }, [scope]);
  async function save() {
    setBusy(true);
    setError('');
    try {
      const { files, expected, starts } = await collect();
      await seal(scope, files, expected, title, starts);
      setRows(await versions(scope));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section>
      <h3>Inačice za predaju</h3>
      <p>
        Spremi kopiju za nastavnika. ZIP sadrži početni rad, završni rad i Word zapisnik. Kasnije izmjene
        spremaju se u novu inačicu.
      </p>
      <button disabled={busy || disabled} onClick={save}>
        Spremi inačicu za predaju
      </button>
      {rows.map((r, i) => (
        <p key={r.key}>
          <button
            onClick={async () => {
              try {
                download(
                  id + '-v' + (rows.length - i) + '.zip',
                  await savedVersion(scope, r.key),
                  'application/zip',
                );
              } catch (e) {
                setError(String(e));
              }
            }}
          >
            Preuzmi inačicu {rows.length - i}
          </button>{' '}
          · {new Date(r.at).toLocaleString('hr-HR')}
        </p>
      ))}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
