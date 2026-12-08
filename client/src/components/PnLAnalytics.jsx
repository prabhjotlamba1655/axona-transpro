import { useEffect, useState } from 'react';
import { Download, Filter, TrendingUp, Truck, Users, Route as RouteIcon, FileSpreadsheet, Clock, X } from 'lucide-react';
import { apiFetch, fmtINR, fmtNum, exportExcel } from '../utils/format';

const TABS = [
  { id: 'trips', label: 'Trip-wise P&L', icon: TrendingUp },
  { id: 'vehicles', label: 'Vehicle-wise P&L', icon: Truck },
  { id: 'clients', label: 'Client-wise P&L', icon: Users },
  { id: 'routes', label: 'Route-wise P&L', icon: RouteIcon },
  { id: 'balance', label: 'Balance Sheet & P&L', icon: FileSpreadsheet },
  { id: 'ageing', label: 'Receivables & Payables Ageing', icon: Clock }
];

export default function PnLAnalytics() {
  const [tab, setTab] = useState('trips');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [ownership, setOwnership] = useState('');
  const [search, setSearch] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  const loadData = () => {
    setLoading(true);
    setData(null);
    const params = new URLSearchParams();
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    if (tab === 'trips' && ownership) params.set('ownership', ownership);

    const endpoint =
      tab === 'balance'
        ? `/api/reports/balance-sheet?${params.toString()}`
        : tab === 'ageing'
          ? '/api/reports/ageing'
          : `/api/reports/pnl/${tab}?${params.toString()}`;

    apiFetch(endpoint)
      .then(setData)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, [tab, from, to, ownership]);

  const filterItems = (items = []) => {
    if (!search.trim()) return items;
    const q = search.toLowerCase();
    return items.filter(item =>
      Object.values(item).some(v => v && String(v).toLowerCase().includes(q))
    );
  };

  const handleExport = async () => {
    const dateStr = new Date().toISOString().slice(0, 10);
    const fmtD = (d) => d ? new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '';
    const durText = from || to ? `${from ? fmtD(from) : 'Beginning'} to ${to ? fmtD(to) : 'Today'}` : 'All Time';
    const extraFilters = [
      tab === 'trips' && ownership ? `Ownership: ${ownership}` : '',
      search ? `Filter: "${search}"` : ''
    ].filter(Boolean).join(' • ');
    const periodLabel = `Selected Duration: ${durText}${extraFilters ? `  |  ${extraFilters}` : ''}  |  Generated: ${fmtD(dateStr)}`;

    if (tab === 'balance' && data?.income) {
      await exportExcel({
        filename: `balance-sheet-pnl-${dateStr}.xlsx`,
        title: 'TransSoft Pro — Company Profit & Loss & Balance Sheet',
        subtitle: periodLabel,
        columns: [
          { header: 'Section', key: 'Section', type: 'text' },
          { header: 'Particulars', key: 'Item', type: 'text' },
          { header: 'Amount (₹)', key: 'Amount', type: 'currency', profitColor: true }
        ],
        rows: [
          { Section: 'Operating Income', Item: 'Outbound Freight', Amount: data.income.outbound_freight },
          { Section: 'Operating Income', Item: 'Return Trip Freight', Amount: data.income.return_freight },
          { Section: 'Operating Income', Item: 'Holding / Detention', Amount: data.income.holding },
          { Section: 'Operating Income', Item: 'Less: Shortage & Deductions', Amount: -data.income.less_shortage_deduction },
          { Section: 'Operating Income', Item: 'Net Operating Revenue', Amount: data.income.net_operating_revenue, _highlight: true },
          { Section: 'Direct Costs', Item: 'Trip Fuel / Diesel', Amount: data.direct_costs.fuel_cost },
          { Section: 'Direct Costs', Item: 'Toll, Border & Trip Expenses', Amount: data.direct_costs.trip_expenses },
          { Section: 'Direct Costs', Item: 'Market Vehicle Hire Charges', Amount: data.direct_costs.market_vehicle_hire },
          { Section: 'Profit Summary', Item: 'Gross Profit', Amount: data.gross_profit, _highlight: true },
          { Section: 'Indirect Overhead', Item: 'Vehicle Maintenance & Repairs', Amount: data.indirect_expenses.vehicle_maintenance },
          { Section: 'Indirect Overhead', Item: 'Office & Non-Trip Expenses', Amount: data.indirect_expenses.office_and_non_trip_exp },
          { Section: 'Profit Summary', Item: 'NET PROFIT / (LOSS)', Amount: data.net_profit, _highlight: true },
          { Section: 'Balance Sheet', Item: 'Party Receivables (Pending Bills)', Amount: data.balance_sheet_items.party_receivables },
          { Section: 'Balance Sheet', Item: 'Maintenance Bills Payable', Amount: data.balance_sheet_items.maintenance_payable },
          { Section: 'Balance Sheet', Item: 'Tyre Inventory Purchased', Amount: data.balance_sheet_items.tyre_inventory_purchased }
        ]
      });
    } else if (tab === 'ageing' && data?.receivables) {
      const rows = [
        ...data.receivables.map(r => ({ Type: 'RECEIVABLE', Party: r.name, b0_30: r.b0_30, b31_60: r.b31_60, b61_90: r.b61_90, b90_plus: r.b90_plus, total: r.total })),
        ...data.payables.map(p => ({ Type: 'PAYABLE', Party: p.name, b0_30: p.b0_30, b31_60: p.b31_60, b61_90: p.b61_90, b90_plus: p.b90_plus, total: p.total }))
      ];
      await exportExcel({
        filename: `ageing-report-${dateStr}.xlsx`,
        title: 'TransSoft Pro — Receivables & Payables Ageing Report',
        subtitle: periodLabel,
        columns: [
          { header: 'Type', key: 'Type', type: 'text' },
          { header: 'Party / Transporter', key: 'Party', type: 'text' },
          { header: '0–30 Days (₹)', key: 'b0_30', type: 'currency' },
          { header: '31–60 Days (₹)', key: 'b31_60', type: 'currency' },
          { header: '61–90 Days (₹)', key: 'b61_90', type: 'currency' },
          { header: '90+ Days (₹)', key: 'b90_plus', type: 'currency' },
          { header: 'Total Pending (₹)', key: 'total', type: 'currency' }
        ],
        rows
      });
    } else if (tab === 'trips' && data?.items?.length) {
      const rows = filterItems(data.items);
      await exportExcel({
        filename: `trip-wise-pnl-${dateStr}.xlsx`,
        title: 'TransSoft Pro — Trip-wise Profit & Loss Report',
        subtitle: periodLabel,
        columns: [
          { header: 'Trip No', key: 'trip_no', type: 'text' },
          { header: 'Date', key: 'trip_date', type: 'text' },
          { header: 'Vehicle No', key: 'veh_no', type: 'text' },
          { header: 'Ownership', key: 'ownership', type: 'text' },
          { header: 'Client / Party', key: 'party_name', type: 'text' },
          { header: 'Route', key: 'route', type: 'text' },
          { header: 'KM', key: 'trip_km', type: 'number' },
          { header: 'Net Revenue (₹)', key: 'net_revenue', type: 'currency' },
          { header: 'Fuel Cost (₹)', key: 'fuel_amt', type: 'currency' },
          { header: 'Trip Exp (₹)', key: 'trip_exp_amt', type: 'currency' },
          { header: 'Market Rent (₹)', key: 'market_veh_rent', type: 'currency' },
          { header: 'Net Profit (₹)', key: 'net_profit', type: 'currency', profitColor: true },
          { header: 'Margin %', key: 'margin_pct', type: 'percent' }
        ],
        rows,
        totalsRow: {
          trip_no: 'TOTAL',
          trip_km: data.summary.total_km,
          net_revenue: data.summary.net_revenue,
          fuel_amt: data.summary.fuel_amt,
          trip_exp_amt: data.summary.trip_exp_amt,
          market_veh_rent: data.summary.market_veh_rent,
          net_profit: data.summary.net_profit,
          margin_pct: data.summary.margin_pct
        }
      });
    } else if (tab === 'vehicles' && data?.items?.length) {
      const rows = filterItems(data.items);
      await exportExcel({
        filename: `vehicle-wise-pnl-${dateStr}.xlsx`,
        title: 'TransSoft Pro — Vehicle-wise Profit & Loss Report',
        subtitle: periodLabel,
        columns: [
          { header: 'Vehicle No', key: 'veh_no', type: 'text' },
          { header: 'Vehicle Type', key: 'veh_type', type: 'text' },
          { header: 'Ownership', key: 'ownership', type: 'text' },
          { header: 'Trips', key: 'trip_count', type: 'number' },
          { header: 'Total KM', key: 'total_km', type: 'number' },
          { header: 'Avg KM/L', key: 'km_avg', type: 'number' },
          { header: 'Net Revenue (₹)', key: 'net_revenue', type: 'currency' },
          { header: 'Fuel Cost (₹)', key: 'fuel_amt', type: 'currency' },
          { header: 'Trip Exp (₹)', key: 'trip_exp_amt', type: 'currency' },
          { header: 'Maint. Cost (₹)', key: 'maint_cost', type: 'currency' },
          { header: 'Market Rent (₹)', key: 'market_veh_rent', type: 'currency' },
          { header: 'Net Profit (₹)', key: 'net_profit', type: 'currency', profitColor: true },
          { header: 'Margin %', key: 'margin_pct', type: 'percent' }
        ],
        rows,
        totalsRow: {
          veh_no: 'TOTAL',
          total_km: data.summary.total_km,
          net_revenue: data.summary.net_revenue,
          maint_cost: data.summary.maint_cost,
          net_profit: data.summary.net_profit,
          margin_pct: data.summary.margin_pct
        }
      });
    } else if (tab === 'clients' && data?.items?.length) {
      const rows = filterItems(data.items);
      await exportExcel({
        filename: `client-wise-pnl-${dateStr}.xlsx`,
        title: 'TransSoft Pro — Client-wise Profit & Loss Report',
        subtitle: periodLabel,
        columns: [
          { header: 'Client / Billing Party', key: 'party_name', type: 'text' },
          { header: 'City', key: 'city', type: 'text' },
          { header: 'Trips', key: 'trip_count', type: 'number' },
          { header: 'Load (MT)', key: 'total_wt', type: 'number' },
          { header: 'Net Billed (₹)', key: 'net_revenue', type: 'currency' },
          { header: 'Received (₹)', key: 'total_received', type: 'currency' },
          { header: 'Pending (₹)', key: 'pending_amt', type: 'currency' },
          { header: 'Direct Cost (₹)', key: 'direct_cost', type: 'currency' },
          { header: 'Net Profit (₹)', key: 'net_profit', type: 'currency', profitColor: true },
          { header: 'Margin %', key: 'margin_pct', type: 'percent' }
        ],
        rows,
        totalsRow: {
          party_name: 'TOTAL',
          net_revenue: data.summary.net_revenue,
          total_received: data.summary.total_received,
          pending_amt: data.summary.pending_amt,
          direct_cost: data.summary.direct_cost,
          net_profit: data.summary.net_profit,
          margin_pct: data.summary.margin_pct
        }
      });
    } else if (tab === 'routes' && data?.items?.length) {
      const rows = filterItems(data.items);
      await exportExcel({
        filename: `route-wise-pnl-${dateStr}.xlsx`,
        title: 'TransSoft Pro — Route-wise Profit & Loss Report',
        subtitle: periodLabel,
        columns: [
          { header: 'Corridor (Origin → Destination)', key: 'route', type: 'text' },
          { header: 'Trips', key: 'trip_count', type: 'number' },
          { header: 'Avg KM', key: 'avg_km', type: 'number' },
          { header: 'Avg Revenue (₹)', key: 'avg_revenue', type: 'currency' },
          { header: 'Total Revenue (₹)', key: 'net_revenue', type: 'currency' },
          { header: 'Direct Cost (₹)', key: 'direct_cost', type: 'currency' },
          { header: 'Avg Profit/Trip (₹)', key: 'avg_profit', type: 'currency' },
          { header: 'Total Profit (₹)', key: 'net_profit', type: 'currency', profitColor: true },
          { header: 'Margin %', key: 'margin_pct', type: 'percent' }
        ],
        rows,
        totalsRow: {
          route: 'TOTAL',
          trip_count: data.summary.trips,
          net_revenue: data.summary.net_revenue,
          direct_cost: data.summary.direct_cost,
          net_profit: data.summary.net_profit,
          margin_pct: data.summary.margin_pct
        }
      });
    }
  };

  const canExport =
    (tab === 'balance' && data?.income) ||
    (tab === 'ageing' && (data?.receivables?.length > 0 || data?.payables?.length > 0)) ||
    (data?.items?.length > 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Profit &amp; Loss Analytics</h1>
          <p className="text-sm text-slate-500">
            Granular profitability across Trips, Vehicles, Clients, Routes &amp; Company Balance Sheet
          </p>
        </div>
        {canExport && (
          <button
            onClick={handleExport}
            className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-300 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Export Excel (.xlsx)
          </button>
        )}
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {TABS.map(t => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => { setData(null); setLoading(true); setTab(t.id); setSearch(''); }}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition cursor-pointer ${
                active
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-wrap items-end gap-4">
        <div className="flex items-center gap-2 text-sm font-medium text-slate-600">
          <Filter className="w-4 h-4" /> Period &amp; Filters:
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">From Date</label>
          <input type="date" value={from} onChange={e => setFrom(e.target.value)} className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm" />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">To Date</label>
          <input type="date" value={to} onChange={e => setTo(e.target.value)} className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm" />
        </div>
        <div className="flex flex-wrap gap-1.5 pb-0.5">
          <button
            type="button"
            onClick={() => { setFrom('2026-12-01'); setTo('2026-12-31'); }}
            className="px-2.5 py-1.5 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md cursor-pointer"
          >
            Dec 2026
          </button>
          <button
            type="button"
            onClick={() => { setFrom('2026-11-01'); setTo('2026-11-30'); }}
            className="px-2.5 py-1.5 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md cursor-pointer"
          >
            Nov 2026
          </button>
          <button
            type="button"
            onClick={() => { setFrom('2026-04-01'); setTo('2027-03-31'); }}
            className="px-2.5 py-1.5 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md cursor-pointer"
          >
            FY 26-27
          </button>
        </div>
        {tab === 'trips' && (
          <div>
            <label className="block text-xs text-slate-500 mb-1">Ownership</label>
            <select value={ownership} onChange={e => setOwnership(e.target.value)} className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm bg-white">
              <option value="">All Vehicles</option>
              <option value="OWN">Own Fleet</option>
              <option value="MARKET">Market Vehicles</option>
            </select>
          </div>
        )}
        {tab !== 'balance' && (
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs text-slate-500 mb-1">Search</label>
            <input
              type="text"
              placeholder="Filter by trip, vehicle, client, route..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-sm"
            />
          </div>
        )}
        {(from || to || ownership || search) && (
          <button
            onClick={() => { setFrom(''); setTo(''); setOwnership(''); setSearch(''); }}
            className="px-3 py-1.5 text-sm text-slate-600 hover:text-slate-900 underline cursor-pointer"
          >
            All Time (Reset)
          </button>
        )}
      </div>

      {loading || !data ? (
        <div className="p-8 text-center text-slate-500">Calculating P&amp;L report...</div>
      ) : (
        <>
          {tab === 'trips' && data.summary && <TripPnLView summary={data.summary} items={filterItems(data.items)} />}
          {tab === 'vehicles' && data.summary && <VehiclePnLView summary={data.summary} items={filterItems(data.items)} />}
          {tab === 'clients' && data.summary && <ClientPnLView summary={data.summary} items={filterItems(data.items)} />}
          {tab === 'routes' && data.summary && <RoutePnLView summary={data.summary} items={filterItems(data.items)} />}
          {tab === 'balance' && data.income && <BalanceSheetView data={data} />}
          {tab === 'ageing' && data.receivables && <AgeingView data={data} />}
        </>
      )}
    </div>
  );
}

function SummaryStrip({ cards }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {cards.map((c, i) => (
        <div key={i} className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs uppercase font-medium text-slate-500">{c.label}</div>
          <div className={`text-xl font-bold mt-1 tabular-nums ${c.tone || 'text-slate-900'}`}>{c.value}</div>
        </div>
      ))}
    </div>
  );
}

function ProfitCell({ value, margin }) {
  const pos = value >= 0;
  return (
    <td className={`py-3 px-3 text-right font-semibold tabular-nums ${pos ? 'text-emerald-600' : 'text-rose-600'}`}>
      {fmtINR(value)}
      {margin !== undefined && (
        <span className={`ml-1.5 text-[11px] px-1.5 py-0.5 rounded ${pos ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
          {margin}%
        </span>
      )}
    </td>
  );
}

function TripPnLView({ summary, items }) {
  const [selected, setSelected] = useState(null);
  const [extra, setExtra] = useState(null);

  const openTrip = (r) => {
    setSelected(r);
    setExtra(null);
    apiFetch(`/api/trips/${r.id}`).then(setExtra);
  };

  return (
    <div className="space-y-4">
      <SummaryStrip
        cards={[
          { label: 'Total Trips', value: `${summary.trips} (${fmtNum(summary.total_km)} KM)` },
          { label: 'Net Operating Revenue', value: fmtINR(summary.net_revenue) },
          { label: 'Direct Trip Costs', value: fmtINR(summary.direct_cost) },
          {
            label: 'Net Trip Profit',
            value: `${fmtINR(summary.net_profit)} (${summary.margin_pct}%)`,
            tone: summary.net_profit >= 0 ? 'text-emerald-600' : 'text-rose-600'
          }
        ]}
      />
      <div className="text-xs text-slate-500">Tip: Click any trip row to view its complete itemized Profit &amp; Loss statement.</div>
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="py-3 px-3">Trip / Date</th>
              <th className="py-3 px-3">Vehicle</th>
              <th className="py-3 px-3">Client &amp; Route</th>
              <th className="py-3 px-3 text-right">KM</th>
              <th className="py-3 px-3 text-right">Net Revenue</th>
              <th className="py-3 px-3 text-right">Fuel Cost</th>
              <th className="py-3 px-3 text-right">Trip Exp</th>
              <th className="py-3 px-3 text-right">Mkt Rent</th>
              <th className="py-3 px-3 text-right">Net Profit &amp; %</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map(r => (
              <tr key={r.id} onClick={() => openTrip(r)} className="hover:bg-indigo-50/40 cursor-pointer transition">
                <td className="py-3 px-3">
                  <div className="font-semibold text-indigo-600 hover:underline">{r.trip_no}</div>
                  <div className="text-xs text-slate-500">{r.trip_date}</div>
                </td>
                <td className="py-3 px-3">
                  <div className="font-medium text-slate-900">{r.veh_no}</div>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">{r.ownership}</span>
                </td>
                <td className="py-3 px-3">
                  <div className="font-medium text-slate-800">{r.party_name}</div>
                  <div className="text-xs text-slate-500">
                    {r.route}
                    {r.ret_freight > 0 && <span className="ml-1 text-indigo-600">(+Return)</span>}
                    {r.drop_count > 0 && <span className="ml-1 text-emerald-700">(+{r.drop_count} Drop{r.drop_count > 1 ? 's' : ''})</span>}
                  </div>
                </td>
                <td className="py-3 px-3 text-right tabular-nums">{fmtNum(r.trip_km)}</td>
                <td className="py-3 px-3 text-right font-medium tabular-nums">{fmtINR(r.net_revenue)}</td>
                <td className="py-3 px-3 text-right tabular-nums text-slate-600">{fmtINR(r.fuel_amt)}</td>
                <td className="py-3 px-3 text-right tabular-nums text-slate-600">{fmtINR(r.trip_exp_amt)}</td>
                <td className="py-3 px-3 text-right tabular-nums text-slate-600">{fmtINR(r.market_veh_rent)}</td>
                <ProfitCell value={r.net_profit} margin={r.margin_pct} />
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4" onClick={() => setSelected(null)}>
          <div className="bg-white rounded-xl shadow-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-5 border-b border-slate-200">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Complete Trip P&amp;L — {selected.trip_no}</h2>
                <p className="text-xs text-slate-500">
                  {selected.trip_date} • {selected.veh_no} ({selected.ownership}) • {selected.party_name} • {selected.route}
                </p>
              </div>
              <button onClick={() => setSelected(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>

            <div className="p-5 space-y-5 text-sm">
              {/* Efficiency Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <div className="text-[11px] uppercase text-slate-500">Distance &amp; Fuel</div>
                  <div className="font-semibold text-slate-900 mt-0.5 tabular-nums">{fmtNum(selected.trip_km)} KM • {selected.fuel_ltr || 0} L</div>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <div className="text-[11px] uppercase text-slate-500">Fuel Avg</div>
                  <div className="font-semibold text-slate-900 mt-0.5 tabular-nums">{selected.km_avg > 0 ? `${selected.km_avg} KM/L` : '—'}</div>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <div className="text-[11px] uppercase text-slate-500">Revenue / KM</div>
                  <div className="font-semibold text-slate-900 mt-0.5 tabular-nums">{fmtINR(selected.rev_per_km)}</div>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <div className="text-[11px] uppercase text-slate-500">Cost / KM</div>
                  <div className="font-semibold text-slate-900 mt-0.5 tabular-nums">{fmtINR(selected.cost_per_km)}</div>
                </div>
              </div>

              {/* Revenue & Cost Breakdown */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="border border-slate-200 rounded-xl p-4 space-y-1.5">
                  <h3 className="text-xs font-semibold uppercase text-slate-500 mb-2">Revenue Breakdown</h3>
                  <Row label="Outbound Freight" val={selected.freight_amt} />
                  <Row label="Multi-Drop Dealer Freight" val={selected.drop_freight || 0} />
                  <Row label="Return Trip Freight" val={selected.ret_freight} />
                  <Row label="Holding / Detention" val={selected.total_holding} />
                  <Row label="Less: Shortage" val={-selected.total_shortage} negative={selected.total_shortage > 0} />
                  <Row label="Less: Deductions" val={-selected.total_deduction} negative={selected.total_deduction > 0} />
                  <Row label="Net Trip Revenue" val={selected.net_revenue} bold border />
                  <div className="pt-2 text-xs flex justify-between text-slate-500">
                    <span>Received: {fmtINR(selected.total_received)}</span>
                    <span className="text-amber-700 font-medium">Pending: {fmtINR(selected.pending_amt)}</span>
                  </div>
                </div>

                <div className="border border-slate-200 rounded-xl p-4 space-y-1.5">
                  <h3 className="text-xs font-semibold uppercase text-slate-500 mb-2">Direct Cost Breakdown</h3>
                  <Row label="Fuel / Diesel Cost" val={selected.fuel_amt} />
                  <Row label="Trip Expenses (Toll, Border, Fix)" val={selected.trip_exp_amt} />
                  <Row label="Market Vehicle Rent" val={selected.market_veh_rent} />
                  <Row label="Total Direct Cost" val={selected.direct_cost} bold border />
                  <div className="pt-2">
                    <Row
                      label={`Net Trip Profit (${selected.margin_pct}%)`}
                      val={selected.net_profit}
                      bold
                      large
                      border
                      highlight={selected.net_profit >= 0}
                    />
                  </div>
                </div>
              </div>

              {/* Itemized Return Loads, Multi-Drops & Expenses */}
              {extra && (extra.drops?.length > 0 || extra.return_trips?.length > 0 || extra.expenses?.length > 0) && (
                <div className="space-y-4">
                  {extra.drops?.length > 0 && (
                    <div>
                      <h3 className="text-xs font-semibold uppercase text-slate-500 mb-2">Multi-Drop / Additional Dealer LRs</h3>
                      <div className="border border-slate-200 rounded-lg overflow-hidden">
                        <table className="w-full text-xs">
                          <thead className="bg-slate-50 text-slate-500 uppercase">
                            <tr>
                              <th className="py-2 px-3 text-left">Drop #</th>
                              <th className="py-2 px-3 text-left">Dealer / Party</th>
                              <th className="py-2 px-3 text-left">Destination</th>
                              <th className="py-2 px-3 text-left">LR No</th>
                              <th className="py-2 px-3 text-right">Wt (MT)</th>
                              <th className="py-2 px-3 text-right">Freight</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            <tr className="bg-indigo-50/40">
                              <td className="py-2 px-3 font-medium text-indigo-700">Drop #1 (Primary)</td>
                              <td className="py-2 px-3 font-medium">{selected.party_name}</td>
                              <td className="py-2 px-3">{selected.destination}</td>
                              <td className="py-2 px-3 font-mono">{selected.lr_no || '—'}</td>
                              <td className="py-2 px-3 text-right tabular-nums">{selected.load_wt}</td>
                              <td className="py-2 px-3 text-right tabular-nums font-medium">{fmtINR(selected.freight_amt)}</td>
                            </tr>
                            {extra.drops.map(d => (
                              <tr key={d.id}>
                                <td className="py-2 px-3">Drop #{d.drop_no}</td>
                                <td className="py-2 px-3">{d.party_name}</td>
                                <td className="py-2 px-3">{d.destination}</td>
                                <td className="py-2 px-3 font-mono">{d.lr_no || '—'}</td>
                                <td className="py-2 px-3 text-right tabular-nums">{d.load_wt}</td>
                                <td className="py-2 px-3 text-right tabular-nums font-medium">{fmtINR(d.freight_amt)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                  {extra.return_trips?.length > 0 && (
                    <div>
                      <h3 className="text-xs font-semibold uppercase text-slate-500 mb-2">Return Trip Details</h3>
                      <div className="border border-slate-200 rounded-lg overflow-hidden">
                        <table className="w-full text-xs">
                          <thead className="bg-slate-50 text-slate-500 uppercase">
                            <tr>
                              <th className="py-2 px-3 text-left">Date</th>
                              <th className="py-2 px-3 text-left">Route</th>
                              <th className="py-2 px-3 text-left">Party</th>
                              <th className="py-2 px-3 text-right">Freight</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {extra.return_trips.map(rt => (
                              <tr key={rt.id}>
                                <td className="py-2 px-3">{rt.trip_date}</td>
                                <td className="py-2 px-3">{rt.origin} → {rt.destination}</td>
                                <td className="py-2 px-3">{rt.party_name}</td>
                                <td className="py-2 px-3 text-right tabular-nums font-medium">{fmtINR(rt.freight_amt)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {extra.expenses?.length > 0 && (
                    <div>
                      <h3 className="text-xs font-semibold uppercase text-slate-500 mb-2">Itemized Trip Expenses</h3>
                      <div className="border border-slate-200 rounded-lg overflow-hidden">
                        <table className="w-full text-xs">
                          <thead className="bg-slate-50 text-slate-500 uppercase">
                            <tr>
                              <th className="py-2 px-3 text-left">Date</th>
                              <th className="py-2 px-3 text-left">Category</th>
                              <th className="py-2 px-3 text-left">Mode</th>
                              <th className="py-2 px-3 text-left">Remark</th>
                              <th className="py-2 px-3 text-right">Amount</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {extra.expenses.map(ex => (
                              <tr key={ex.id}>
                                <td className="py-2 px-3">{ex.exp_date}</td>
                                <td className="py-2 px-3 font-medium">{ex.category_name}</td>
                                <td className="py-2 px-3 text-slate-500">{ex.pay_mode}</td>
                                <td className="py-2 px-3 text-slate-500">{ex.remark}</td>
                                <td className="py-2 px-3 text-right tabular-nums font-medium">{fmtINR(ex.amount)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function VehiclePnLView({ summary, items }) {
  return (
    <div className="space-y-4">
      <SummaryStrip
        cards={[
          { label: 'Active Vehicles', value: `${summary.vehicles} Vehicles` },
          { label: 'Total Vehicle Revenue', value: fmtINR(summary.net_revenue) },
          { label: 'Total Cost (Incl. Maint.)', value: fmtINR(summary.total_cost) },
          {
            label: 'Fleet Net Profit',
            value: `${fmtINR(summary.net_profit)} (${summary.margin_pct}%)`,
            tone: summary.net_profit >= 0 ? 'text-emerald-600' : 'text-rose-600'
          }
        ]}
      />
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="py-3 px-3">Vehicle No</th>
              <th className="py-3 px-3">Type / Owner</th>
              <th className="py-3 px-3 text-right">Trips</th>
              <th className="py-3 px-3 text-right">Total KM</th>
              <th className="py-3 px-3 text-right">Avg KM/L</th>
              <th className="py-3 px-3 text-right">Net Revenue</th>
              <th className="py-3 px-3 text-right">Fuel + Exp</th>
              <th className="py-3 px-3 text-right">Maint. Cost</th>
              <th className="py-3 px-3 text-right">Mkt Rent</th>
              <th className="py-3 px-3 text-right">Net Profit &amp; %</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map(v => (
              <tr key={v.veh_id} className="hover:bg-slate-50">
                <td className="py-3 px-3 font-semibold text-slate-900">{v.veh_no}</td>
                <td className="py-3 px-3">
                  <div className="text-slate-700">{v.veh_type}</div>
                  <div className="text-xs text-slate-500">{v.ownership}{v.transporter_name ? ` • ${v.transporter_name}` : ''}</div>
                </td>
                <td className="py-3 px-3 text-right tabular-nums">{v.trip_count}</td>
                <td className="py-3 px-3 text-right tabular-nums">{fmtNum(v.total_km)}</td>
                <td className="py-3 px-3 text-right tabular-nums">{v.km_avg > 0 ? v.km_avg : '—'}</td>
                <td className="py-3 px-3 text-right font-medium tabular-nums">{fmtINR(v.net_revenue)}</td>
                <td className="py-3 px-3 text-right tabular-nums text-slate-600">{fmtINR(v.fuel_amt + v.trip_exp_amt)}</td>
                <td className="py-3 px-3 text-right tabular-nums text-amber-700">{fmtINR(v.maint_cost)}</td>
                <td className="py-3 px-3 text-right tabular-nums text-slate-600">{fmtINR(v.market_veh_rent)}</td>
                <ProfitCell value={v.net_profit} margin={v.margin_pct} />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ClientPnLView({ summary, items }) {
  return (
    <div className="space-y-4">
      <SummaryStrip
        cards={[
          { label: 'Active Clients', value: `${summary.clients} Parties` },
          { label: 'Net Billed Revenue', value: fmtINR(summary.net_revenue) },
          { label: 'Pending Receivables', value: fmtINR(summary.pending_amt), tone: 'text-amber-600' },
          {
            label: 'Client Net Profit',
            value: `${fmtINR(summary.net_profit)} (${summary.margin_pct}%)`,
            tone: summary.net_profit >= 0 ? 'text-emerald-600' : 'text-rose-600'
          }
        ]}
      />
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="py-3 px-3">Client / Billing Party</th>
              <th className="py-3 px-3 text-right">Trips</th>
              <th className="py-3 px-3 text-right">Load (MT)</th>
              <th className="py-3 px-3 text-right">Net Billed</th>
              <th className="py-3 px-3 text-right">Received</th>
              <th className="py-3 px-3 text-right">Pending</th>
              <th className="py-3 px-3 text-right">Direct Cost</th>
              <th className="py-3 px-3 text-right">Net Profit &amp; %</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map(c => (
              <tr key={c.party_id} className="hover:bg-slate-50">
                <td className="py-3 px-3">
                  <div className="font-semibold text-slate-900">{c.party_name}</div>
                  <div className="text-xs text-slate-500">{c.city} • GST: {c.gstin || '—'}</div>
                </td>
                <td className="py-3 px-3 text-right tabular-nums">{c.trip_count}</td>
                <td className="py-3 px-3 text-right tabular-nums">{fmtNum(c.total_wt, 1)}</td>
                <td className="py-3 px-3 text-right font-medium tabular-nums">{fmtINR(c.net_revenue)}</td>
                <td className="py-3 px-3 text-right tabular-nums text-emerald-700">{fmtINR(c.total_received)}</td>
                <td className="py-3 px-3 text-right tabular-nums text-amber-700 font-medium">{fmtINR(c.pending_amt)}</td>
                <td className="py-3 px-3 text-right tabular-nums text-slate-600">{fmtINR(c.direct_cost)}</td>
                <ProfitCell value={c.net_profit} margin={c.margin_pct} />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function RoutePnLView({ summary, items }) {
  return (
    <div className="space-y-4">
      <SummaryStrip
        cards={[
          { label: 'Active Corridors', value: `${summary.routes} Routes (${summary.trips} Trips)` },
          { label: 'Total Route Revenue', value: fmtINR(summary.net_revenue) },
          { label: 'Total Route Cost', value: fmtINR(summary.direct_cost) },
          {
            label: 'Total Route Profit',
            value: `${fmtINR(summary.net_profit)} (${summary.margin_pct}%)`,
            tone: summary.net_profit >= 0 ? 'text-emerald-600' : 'text-rose-600'
          }
        ]}
      />
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="py-3 px-3">Corridor (Origin → Destination)</th>
              <th className="py-3 px-3 text-right">Trips</th>
              <th className="py-3 px-3 text-right">Avg KM</th>
              <th className="py-3 px-3 text-right">Avg Revenue</th>
              <th className="py-3 px-3 text-right">Total Revenue</th>
              <th className="py-3 px-3 text-right">Direct Cost</th>
              <th className="py-3 px-3 text-right">Avg Profit/Trip</th>
              <th className="py-3 px-3 text-right">Total Profit &amp; %</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((r, i) => (
              <tr key={i} className="hover:bg-slate-50">
                <td className="py-3 px-3 font-semibold text-slate-900">{r.route}</td>
                <td className="py-3 px-3 text-right tabular-nums">{r.trip_count}</td>
                <td className="py-3 px-3 text-right tabular-nums">{fmtNum(r.avg_km)}</td>
                <td className="py-3 px-3 text-right tabular-nums text-slate-600">{fmtINR(r.avg_revenue)}</td>
                <td className="py-3 px-3 text-right font-medium tabular-nums">{fmtINR(r.net_revenue)}</td>
                <td className="py-3 px-3 text-right tabular-nums text-slate-600">{fmtINR(r.direct_cost)}</td>
                <td className="py-3 px-3 text-right tabular-nums font-medium text-slate-800">{fmtINR(r.avg_profit)}</td>
                <ProfitCell value={r.net_profit} margin={r.margin_pct} />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function BalanceSheetView({ data }) {
  const { income, direct_costs, gross_profit, indirect_expenses, net_profit, balance_sheet_items } = data;
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4">
        <h2 className="text-lg font-bold text-slate-900 border-b border-slate-200 pb-2">
          Profit &amp; Loss Statement
        </h2>
        <div className="space-y-2 text-sm">
          <div className="font-semibold text-slate-700 uppercase text-xs">Operating Income</div>
          <Row label="Outbound Freight" val={income.outbound_freight} />
          <Row label="Return Trip Freight" val={income.return_freight} />
          <Row label="Holding / Detention" val={income.holding} />
          <Row label="Less: Shortage & Deductions" val={-income.less_shortage_deduction} negative />
          <Row label="Net Operating Revenue" val={income.net_operating_revenue} bold border />

          <div className="font-semibold text-slate-700 uppercase text-xs pt-3">Direct Operating Costs</div>
          <Row label="Trip Fuel / Diesel" val={direct_costs.fuel_cost} />
          <Row label="Toll, Border & Trip Expenses" val={direct_costs.trip_expenses} />
          <Row label="Market Vehicle Hire Charges" val={direct_costs.market_vehicle_hire} />
          <Row label="Gross Profit" val={gross_profit} bold border highlight={gross_profit >= 0} />

          <div className="font-semibold text-slate-700 uppercase text-xs pt-3">Indirect &amp; Fleet Overhead</div>
          <Row label="Vehicle Maintenance & Repairs" val={indirect_expenses.vehicle_maintenance} />
          <Row label="Office & Non-Trip Expenses" val={indirect_expenses.office_and_non_trip_exp} />
          <Row label="NET PROFIT / (LOSS)" val={net_profit} bold border large highlight={net_profit >= 0} />
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4">
        <h2 className="text-lg font-bold text-slate-900 border-b border-slate-200 pb-2">
          Balance Sheet Highlights
        </h2>
        <div className="space-y-2 text-sm">
          <div className="font-semibold text-slate-700 uppercase text-xs">Current Assets &amp; Liquidity</div>
          <Row label="Party Receivables (Pending Bills)" val={balance_sheet_items.party_receivables} />
          <Row label="Tyre Inventory Purchased" val={balance_sheet_items.tyre_inventory_purchased} />
          {balance_sheet_items.cash_and_bank_accounts.map((a, i) => (
            <Row key={i} label={`Account: ${a.name}`} val={a.open_bal} />
          ))}

          <div className="font-semibold text-slate-700 uppercase text-xs pt-4">Current Liabilities</div>
          <Row label="Maintenance Bills Payable" val={balance_sheet_items.maintenance_payable} />
        </div>
      </div>
    </div>
  );
}

function Row({ label, val, bold, border, large, highlight, negative }) {
  return (
    <div className={`flex justify-between py-1.5 ${border ? 'border-t border-slate-200 pt-2' : ''} ${bold ? 'font-semibold' : ''} ${large ? 'text-base' : ''}`}>
      <span className="text-slate-700">{label}</span>
      <span className={`tabular-nums ${highlight === true ? 'text-emerald-600' : highlight === false ? 'text-rose-600' : negative ? 'text-rose-600' : 'text-slate-900'}`}>
        {fmtINR(val)}
      </span>
    </div>
  );
}

function AgeingView({ data }) {
  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <div className="px-5 py-3.5 border-b border-slate-200 font-semibold text-slate-900 text-sm">
          Client Receivables Ageing (Pending Bills)
        </div>
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="py-3 px-4">Client / Party</th>
              <th className="py-3 px-4 text-right">0–30 Days</th>
              <th className="py-3 px-4 text-right">31–60 Days</th>
              <th className="py-3 px-4 text-right">61–90 Days</th>
              <th className="py-3 px-4 text-right">90+ Days</th>
              <th className="py-3 px-4 text-right">Total Pending</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.receivables.length === 0 ? (
              <tr><td colSpan={6} className="py-6 text-center text-slate-500">No pending receivables.</td></tr>
            ) : data.receivables.map((r, i) => (
              <tr key={i} className="hover:bg-slate-50">
                <td className="py-3 px-4 font-semibold text-slate-900">{r.name}</td>
                <td className="py-3 px-4 text-right tabular-nums">{fmtINR(r.b0_30)}</td>
                <td className="py-3 px-4 text-right tabular-nums">{fmtINR(r.b31_60)}</td>
                <td className="py-3 px-4 text-right tabular-nums text-amber-700">{fmtINR(r.b61_90)}</td>
                <td className="py-3 px-4 text-right tabular-nums text-rose-600">{fmtINR(r.b90_plus)}</td>
                <td className="py-3 px-4 text-right font-bold tabular-nums text-amber-700">{fmtINR(r.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <div className="px-5 py-3.5 border-b border-slate-200 font-semibold text-slate-900 text-sm">
          Market Transporter Payables Ageing
        </div>
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="py-3 px-4">Transporter</th>
              <th className="py-3 px-4 text-right">Total Hire</th>
              <th className="py-3 px-4 text-right">Paid</th>
              <th className="py-3 px-4 text-right">0–30 Days</th>
              <th className="py-3 px-4 text-right">31–60 Days</th>
              <th className="py-3 px-4 text-right">Net Payable</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.payables.length === 0 ? (
              <tr><td colSpan={6} className="py-6 text-center text-slate-500">No pending transporter payables.</td></tr>
            ) : data.payables.map((p, i) => (
              <tr key={i} className="hover:bg-slate-50">
                <td className="py-3 px-4 font-semibold text-slate-900">{p.name}</td>
                <td className="py-3 px-4 text-right tabular-nums">{fmtINR(p.total_rent)}</td>
                <td className="py-3 px-4 text-right tabular-nums text-emerald-700">{fmtINR(p.paid)}</td>
                <td className="py-3 px-4 text-right tabular-nums">{fmtINR(p.b0_30)}</td>
                <td className="py-3 px-4 text-right tabular-nums">{fmtINR(p.b31_60)}</td>
                <td className="py-3 px-4 text-right font-bold tabular-nums text-rose-600">{fmtINR(p.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
