import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import { fmtDateTime, money } from '../utils';
import { AreaChart, CATEGORY_COLORS_HEX, compact, Donut, HBars, KpiCard, Panel } from './charts';

const METRICS = {
  revenue: { label: 'Revenue', key: 'revenue', format: (v) => money(v), axis: (v) => `₹${compact(v)}` },
  tickets: { label: 'Tickets', key: 'tickets', format: (v) => Math.round(v), axis: (v) => Math.round(v) },
};
const shortDate = (iso) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

/** Admin-only analytics: KPIs, 30-day sales trend, category mix, best / weakest sellers. */
export default function Dashboard({ notify }) {
  const [data, setData] = useState(null);
  const [metric, setMetric] = useState('revenue');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try { setData(await api.analytics()); } catch (err) { notify(err.message, true); }
    finally { setLoading(false); }
  }, [notify]);
  useEffect(() => { load(); }, [load]);

  const view = useMemo(() => {
    if (!data) return null;
    const best = data.events.filter((e) => e.ticketsSold > 0).slice(0, 5); // API already sorts by tickets sold
    // "Needs attention": upcoming events with the weakest sales, soonest first on ties.
    const weakest = data.events.filter((e) => e.upcoming)
      .sort((a, b) => a.ticketsSold - b.ticketsSold || new Date(a.dateTime) - new Date(b.dateTime)).slice(0, 5);
    return { best, weakest };
  }, [data]);

  if (loading && !data) return <p>Loading dashboard…</p>;
  if (!data) return <p className="rounded-3xl bg-white p-8 text-center">Couldn't load analytics. <button className="btn-ghost ml-2" onClick={load}>Retry</button></p>;

  const { kpis, events, byCategory, daily } = data;
  const m = METRICS[metric];
  const peak = daily.reduce((p, d) => (d[m.key] > p[m.key] ? d : p), daily[0]);
  const catColor = (c) => CATEGORY_COLORS_HEX[c] || '#14122B';

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl font-extrabold">Admin dashboard</h1>
          <p className="text-sm text-ink/60">Sales performance across all events. Cancelled bookings are excluded from sales.</p>
        </div>
        <button className="btn-ghost" onClick={load} disabled={loading}>{loading ? 'Refreshing…' : 'Refresh'}</button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <KpiCard label="Revenue" value={money(kpis.revenue)} hint="Confirmed bookings" />
        <KpiCard label="Tickets sold" value={kpis.ticketsSold} color="#C026D3" hint={`${kpis.totalEvents} events total`} />
        <KpiCard label="Bookings" value={kpis.confirmedBookings} color="#059669" hint={`${kpis.totalUsers} registered users`} />
        <KpiCard label="Avg. order" value={money(kpis.averageOrderValue)} color="#FFB627" hint="Per confirmed booking" />
        <KpiCard label="Cancellation rate" value={`${kpis.cancellationRate}%`} color="#DC2626" hint={`${kpis.cancelledBookings} cancelled`} />
        <KpiCard label="Seat occupancy" value={`${kpis.occupancyRate}%`} color="#0EA5E9" hint={`${kpis.upcomingEvents} upcoming events`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel className="lg:col-span-2" title="Sales trend" subtitle={`Last 30 days · peak ${m.format(peak[m.key])} on ${shortDate(peak.date)}`}
          action={
            <div className="flex rounded-full bg-ink/5 p-1" role="group" aria-label="Chart metric">
              {Object.entries(METRICS).map(([id, x]) => (
                <button key={id} aria-pressed={metric === id} onClick={() => setMetric(id)}
                        className={`rounded-full px-3 py-1 text-xs font-bold ${metric === id ? 'bg-ink text-white' : ''}`}>{x.label}</button>
              ))}
            </div>
          }>
          <AreaChart data={daily.map((d) => ({ label: shortDate(d.date), value: d[m.key] }))}
                     format={m.axis} ariaLabel={`${m.label} per day for the last 30 days`} />
        </Panel>

        <Panel title="Booking outcomes" subtitle="Confirmed vs cancelled">
          <Donut centerValue={kpis.confirmedBookings + kpis.cancelledBookings} centerLabel="bookings"
                 segments={[{ label: 'confirmed', value: kpis.confirmedBookings, color: '#059669' },
                            { label: 'cancelled', value: kpis.cancelledBookings, color: '#DC2626' }]} />
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel title="Sales by category" subtitle="Share of tickets sold">
          <Donut centerValue={kpis.ticketsSold} centerLabel="tickets"
                 segments={byCategory.map((c) => ({ label: c.category, value: c.ticketsSold, color: catColor(c.category) }))} />
        </Panel>
        <Panel title="Top sellers" subtitle="Most tickets sold">
          <HBars empty="No sales yet" format={(v) => `${v} tickets`}
                 items={view.best.map((e) => ({ key: e.id, label: e.name, value: e.ticketsSold, color: catColor(e.category), sub: `${money(e.revenue)} · ${e.fillRate}% full` }))} />
        </Panel>
        <Panel title="Needs attention" subtitle="Upcoming events selling the least">
          <HBars empty="No upcoming events" format={(v) => `${v} tickets`}
                 items={view.weakest.map((e) => ({ key: e.id, label: e.name, value: e.ticketsSold, color: '#F59E0B', sub: `${e.fillRate}% full · ${fmtDateTime(e.dateTime)}` }))} />
        </Panel>
      </div>

      <Panel title="Event performance" subtitle="Every event, ranked by tickets sold">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-ink/60">
              <tr><th className="pb-3">Event</th><th className="pb-3">Category</th><th className="pb-3">Date</th>
                  <th className="pb-3 text-right">Sold</th><th className="pb-3 text-right">Revenue</th><th className="pb-3 pl-6">Fill rate</th></tr>
            </thead>
            <tbody className="divide-y divide-ink/5">
              {events.map((e) => (
                <tr key={e.id}>
                  <td className="py-3 pr-3 font-bold">{e.name} <span className="font-normal text-ink/50">#{e.code}</span></td>
                  <td className="py-3 capitalize">{e.category}</td>
                  <td className="py-3">{fmtDateTime(e.dateTime)}{!e.upcoming && <span className="ml-2 text-xs text-ink/50">(past)</span>}</td>
                  <td className="py-3 text-right font-bold">{e.ticketsSold}</td>
                  <td className="py-3 text-right">{money(e.revenue)}</td>
                  <td className="py-3 pl-6">
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-24 rounded-full bg-ink/10"><div className="h-full rounded-full bg-violet" style={{ width: `${e.fillRate}%` }} /></div>
                      <span className="text-xs font-bold">{e.fillRate}%</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </section>
  );
}