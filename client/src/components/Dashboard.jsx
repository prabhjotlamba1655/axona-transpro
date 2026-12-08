import { useEffect, useState } from 'react';
import {
  Truck, TrendingUp, AlertTriangle, IndianRupee,
  Route as RouteIcon, ArrowUpRight, Clock
} from 'lucide-react';
import { apiFetch, fmtINR, fmtNum } from '../utils/format';

export default function Dashboard({ onNavigate }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch('/api/dashboard')
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-8 text-slate-500">Loading executive dashboard...</div>;
  if (!data) return null;

  const { kpis, smart_alerts = [], recent_trips, top_routes } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Executive Dashboard</h1>
          <p className="text-sm text-slate-500">Real-time fleet operations, receivables & profitability overview</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => onNavigate('pnl')}
            className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition cursor-pointer"
          >
            View P&amp;L Reports
          </button>
          <button
            onClick={() => onNavigate('trips')}
            className="px-4 py-2 bg-white border border-slate-300 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50 transition cursor-pointer"
          >
            + Manage Trips
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          title="Net Operating Revenue"
          value={fmtINR(kpis.total_revenue)}
          sub={`${kpis.total_trips} Trips • ${fmtNum(kpis.total_km)} KM`}
          icon={IndianRupee}
          color="indigo"
        />
        <KpiCard
          title="Net Profit (After Maint.)"
          value={fmtINR(kpis.net_profit)}
          sub={`Net Margin: ${kpis.margin_pct}%`}
          icon={TrendingUp}
          color={kpis.net_profit >= 0 ? 'emerald' : 'rose'}
        />
        <KpiCard
          title="Pending Receivables"
          value={fmtINR(kpis.pending_receivables)}
          sub="Outstanding from billing parties"
          icon={Clock}
          color="amber"
        />
        <KpiCard
          title="Active Fleet & Trips"
          value={`${kpis.active_trips} In-Transit`}
          sub={`${kpis.own_vehicles} Own • ${kpis.market_vehicles} Market Vehicles`}
          icon={Truck}
          color="slate"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Top Profitable Routes */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-slate-900 flex items-center gap-2">
              <RouteIcon className="w-4 h-4 text-indigo-600" />
              Top Routes by Profit
            </h2>
            <button onClick={() => onNavigate('pnl')} className="text-xs text-indigo-600 hover:underline flex items-center gap-0.5 cursor-pointer">
              All Routes <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
          <div className="space-y-3">
            {top_routes.map((r, i) => (
              <div key={i} className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-100">
                <div>
                  <div className="text-sm font-medium text-slate-900">{r.route}</div>
                  <div className="text-xs text-slate-500">{r.trips} trip(s) • Rev {fmtINR(r.revenue)}</div>
                </div>
                <div className={`text-sm font-semibold tabular-nums ${r.profit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {fmtINR(r.profit)}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Smart Alerts Center */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-slate-900 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              Smart Alerts Center ({smart_alerts.length})
            </h2>
            <span className="text-xs text-slate-500">Docs • e-Challans • PODs • Overdue Bills • Stock</span>
          </div>
          {smart_alerts.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">All compliance, receivables, and fleet checks are clear.</p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {smart_alerts.map((a, idx) => (
                <div
                  key={idx}
                  onClick={() => onNavigate(a.target)}
                  className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-100 bg-slate-50 hover:bg-indigo-50/40 cursor-pointer transition"
                >
                  <div className="flex items-start gap-3">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 mt-0.5 ${
                      a.severity === 'CRITICAL' ? 'bg-rose-100 text-rose-700' :
                      a.severity === 'WARNING' ? 'bg-amber-100 text-amber-800' :
                      'bg-blue-100 text-blue-700'
                    }`}>
                      {a.category}
                    </span>
                    <div>
                      <div className="text-sm font-medium text-slate-900">{a.title}</div>
                      <div className="text-xs text-slate-500">{a.detail}</div>
                    </div>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-slate-400 shrink-0" />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Trips */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-slate-900">Recent Trips &amp; Margin</h2>
          <button onClick={() => onNavigate('trips')} className="text-xs text-indigo-600 hover:underline flex items-center gap-0.5 cursor-pointer">
            View All Trips <ArrowUpRight className="w-3 h-3" />
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="py-2 pr-3">Trip No</th>
                <th className="py-2 pr-3">Date</th>
                <th className="py-2 pr-3">Vehicle</th>
                <th className="py-2 pr-3">Route</th>
                <th className="py-2 pr-3">Billing Party</th>
                <th className="py-2 pr-3 text-right">Net Revenue</th>
                <th className="py-2 pr-3 text-right">Net Profit</th>
                <th className="py-2 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recent_trips.map(t => (
                <tr key={t.id} className="hover:bg-slate-50">
                  <td className="py-2.5 pr-3 font-medium text-indigo-600">{t.trip_no}</td>
                  <td className="py-2.5 pr-3 tabular-nums text-slate-600">{t.trip_date}</td>
                  <td className="py-2.5 pr-3">
                    <span className="font-medium text-slate-800">{t.veh_no}</span>
                    <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">{t.ownership}</span>
                  </td>
                  <td className="py-2.5 pr-3">{t.origin} → {t.destination}</td>
                  <td className="py-2.5 pr-3 text-slate-700">{t.party_name}</td>
                  <td className="py-2.5 pr-3 text-right tabular-nums">{fmtINR(t.net_revenue)}</td>
                  <td className={`py-2.5 pr-3 text-right font-semibold tabular-nums ${t.net_profit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {fmtINR(t.net_profit)}
                  </td>
                  <td className="py-2.5 text-right">
                    <StatusBadge status={t.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function KpiCard({ title, value, sub, icon: Icon, color }) {
  const colors = {
    indigo: 'bg-indigo-50 text-indigo-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    rose: 'bg-rose-50 text-rose-600',
    amber: 'bg-amber-50 text-amber-600',
    slate: 'bg-slate-100 text-slate-700'
  };
  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 flex items-start justify-between">
      <div>
        <p className="text-xs font-medium uppercase tracking-wider text-slate-500">{title}</p>
        <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{value}</p>
        <p className="text-xs text-slate-500 mt-1">{sub}</p>
      </div>
      <div className={`p-2.5 rounded-lg ${colors[color] || colors.slate}`}>
        <Icon className="w-5 h-5" />
      </div>
    </div>
  );
}

export function StatusBadge({ status }) {
  const map = {
    SETTLED: 'bg-emerald-100 text-emerald-700',
    BILLED: 'bg-blue-100 text-blue-700',
    COMPLETED: 'bg-indigo-100 text-indigo-700',
    IN_TRANSIT: 'bg-amber-100 text-amber-800'
  };
  return (
    <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${map[status] || 'bg-slate-100 text-slate-700'}`}>
      {status}
    </span>
  );
}
