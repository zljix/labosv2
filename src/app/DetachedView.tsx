import {useEffect, useRef, useState, type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {appAsset} from '../platform/assets';
import './detached-view.css';

interface Props {
  title: string;
  label: string;
  contentClass: string;
  inline?: boolean;
  toolbar?: ReactNode;
  status?: string;
  children: ReactNode;
}

const viewPath = appAsset('izdvojeni-prikaz.html');

function isView(child: Window | null): child is Window {
  try {
    return !!child && !child.closed && (child.location.href === 'about:blank' ||
      (child.location.origin === location.origin && child.location.pathname === viewPath));
  } catch {
    return false;
  }
}

export function DetachedView({title, label, contentClass, inline, toolbar, status, children}: Props) {
  const child = useRef<Window | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [root, setRoot] = useState<HTMLElement | null>(null);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    function ready(event: MessageEvent) {
      const tab = child.current;
      if (event.origin !== location.origin || event.source !== tab ||
          event.data !== 'labos-view-ready' || !isView(tab)) return;
      const doc = tab.document;
      const mount = doc.getElementById('view-root');
      if (!mount) return;
      if (!mount.dataset.styled) {
        for (const style of document.head.querySelectorAll('style, link[rel="stylesheet"]')) {
          const copy = style.cloneNode(true) as HTMLElement;
          if (style instanceof HTMLLinkElement) copy.setAttribute('href', style.href);
          doc.head.append(copy);
        }
        mount.dataset.styled = 'true';
      }
      const hint = doc.getElementById('view-hint');
      if (hint) hint.hidden = true;
      setRoot(mount);
      tab.addEventListener('pagehide', () => setRoot(current => current === mount ? null : current), {once: true});
    }
    function close() {
      if (isView(child.current)) child.current.close();
      child.current = null;
    }
    window.addEventListener('message', ready);
    window.addEventListener('pagehide', close);
    return () => {
      window.removeEventListener('message', ready);
      window.removeEventListener('pagehide', close);
      close();
    };
  }, []);

  useEffect(() => {
    if (!root) return;
    const doc = root.ownerDocument;
    doc.title = title + ' · Labos';
    const applyTheme = () => { doc.documentElement.dataset.theme = document.documentElement.dataset.theme; };
    applyTheme();
    const observer = new MutationObserver(applyTheme);
    observer.observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme']});
    return () => observer.disconnect();
  }, [root, title]);

  function open() {
    try {
      if (!isView(child.current)) child.current = window.open(viewPath, '_blank');
      setBlocked(!child.current);
      child.current?.focus();
    } catch {
      setBlocked(true);
    }
  }
  function closeAndReturn() {
    child.current?.close();
    window.focus();
    trigger.current?.focus();
  }

  return <>
    <div className="detached-launch">
      <button type="button" ref={trigger} onClick={open} aria-label={label}>Otvori u novoj kartici <span aria-hidden="true">↗</span></button>
      {blocked && <p role="status">Preglednik je blokirao novu karticu. Možeš nastaviti ovdje ili dopustiti otvaranje kartice i pokušati ponovno.</p>}
    </div>
    {inline && children}
    {root && createPortal(<main className="detached-page">
      <header className="detached-heading"><h1>{title}</h1><button type="button" onClick={closeAndReturn}>Zatvori karticu</button></header>
      <div className={contentClass}>{toolbar}{children}{status && <p role="status">{status}</p>}</div>
    </main>, root)}
  </>;
}
