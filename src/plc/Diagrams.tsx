import { useRef, useState, type PointerEvent as ReactPointer } from 'react';
import { contacts, destinations, type Bits } from './panel';
import {
  actions,
  contact,
  kinds,
  newBlock,
  newRung,
  nextId,
  ports,
  type Action,
  type Block,
  type Contact,
  type Kind,
  type Rung,
} from './program';
import { signalText } from './exercises';

export function LadderDrawing({
  rungs,
  values = {},
  pick,
}: {
  rungs: Rung[];
  values?: Bits;
  pick?: (r: string, i: number, j: number) => void;
}) {
  let top = 8;
  const bands = rungs.map((r) => {
    const branches = Math.max(1, ...r.groups.map((g) => g.length));
    const primaryHeight = branches * 37 + 36;
    const hasReset = r.action === 'CTU' || r.action === 'RS';
    const h = primaryHeight + (hasReset ? 42 : 0);
    const band = { r, y: top, h, primaryHeight, hasReset, branches };
    top += h;
    return band;
  });
  const width = Math.max(
    365,
    ...bands.map(({ r, hasReset }) => 130 + Math.max(r.groups.length, 1) * 85 + (hasReset ? 106 : 0)),
  );
  return (
    <svg
      className="plc-ladder"
      width={width}
      height={Math.max(top + 10, 85)}
      role="img"
      aria-label="Ljestvičasti dijagram"
    >
      {bands.map(({ r, y, h, hasReset, primaryHeight, branches }) => {
        const axis = y + primaryHeight / 2 + 5,
          end = width - 25;
        const lastContact = 18 + (r.groups.length - 1) * 85 + 72;
        const blockX = end - 154,
          blockWidth = 76;
        const resetY = axis + (branches - 1) * 18 + 37;
        return (
          <g key={r.id}>
            <text x={5} y={y + 11} className="plc-diagram-label">
              {r.id.toUpperCase()}
            </text>
            <path d={`M 9 ${y + 18} V ${y + h - 4} M ${end} ${y + 18} V ${y + h - 4}`} className="lad-rail" />
            {r.groups.map((group, i) => {
              const left = 18 + i * 85,
                right = left + 72,
                middle = left + 36;
              const first = axis - (group.length - 1) * 18;
              return (
                <g key={i}>
                  <path
                    d={`M ${left - 9} ${axis} H ${left} M ${right} ${axis} H ${right + 4}`}
                    className="lad-wire"
                  />
                  {group.length > 1 && (
                    <path
                      d={`M ${left} ${first} v ${(group.length - 1) * 36} M ${right} ${first} v ${(group.length - 1) * 36}`}
                      className="lad-wire"
                    />
                  )}
                  {group.map((c, j) => {
                    const cy = first + j * 36;
                    const active = values[r.id + '_' + i + '_' + j + (c.negated ? '_not' : '')];
                    return (
                      <g
                        key={j}
                        onClick={() => pick?.(r.id, i, j)}
                        className={active ? 'lad-contact active' : 'lad-contact'}
                      >
                        <rect
                          x={left + 1}
                          y={cy - 20}
                          width={right - left - 2}
                          height={32}
                          fill="transparent"
                        />
                        <text x={middle} y={cy - 9} textAnchor="middle">
                          {c.tag}
                        </text>
                        <path
                          d={`M ${left} ${cy} H ${middle - 5} M ${middle - 5} ${cy - 7} v 14 M ${middle + 5} ${cy - 7} v 14 M ${middle + 5} ${cy} H ${right}${c.negated ? ' M ' + (middle - 8) + ' ' + (cy + 8) + ' l 16 -16' : ''}`}
                        />
                      </g>
                    );
                  })}
                </g>
              );
            })}
            {hasReset && (
              <>
                {r.groups.length > 0 && (
                  <path d={`M ${lastContact} ${axis} H ${blockX}`} className="lad-wire" />
                )}
                <g
                  className={
                    values[r.id + '_reset' + (r.reset.negated ? '_not' : '')]
                      ? 'lad-contact active'
                      : 'lad-contact'
                  }
                >
                  <title>{'Ulaz R · ' + signalText(r.reset)}</title>
                  <text x={54} y={resetY - 9} textAnchor="middle">
                    {r.reset.tag}
                  </text>
                  <path
                    d={`M 9 ${resetY} H 49 M 49 ${resetY - 7} v 14 M 59 ${resetY - 7} v 14 M 59 ${resetY} H ${blockX}${r.reset.negated ? ' M 46 ' + (resetY + 8) + ' l 16 -16' : ''}`}
                  />
                </g>
                <g className="lad-function">
                  <rect x={blockX} y={axis - 14} width={blockWidth} height={resetY - axis + 26} rx={3} />
                  <text x={blockX + blockWidth / 2} y={axis - 20} textAnchor="middle">
                    {r.action}
                  </text>
                  <text x={blockX + 6} y={axis + 4}>
                    {r.action === 'CTU' ? 'CU' : 'S'}
                  </text>
                  <text x={blockX + 6} y={resetY + 4}>
                    R
                  </text>
                  <text x={blockX + blockWidth - 5} y={axis + 4} textAnchor="end">
                    Q
                  </text>
                  {r.action === 'CTU' && (
                    <text x={blockX + blockWidth / 2} y={resetY - 6} textAnchor="middle">
                      {'≥ ' + r.preset}
                    </text>
                  )}
                </g>
              </>
            )}
            <g className={'lad-coil' + (values[r.id] ? ' active' : '')}>
              <path
                d={`M ${hasReset ? blockX + blockWidth : r.groups.length ? lastContact : end - 65} ${axis} H ${end - 58} M ${end - 48} ${axis - 9} q -12 9 0 18 M ${end - 33} ${axis - 9} q 12 9 0 18 M ${end - 29} ${axis} H ${end}`}
              />
              <text x={end - 43} y={axis - 13} textAnchor="middle">
                {r.action === 'MSG' ? 'TDE' : r.target}
              </text>
              {r.action !== 'OUT' && !hasReset && (
                <text x={end - 46} y={axis + 20} textAnchor="middle">
                  {r.action}
                  {['TON', 'TOF'].includes(r.action) ? ' ' + r.preset + ' ms' : ''}
                </text>
              )}
            </g>
          </g>
        );
      })}
    </svg>
  );
}
function ContactField({
  value,
  change,
  label,
}: {
  value: Contact;
  change: (v: Contact) => void;
  label: string;
}) {
  return (
    <>
      <label>
        {label}
        <select value={value.tag} onChange={(e) => change({ ...value, tag: e.target.value })}>
          {contacts.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>
      <label className="plc-inline">
        <input
          type="checkbox"
          checked={value.negated}
          onChange={(e) => change({ ...value, negated: e.target.checked })}
        />
        Negirani kontakt
      </label>
    </>
  );
}
export function LadderEditor({
  value,
  change,
  values,
}: {
  value: Rung[];
  change: (v: Rung[]) => void;
  values: Bits;
}) {
  const [selection, select] = useState({ id: 'r1', i: 0, j: 0 });
  const r = value.find((r) => r.id === selection.id) ?? value[0];
  const i = Math.min(selection.i, Math.max(0, (r?.groups.length ?? 1) - 1));
  const group = r?.groups[i];
  const j = Math.min(selection.j, Math.max(0, (group?.length ?? 1) - 1));
  const c = group?.[j];
  function edit(mut: (r: Rung) => void) {
    const all = structuredClone(value);
    mut(all.find((item) => item.id === r.id)!);
    change(all);
  }
  return (
    <>
      <div className="plc-canvas">
        <LadderDrawing rungs={value} values={values} pick={(id, i, j) => select({ id, i, j })} />
      </div>
      <div className="plc-actions">
        <label>
          Mreža
          <select
            aria-label="LAD mreža"
            value={r?.id ?? ''}
            onChange={(e) => select({ id: e.target.value, i: 0, j: 0 })}
          >
            {value.map((item, n) => (
              <option key={item.id} value={item.id}>
                {n + 1} · {item.target} · {item.action}
              </option>
            ))}
          </select>
        </label>
        <button
          disabled={value.length >= 48}
          onClick={() => {
            const r = newRung(nextId(value, 'r'));
            r.target = destinations.find((t) => !value.some((v) => v.target === t)) ?? 'Q1';
            change([...value, r]);
            select({ id: r.id, i: 0, j: 0 });
          }}
        >
          Dodaj mrežu
        </button>
        {r && <button onClick={() => change(value.filter((n) => n !== r))}>Ukloni mrežu</button>}
      </div>
      {r && (
        <>
          <div className="plc-actions">
            <label>
              Kontakt
              <select
                aria-label="Odabrani LAD kontakt"
                value={c ? i + '-' + j : ''}
                onChange={(e) => {
                  const [i, j] = e.target.value.split('-').map(Number);
                  select({ id: r.id, i, j });
                }}
              >
                {!c && <option value="">Odaberi</option>}
                {r.groups.flatMap((g, i) =>
                  g.map((c, j) => (
                    <option key={i + '-' + j} value={i + '-' + j}>
                      {i + 1}.{j + 1} · {signalText(c)}
                    </option>
                  )),
                )}
              </select>
            </label>
            {c && (
              <ContactField
                label="Adresa kontakta"
                value={c}
                change={(v) =>
                  edit((r) => {
                    r.groups[i][j] = v;
                  })
                }
              />
            )}
          </div>
          <div className="plc-actions">
            <button
              disabled={r.groups.length >= 24}
              onClick={() => {
                edit((r) => r.groups.splice(i + 1, 0, [contact()]));
                select({ id: r.id, i: group ? i + 1 : 0, j: 0 });
              }}
            >
              Dodaj serijski kontakt
            </button>
            <button
              disabled={!group || group.length >= 12}
              onClick={() => {
                edit((r) => r.groups[i].push(contact()));
                select({ id: r.id, i, j: group.length });
              }}
            >
              Dodaj paralelnu granu
            </button>
            <button
              disabled={!c}
              onClick={() =>
                edit((r) => {
                  r.groups[i].splice(j, 1);
                  if (!r.groups[i].length) r.groups.splice(i, 1);
                })
              }
            >
              Ukloni kontakt
            </button>
          </div>
          <div className="plc-actions">
            <label>
              Funkcija mreže
              <select
                value={r.action}
                onChange={(e) =>
                  edit((r) => {
                    r.action = e.target.value as Action;
                    if (r.action === 'CTU') r.preset = 3;
                  })
                }
              >
                {actions.map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
            </label>
            {r.action !== 'MSG' && (
              <label>
                Zavojnica
                <select
                  value={r.target}
                  onChange={(e) =>
                    edit((r) => {
                      r.target = e.target.value;
                    })
                  }
                >
                  {destinations.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
            )}
            {['TON', 'TOF', 'CTU'].includes(r.action) && (
              <label>
                {r.action === 'CTU' ? 'Prag brojila' : 'Trajanje (ms)'}
                <input
                  type="number"
                  min={r.action === 'CTU' ? 1 : 0}
                  max={600000}
                  value={r.preset}
                  onChange={(e) =>
                    edit((r) => {
                      r.preset = Number(e.target.value);
                    })
                  }
                />
              </label>
            )}
            {['RS', 'CTU'].includes(r.action) && (
              <ContactField
                label="Ulaz R"
                value={r.reset}
                change={(v) =>
                  edit((r) => {
                    r.reset = v;
                  })
                }
              />
            )}
            {r.action === 'MSG' && (
              <label>
                Tekst na TDE-u
                <input
                  maxLength={80}
                  value={r.message}
                  onChange={(e) =>
                    edit((r) => {
                      r.message = e.target.value;
                    })
                  }
                />
              </label>
            )}
          </div>
        </>
      )}
    </>
  );
}

const bw = 95,
  bh = 52;
export function BlockDrawing({
  blocks,
  values = {},
  selected = '',
  select,
  move,
  from,
  onOutput,
  onInput,
}: {
  blocks: Block[];
  values?: Bits;
  selected?: string;
  select?: (id: string) => void;
  move?: (id: string, x: number, y: number) => void;
  from?: string;
  onOutput?: (id: string) => void;
  onInput?: (id: string, pin: number) => void;
}) {
  const root = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id: string; x: number; y: number; dx: number; dy: number } | null>(null);
  const [preview, setPreview] = useState<{ id: string; x: number; y: number } | null>(null);
  const nodes = blocks.map((b) => (b.id === preview?.id ? { ...b, x: preview.x, y: preview.y } : b));
  const byId = new Map(nodes.map((b) => [b.id, b]));
  function pos(e: ReactPointer) {
    const matrix = root.current?.getScreenCTM();
    if (!matrix) return { x: 0, y: 0 };
    return new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
  }
  function down(e: ReactPointer<SVGRectElement>, b: Block) {
    select?.(b.id);
    if (!move) return;
    const p = pos(e);
    drag.current = { id: b.id, x: b.x, y: b.y, dx: p.x - b.x, dy: p.y - b.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function dragTo(e: ReactPointer) {
    const d = drag.current;
    if (!d) return;
    const p = pos(e);
    setPreview({
      id: d.id,
      x: Math.min(5000, Math.max(12, Math.round(p.x - d.dx))),
      y: Math.min(5000, Math.max(12, Math.round(p.y - d.dy))),
    });
  }
  function finish() {
    const d = drag.current;
    if (d && preview && (d.x !== preview.x || d.y !== preview.y)) move?.(d.id, preview.x, preview.y);
    drag.current = null;
    setPreview(null);
  }
  return (
    <svg
      ref={root}
      className="plc-fbd"
      width={Math.max(370, ...nodes.map((b) => b.x + bw + 30))}
      height={Math.max(190, ...nodes.map((b) => b.y + bh + 30))}
      role="img"
      aria-label="Funkcijski blokovi i veze"
      onPointerMove={dragTo}
      onPointerUp={finish}
      onPointerCancel={() => {
        drag.current = null;
        setPreview(null);
      }}
    >
      {nodes.flatMap((b) =>
        b.inputs.map((id, i) => {
          const s = id ? byId.get(id) : undefined;
          if (!s) return null;
          const x = s.x + bw,
            y = s.y + bh / 2,
            ex = b.x,
            ey = b.y + 17 + i * 21,
            mid = (x + ex) / 2;
          return (
            <path
              key={b.id + i}
              className={'fbd-wire' + (values[s.id] ? ' active' : '')}
              d={`M ${x} ${y} H ${mid} V ${ey} H ${ex}`}
            />
          );
        }),
      )}
      {nodes.map((b) => (
        <g
          key={b.id}
          transform={`translate(${b.x} ${b.y})`}
          className={'fbd-block' + (selected === b.id ? ' selected' : '') + (values[b.id] ? ' active' : '')}
        >
          <rect width={bw} height={bh} rx={5} onPointerDown={(e) => down(e, b)} className="block-body" />
          <text x={bw / 2} y={18} textAnchor="middle">
            {b.kind === 'IN' || b.kind === 'OUT' ? b.tag : b.kind}
          </text>
          <text x={bw / 2} y={39} textAnchor="middle" className="block-id">
            {['TON', 'TOF'].includes(b.kind) ? b.preset + ' ms' : b.kind === 'CTU' ? '≥ ' + b.preset : b.id}
          </text>
          {ports[b.kind].map((name, i) => (
            <g key={name} onClick={() => onInput?.(b.id, i)} className="block-port">
              <circle cx={0} cy={17 + i * 21} r={6} />
              <text x={8} y={20 + i * 21}>
                {name}
              </text>
              <title>
                {b.id} · {name}
              </title>
            </g>
          ))}
          {b.kind !== 'MSG' && b.kind !== 'OUT' && (
            <g className={'block-port' + (from === b.id ? ' chosen' : '')} onClick={() => onOutput?.(b.id)}>
              <circle cx={bw} cy={bh / 2} r={6} />
              <title>Izlaz {b.id}</title>
            </g>
          )}
        </g>
      ))}
    </svg>
  );
}
export function BlockEditor({
  value,
  change,
  values,
}: {
  value: Block[];
  change: (v: Block[]) => void;
  values: Bits;
}) {
  const [chosen, choose] = useState(''),
    [kind, setKind] = useState<Kind>('AND'),
    [from, setFrom] = useState('');
  const b = value.find((n) => n.id === chosen) ?? value[0];
  const edit = (id: string, patch: Partial<Block>) =>
    change(value.map((n) => (n.id === id ? { ...n, ...patch } : n)));
  const attach = (id: string, i: number, source: string | null) => {
    const block = value.find((n) => n.id === id)!;
    edit(id, { inputs: block.inputs.map((v, k) => (i === k ? source : v)) });
    setFrom('');
  };
  return (
    <>
      <div className="plc-canvas">
        <BlockDrawing
          blocks={value}
          values={values}
          selected={b?.id}
          from={from}
          select={choose}
          move={(id, x, y) => edit(id, { x, y })}
          onOutput={setFrom}
          onInput={(id, i) => {
            choose(id);
            if (from) attach(id, i, from);
          }}
        />
      </div>
      <p className="plc-hint">
        {from
          ? 'Odabran je izlaz ' + from + '. Dodirni ulaz drugog bloka.'
          : 'Spoji izlaz desno s ulazom lijevo. Blok možeš povući ili urediti njegove veze na popisu.'}
      </p>
      <div className="plc-actions">
        <label>
          Vrsta novog bloka
          <select value={kind} onChange={(e) => setKind(e.target.value as Kind)}>
            {kinds.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <button
          disabled={value.length >= 160}
          onClick={() => {
            const id = nextId(value, 'n'),
              idx = value.length;
            change([...value, newBlock(id, kind, 25 + (idx % 4) * 135, 22 + Math.floor(idx / 4) * 81)]);
            choose(id);
          }}
        >
          Dodaj blok
        </button>
        <label>
          Odabrani blok
          <select value={b?.id ?? ''} onChange={(e) => choose(e.target.value)}>
            {value.map((n) => (
              <option key={n.id} value={n.id}>
                {n.id} · {n.kind} {['IN', 'OUT'].includes(n.kind) ? n.tag : ''}
              </option>
            ))}
          </select>
        </label>
        {b && (
          <button
            onClick={() => {
              change(
                value
                  .filter((n) => n !== b)
                  .map((n) => ({ ...n, inputs: n.inputs.map((id) => (id === b.id ? null : id)) })),
              );
              setFrom('');
            }}
          >
            Ukloni blok
          </button>
        )}
      </div>
      {b && (
        <div className="plc-actions">
          {['IN', 'OUT'].includes(b.kind) && (
            <label>
              Adresa bloka
              <select value={b.tag} onChange={(e) => edit(b.id, { tag: e.target.value })}>
                {(b.kind === 'IN' ? contacts : destinations).map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
          )}
          {b.inputs.map((v, i) => (
            <label key={i}>
              Ulaz {ports[b.kind][i]}
              <select value={v ?? ''} onChange={(e) => attach(b.id, i, e.target.value || null)}>
                <option value="">Nespojen</option>
                {value
                  .filter((n) => n.id !== b.id && n.kind !== 'OUT' && n.kind !== 'MSG')
                  .map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.id} · {n.kind === 'IN' ? n.tag : n.kind}
                    </option>
                  ))}
              </select>
            </label>
          ))}
          {['TON', 'TOF', 'CTU'].includes(b.kind) && (
            <label>
              {b.kind === 'CTU' ? 'Prag brojila' : 'Trajanje (ms)'}
              <input
                type="number"
                min={b.kind === 'CTU' ? 1 : 0}
                max={600000}
                value={b.preset}
                onChange={(e) => edit(b.id, { preset: Number(e.target.value) })}
              />
            </label>
          )}
          {b.kind === 'MSG' && (
            <label>
              Tekst na TDE-u
              <input
                value={b.message}
                maxLength={80}
                onChange={(e) => edit(b.id, { message: e.target.value })}
              />
            </label>
          )}
        </div>
      )}
    </>
  );
}
