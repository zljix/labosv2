import {useState, type ReactNode} from 'react';
import {download} from '../project/archive';

export function CollectionDownload({href, filename, children}: {href: string; filename?: string; children: ReactNode}) {
  const [error, setError] = useState(false);
  return <><a href={href} download={filename ?? true} onClick={async event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const owner = event.currentTarget.ownerDocument;
    setError(false);
    try {
      // A normal fetch can use the offline service worker even when a native download bypasses it.
      const response = await fetch(href);
      if (!response.ok) throw new Error(String(response.status));
      const name = filename ?? href.slice(href.lastIndexOf('/') + 1);
      const data = new Uint8Array(await response.arrayBuffer());
      download(name, data, response.headers.get('Content-Type') || 'application/octet-stream', owner);
    } catch {
      setError(true);
    }
  }}>{children}</a>{error && <span role="alert">Preuzimanje nije uspjelo. Provjeri vezu ili spremnost offline paketa pa pokušaj ponovno.</span>}</>;
}
