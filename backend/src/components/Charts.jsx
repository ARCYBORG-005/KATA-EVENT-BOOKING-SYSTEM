// Dependency-free chart primitives (SVG + Tailwind) used by the admin dashboard.
import { useState } from 'react';

export const CATEGORY_COLORS_HEX = { concert: '#5B3DF5', conference: '#14122B', sports: '#059669', theatre: '#FFB627' };
export const compact = (n) => new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 }).format(n);

/** White card wrapper with a title row. */
export function Panel({ title, subtitle, action, className = '', children }) {
  return (
    <section className={`rounded-3xl bg-white p-6 shadow-sm ring-1 ring-ink/5 ${className}`}>
      <div className="mb-5 flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-extrabold">{title}</h2>
          {subtitle && <p className="text-xs text-ink/60">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Headline metric tile. */
export function KpiCard({ label, value, hint, color = '#5B3DF5' }) {
  return (
    <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-ink/5">
      <div className="flex items-center gap-2">
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
        <p className="text-xs font-bold uppercase tracking-wide text-ink/60">{label}</p>
      </div>
      <p className="mt-2 font-display text-3xl font-extrabold">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink/60">{hint}</p>}
    </div>
  );
}

/** Time-series area chart. data: [{ label, value }].
 *  Interactive: hovering a point shows a tooltip + guide line; clicking a point pins it. */
export function AreaChart({ data, format = String, color = '#5B3DF5', ariaLabel }) {
  const W = 640, H = 230, P = { t: 12, r: 12, b: 28, l: 52 };
  const max = Math.max(1, ...data.map((d) => d.value));
  const x = (i) => P.l + (data.length < 2 ? 0 : (i * (W - P.l - P.r)) / (data.length - 1));
  const y = (v) => P.t + (1 - v / max) * (H - P.t - P.b);
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d.value).toFixed(1)}`).join(' ');
  const area = `${line} L${x(data.length - 1)},${H - P.b} L${x(0)},${H - P.b} Z`;
  const labelAt = [0, Math.floor((data.length - 1) / 2), data.length - 1];
  const [hover, setHover] = useState(null);
  const [selected, setSelected] = useState(null);
  const active = selected ?? hover;
  const guideX = active != null ? x(active) : null;

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={ariaLabel} onMouseLeave={() => setHover(null)}>
        <defs>
          <linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={color} stopOpacity="0.28" />
            <stop offset="1" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <g key={t}>
            <line x1={P.l} x2={W - P.r} y1={y(max * t)} y2={y(max * t)} stroke="#14122B" strokeOpacity="0.08" />
            <text x={P.l - 8} y={y(max * t) + 4} textAnchor="end" fontSize="11" fill="#14122B" fillOpacity="0.55">{format(max * t)}</text>
          </g>
        ))}
        <path d={area} fill="url(#areaFill)" />
        <path d={line} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {data.map((d, i) => (
          <circle key={d.label} cx={x(i)} cy={y(d.value)} r={active === i ? 5 : 3.5}
            fill="#fff" stroke={color} strokeWidth={active === i ? 3 : 2}
            style={{ cursor: 'pointer' }}
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
            onClick={() => setSelected(selected === i ? null : i)}>
            <title>{`${d.label}: ${format(d.value)}`}</title>
          </circle>
        ))}
        {guideX != null && (
          <line x1={guideX} x2={guideX} y1={P.t} y2={H - P.b} stroke={color} strokeOpacity="0.35" strokeDasharray="4 4" />
        )}
        {labelAt.map((i) => (
          <text key={i} x={x(i)} y={H - 8} textAnchor={i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle'} fontSize="11" fill="#14122B" fillOpacity="0.55">
            {data[i]?.label}
          </text>
        ))}
      </svg>
      {hover != null && data[hover] && (
        <div className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-xl bg-ink/90 px-3 py-1.5 text-xs text-white shadow-lg"
          style={{ left: `${Math.min(88, Math.max(12, ((x(hover) - P.l) / (W - P.l - P.r)) * 100))}%`, top: `${Math.max(2, Math.min(78, ((y(data[hover].value) - 14) / H) * 100))}%` }}>
          <p className="font-bold">{data[hover].label}</p>
          <p>{format(data[hover].value)}</p>
        </div>
      )}
    </div>
  );
}

/** Ranked horizontal bars. items: [{ key, label, value, sub?, color? }]. */
export function HBars({ items, format = String, empty = 'No data yet' }) {
  if (!items.length) return <p className="text-sm text-ink/60">{empty}</p>;
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="space-y-4">
      {items.map((i) => (
        <li key={i.key ?? i.label}>
          <div className="flex justify-between gap-3 text-sm">
            <span className="truncate font-bold">{i.label}</span>
            <span className="shrink-0 font-bold">{format(i.value)}</span>
          </div>
          <div className="mt-1.5 h-2.5 rounded-full bg-ink/10">
            <div className="h-full rounded-full transition-all" style={{ width: `${(i.value / max) * 100}%`, background: i.color || '#5B3DF5' }} />
          </div>
          {i.sub && <p className="mt-1 text-xs text-ink/60">{i.sub}</p>}
        </li>
      ))}
    </ul>
  );
}

/** Donut with centre label and legend.
 *  Interactive: hovering/clicking a segment or a legend row highlights it and updates the centre. */
export function Donut({ segments, centerValue, centerLabel }) {
  const R = 52, C = 2 * Math.PI * R;
  const total = segments.reduce((s, x) => s + x.value, 0);
  const [hover, setHover] = useState(null);
  const [selected, setSelected] = useState(null);
  const active = selected ?? hover;
  const activeSeg = segments.find((s) => s.label === active) || null;
  let offset = 0;

  return (
    <div className="flex flex-wrap items-center gap-6">
      <div className="relative h-40 w-40 shrink-0">
        <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90" role="img"
             aria-label={segments.map((s) => `${s.label} ${s.value}`).join(', ')}
             onMouseLeave={() => setHover(null)}>
          <circle cx="70" cy="70" r={R} fill="none" stroke="#14122B" strokeOpacity="0.08" strokeWidth="18" />
          {total > 0 && segments.map((s) => {
            const len = (s.value / total) * C;
            const el = <circle key={s.label} cx="70" cy="70" r={R} fill="none" stroke={s.color} strokeWidth={active === s.label ? 24 : 18}
              strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-offset}
              style={{ cursor: 'pointer', transition: 'stroke-width 0.15s ease' }}
              onMouseEnter={() => setHover(s.label)}
              onMouseLeave={() => setHover(null)}
              onClick={() => setSelected(selected === s.label ? null : s.label)}>
              <title>{`${s.label}: ${s.value}`}</title>
            </circle>;
            offset += len;
            return el;
          })}
        </svg>
        <div className="absolute inset-0 grid place-content-center text-center">
          <p className="font-display text-2xl font-extrabold">{activeSeg ? activeSeg.value : centerValue}</p>
          <p className="text-xs text-ink/60">{activeSeg ? activeSeg.label : centerLabel}</p>
        </div>
      </div>
      <ul className="space-y-2 text-sm">
        {segments.map((s) => (
          <li key={s.label} className="flex items-center gap-2 cursor-pointer"
            onMouseEnter={() => setHover(s.label)}
            onClick={() => setSelected(selected === s.label ? null : s.label)}>
            <span className="h-3 w-3 rounded-full" style={{ background: s.color }} />
            <span className="capitalize">{s.label}</span>
            <span className="font-bold">{s.value}{total > 0 && ` (${Math.round((s.value / total) * 100)}%)`}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
