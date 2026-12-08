import { useEffect, useState } from 'react';
import { ShieldAlert, Wrench, Disc, Package, Trash2, Truck } from 'lucide-react';
import { apiFetch, fmtINR, fmtNum } from '../utils/format';

export default function FleetModule() {
  const [tab, setTab] = useState('documents');
  const [docs, setDocs] = useState([]);
  const [maint, setMaint] = useState([]);
  const [tyres, setTyres] = useState({ transactions: [], summary: [] });
  const [stock, setStock] = useState({ transactions: [], summary: [] });
  const [vehicles, setVehicles] = useState([]);
  const [profileVehId, setProfileVehId] = useState('');

  const [docForm, setDocForm] = useState({ veh_id: '', doc_type: 'INSURANCE', doc_no: '', issue_date: '', expire_date: '', amount: '', remark: '' });
  const [maintForm, setMaintForm] = useState({ maint_date: new Date().toISOString().slice(0, 10), mode: 'PAID', bill_no: '', vendor_name: '', job_work: '', veh_id: '', bill_amt: '', paid_amt: '', description: '' });
  const [tyreForm, setTyreForm] = useState({ tx_date: new Date().toISOString().slice(0, 10), tx_type: 'INWARD', tyre_no: '', qty: 1, veh_id: '', st_km: '', end_km: '', old_tyre_no: '', unit_cost: '', remark: '' });
  const [stockForm, setStockForm] = useState({ tx_date: new Date().toISOString().slice(0, 10), tx_type: 'INWARD', item_name: '', qty: 1, unit: 'LTR', veh_id: '', unit_cost: '', remark: '' });

  const load = () => {
    Promise.all([
      apiFetch('/api/fleet/documents'),
      apiFetch('/api/fleet/maintenance'),
      apiFetch('/api/fleet/tyres'),
      apiFetch('/api/fleet/stock'),
      apiFetch('/api/masters/all')
    ]).then(([d, m, t, s, mas]) => {
      setDocs(d);
      setMaint(m);
      setTyres(t);
      setStock(s);
      setVehicles(mas.vehicles);
      if (mas.vehicles[0]) {
        setDocForm(p => ({ ...p, veh_id: p.veh_id || mas.vehicles[0].id }));
        setMaintForm(p => ({ ...p, veh_id: p.veh_id || mas.vehicles[0].id }));
        setProfileVehId(p => p || String(mas.vehicles[0].id));
      }
    });
  };

  useEffect(() => { load(); }, []);

  const addDoc = async (e) => {
    e.preventDefault();
    await apiFetch('/api/fleet/documents', { method: 'POST', body: JSON.stringify(docForm) });
    setDocForm(p => ({ ...p, doc_no: '', amount: '', remark: '' }));
    load();
  };

  const addMaint = async (e) => {
    e.preventDefault();
    await apiFetch('/api/fleet/maintenance', { method: 'POST', body: JSON.stringify(maintForm) });
    setMaintForm(p => ({ ...p, bill_no: '', vendor_name: '', job_work: '', bill_amt: '', paid_amt: '', description: '' }));
    load();
  };

  const addTyre = async (e) => {
    e.preventDefault();
    await apiFetch('/api/fleet/tyres', { method: 'POST', body: JSON.stringify(tyreForm) });
    setTyreForm(p => ({ ...p, tyre_no: '', st_km: '', end_km: '', old_tyre_no: '', unit_cost: '', remark: '' }));
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Fleet Compliance, Maintenance &amp; Tyres</h1>
          <p className="text-sm text-slate-500">Document expiry tracking, workshop job-work bills &amp; tyre inventory</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setTab('documents')} className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium cursor-pointer ${tab === 'documents' ? 'bg-indigo-600 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}>
            <ShieldAlert className="w-4 h-4" /> Documents
          </button>
          <button onClick={() => setTab('veh_profile')} className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium cursor-pointer ${tab === 'veh_profile' ? 'bg-indigo-600 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}>
            <Truck className="w-4 h-4" /> Vehicle Doc Profile
          </button>
          <button onClick={() => setTab('maintenance')} className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium cursor-pointer ${tab === 'maintenance' ? 'bg-indigo-600 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}>
            <Wrench className="w-4 h-4" /> Maintenance
          </button>
          <button onClick={() => setTab('tyres')} className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium cursor-pointer ${tab === 'tyres' ? 'bg-indigo-600 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}>
            <Disc className="w-4 h-4" /> Tyre Stock
          </button>
          <button onClick={() => setTab('stock')} className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium cursor-pointer ${tab === 'stock' ? 'bg-indigo-600 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}>
            <Package className="w-4 h-4" /> Consumables Stock
          </button>
        </div>
      </div>

      {tab === 'documents' && (
        <div className="space-y-6">
          <form onSubmit={addDoc} className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm grid grid-cols-2 md:grid-cols-7 gap-3 text-sm items-end">
            <div>
              <label className="block text-xs text-slate-500 mb-1">Vehicle</label>
              <select value={docForm.veh_id} onChange={e => setDocForm({ ...docForm, veh_id: e.target.value })} className="w-full px-2.5 py-2 border rounded-lg bg-white">
                {vehicles.map(v => <option key={v.id} value={v.id}>{v.veh_no}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Doc Type</label>
              <select value={docForm.doc_type} onChange={e => setDocForm({ ...docForm, doc_type: e.target.value })} className="w-full px-2.5 py-2 border rounded-lg bg-white">
                {['RC', 'INSURANCE', 'FITNESS', 'PERMIT', 'POLLUTION', 'ROAD_TAX', 'NATIONAL_PERMIT'].map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Doc No</label>
              <input value={docForm.doc_no} onChange={e => setDocForm({ ...docForm, doc_no: e.target.value })} placeholder="Policy / Cert No" className="w-full px-2.5 py-2 border rounded-lg" required />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Expire Date</label>
              <input type="date" value={docForm.expire_date} onChange={e => setDocForm({ ...docForm, expire_date: e.target.value })} className="w-full px-2.5 py-2 border rounded-lg" required />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Amount (₹)</label>
              <input type="number" value={docForm.amount} onChange={e => setDocForm({ ...docForm, amount: e.target.value })} className="w-full px-2.5 py-2 border rounded-lg" />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Remark</label>
              <input value={docForm.remark} onChange={e => setDocForm({ ...docForm, remark: e.target.value })} placeholder="Insurer / RTO" className="w-full px-2.5 py-2 border rounded-lg" />
            </div>
            <div className="flex gap-1.5">
              <button type="submit" className="flex-1 px-3 py-2 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 cursor-pointer">+ Add</button>
              <button
                type="button"
                onClick={async () => {
                  const res = await apiFetch('/api/ulip/vahan/sync', { method: 'POST', body: JSON.stringify({ veh_id: docForm.veh_id }) });
                  alert(`Vahan Synced ${res.synced_docs} documents for ${res.veh_no} (RC: ${res.rc_status})`);
                  load();
                }}
                className="px-2.5 py-2 bg-amber-500 text-white rounded-lg font-medium hover:bg-amber-600 cursor-pointer text-xs whitespace-nowrap"
                title="Auto-sync Fitness, Insurance, Permit & PUC from ULIP Vahan"
              >
                ⚡ Vahan
              </button>
            </div>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-3 px-3">Vehicle</th>
                  <th className="py-3 px-3">Document Type</th>
                  <th className="py-3 px-3">Doc No</th>
                  <th className="py-3 px-3">Expire Date</th>
                  <th className="py-3 px-3 text-right">Fee / Premium</th>
                  <th className="py-3 px-3 text-right">Expiry Status</th>
                  <th className="py-3 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {docs.map(d => (
                  <tr key={d.id} className="hover:bg-slate-50">
                    <td className="py-3 px-3 font-semibold text-slate-900">{d.veh_no}</td>
                    <td className="py-3 px-3">{d.doc_type}</td>
                    <td className="py-3 px-3 text-slate-600">{d.doc_no}</td>
                    <td className="py-3 px-3 tabular-nums">{d.expire_date}</td>
                    <td className="py-3 px-3 text-right tabular-nums">{fmtINR(d.amount)}</td>
                    <td className="py-3 px-3 text-right">
                      {d.days_left < 0 ? (
                        <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-rose-100 text-rose-700">Expired ({Math.abs(d.days_left)}d)</span>
                      ) : d.days_left <= 30 ? (
                        <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800">{d.days_left}d left</span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700">Valid ({d.days_left}d)</span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <button onClick={() => apiFetch(`/api/fleet/documents/${d.id}`, { method: 'DELETE' }).then(load)} className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'veh_profile' && (() => {
        const selectedVeh = vehicles.find(v => String(v.id) === String(profileVehId));
        const vehDocs = docs.filter(d => String(d.veh_id) === String(profileVehId));
        const checklistTypes = ['RC', 'FITNESS', 'INSURANCE', 'PERMIT', 'POLLUTION', 'ROAD_TAX'];
        return (
          <div className="space-y-6">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <label className="text-sm font-semibold text-slate-700">Select Vehicle:</label>
                <select
                  value={profileVehId}
                  onChange={e => setProfileVehId(e.target.value)}
                  className="px-3 py-2 border border-slate-300 rounded-lg bg-white text-sm font-semibold text-slate-900 min-w-[260px]"
                >
                  {vehicles.map(v => (
                    <option key={v.id} value={v.id}>
                      {v.veh_no} — {v.veh_type} ({v.ownership})
                    </option>
                  ))}
                </select>
                {selectedVeh && (
                  <span className="text-xs text-slate-500">
                    Capacity: <b>{selectedVeh.capacity_tons} MT</b> • Odometer: <b>{fmtNum(selectedVeh.current_km)} KM</b>
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={async () => {
                  const res = await apiFetch('/api/ulip/vahan/sync', { method: 'POST', body: JSON.stringify({ veh_id: profileVehId }) });
                  alert(`Vahan Synced ${res.synced_docs} documents for ${res.veh_no} (RC: ${res.rc_status})`);
                  load();
                }}
                className="px-4 py-2 bg-amber-500 text-white rounded-lg text-sm font-medium hover:bg-amber-600 cursor-pointer"
              >
                ⚡ Sync All from Vahan (ULIP)
              </button>
            </div>

            {/* 6-Document Compliance Checklist */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
              {checklistTypes.map(type => {
                const match = vehDocs.find(d => d.doc_type === type);
                const statusBadge = !match
                  ? { label: 'Missing', cls: 'bg-slate-100 text-slate-500' }
                  : match.days_left < 0
                    ? { label: `Expired (${Math.abs(match.days_left)}d)`, cls: 'bg-rose-100 text-rose-700' }
                    : match.days_left <= 30
                      ? { label: `${match.days_left}d left`, cls: 'bg-amber-100 text-amber-800' }
                      : { label: `Valid (${match.days_left}d)`, cls: 'bg-emerald-100 text-emerald-700' };
                return (
                  <div key={type} className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-700">{type}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${statusBadge.cls}`}>{statusBadge.label}</span>
                    </div>
                    <div className="text-xs font-mono text-slate-600 truncate">{match ? match.doc_no : 'Not added'}</div>
                    <div className="text-[11px] text-slate-500">Exp: {match ? match.expire_date : '—'}</div>
                  </div>
                );
              })}
            </div>

            {/* Complete Documents Table for Selected Vehicle */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
              <div className="px-5 py-3 border-b border-slate-200 font-semibold text-sm text-slate-900">
                All Recorded Documents — {selectedVeh?.veh_no} ({vehDocs.length})
              </div>
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-3 px-4">Document Type</th>
                    <th className="py-3 px-4">Doc No</th>
                    <th className="py-3 px-4">Issue Date</th>
                    <th className="py-3 px-4">Expire Date</th>
                    <th className="py-3 px-4">Remark</th>
                    <th className="py-3 px-4 text-right">Fee / Premium</th>
                    <th className="py-3 px-4 text-right">Expiry Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {vehDocs.length === 0 ? (
                    <tr><td colSpan={8} className="py-6 text-center text-slate-500">No documents found for this vehicle. Click "⚡ Sync All from Vahan (ULIP)" or add one under Documents.</td></tr>
                  ) : vehDocs.map(d => (
                    <tr key={d.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-semibold text-slate-900">{d.doc_type}</td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-600">{d.doc_no}</td>
                      <td className="py-3 px-4 tabular-nums text-slate-500">{d.issue_date || '—'}</td>
                      <td className="py-3 px-4 tabular-nums">{d.expire_date}</td>
                      <td className="py-3 px-4 text-slate-500">{d.remark || '—'}</td>
                      <td className="py-3 px-4 text-right tabular-nums">{fmtINR(d.amount)}</td>
                      <td className="py-3 px-4 text-right">
                        {d.days_left < 0 ? (
                          <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-rose-100 text-rose-700">Expired ({Math.abs(d.days_left)}d)</span>
                        ) : d.days_left <= 30 ? (
                          <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800">{d.days_left}d left</span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700">Valid ({d.days_left}d)</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button onClick={() => apiFetch(`/api/fleet/documents/${d.id}`, { method: 'DELETE' }).then(load)} className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      })()}

      {tab === 'maintenance' && (
        <div className="space-y-6">
          <form onSubmit={addMaint} className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm grid grid-cols-2 md:grid-cols-8 gap-3 text-sm items-end">
            <div>
              <label className="block text-xs text-slate-500 mb-1">Date</label>
              <input type="date" value={maintForm.maint_date} onChange={e => setMaintForm({ ...maintForm, maint_date: e.target.value })} className="w-full px-2.5 py-2 border rounded-lg" required />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Vehicle</label>
              <select value={maintForm.veh_id} onChange={e => setMaintForm({ ...maintForm, veh_id: e.target.value })} className="w-full px-2.5 py-2 border rounded-lg bg-white">
                {vehicles.map(v => <option key={v.id} value={v.id}>{v.veh_no}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Workshop / Party</label>
              <input value={maintForm.vendor_name} onChange={e => setMaintForm({ ...maintForm, vendor_name: e.target.value })} placeholder="Workshop name" className="w-full px-2.5 py-2 border rounded-lg" required />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Job Work</label>
              <input value={maintForm.job_work} onChange={e => setMaintForm({ ...maintForm, job_work: e.target.value })} placeholder="Engine / Brake / AC" className="w-full px-2.5 py-2 border rounded-lg" required />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Bill No</label>
              <input value={maintForm.bill_no} onChange={e => setMaintForm({ ...maintForm, bill_no: e.target.value })} className="w-full px-2.5 py-2 border rounded-lg" />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Bill Amt (₹)</label>
              <input type="number" value={maintForm.bill_amt} onChange={e => setMaintForm({ ...maintForm, bill_amt: e.target.value })} className="w-full px-2.5 py-2 border rounded-lg" required />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Paid Amt (₹)</label>
              <input type="number" value={maintForm.paid_amt} onChange={e => setMaintForm({ ...maintForm, paid_amt: e.target.value })} className="w-full px-2.5 py-2 border rounded-lg" />
            </div>
            <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 cursor-pointer">+ Add Bill</button>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-3 px-3">Date / Bill No</th>
                  <th className="py-3 px-3">Vehicle</th>
                  <th className="py-3 px-3">Workshop Party</th>
                  <th className="py-3 px-3">Job Work</th>
                  <th className="py-3 px-3 text-right">Bill Amt</th>
                  <th className="py-3 px-3 text-right">Paid Amt</th>
                  <th className="py-3 px-3 text-right">Pending</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {maint.map(m => (
                  <tr key={m.id} className="hover:bg-slate-50">
                    <td className="py-3 px-3">
                      <div className="tabular-nums">{m.maint_date}</div>
                      <div className="text-xs text-slate-500">{m.bill_no}</div>
                    </td>
                    <td className="py-3 px-3 font-semibold text-slate-900">{m.veh_no}</td>
                    <td className="py-3 px-3">{m.vendor_name}</td>
                    <td className="py-3 px-3">
                      <div className="font-medium text-slate-800">{m.job_work}</div>
                      <div className="text-xs text-slate-500">{m.description}</div>
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums font-medium">{fmtINR(m.bill_amt)}</td>
                    <td className="py-3 px-3 text-right tabular-nums text-emerald-700">{fmtINR(m.paid_amt)}</td>
                    <td className="py-3 px-3 text-right tabular-nums text-amber-700">{fmtINR(Math.max(0, m.bill_amt - m.paid_amt))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'tyres' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {tyres.summary.map((s, i) => (
              <div key={i} className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs font-medium text-slate-500">{s.tyre_no}</div>
                <div className="text-2xl font-bold text-slate-900 mt-1">{s.balance} in stock</div>
                <div className="text-xs text-slate-500 mt-1">In: {s.qty_in} • Issued: {s.qty_out}</div>
              </div>
            ))}
          </div>

          <form onSubmit={addTyre} className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm grid grid-cols-2 md:grid-cols-8 gap-3 text-sm items-end">
            <div>
              <label className="block text-xs text-slate-500 mb-1">Date</label>
              <input type="date" value={tyreForm.tx_date} onChange={e => setTyreForm({ ...tyreForm, tx_date: e.target.value })} className="w-full px-2.5 py-2 border rounded-lg" required />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Type</label>
              <select value={tyreForm.tx_type} onChange={e => setTyreForm({ ...tyreForm, tx_type: e.target.value })} className="w-full px-2.5 py-2 border rounded-lg bg-white">
                <option value="INWARD">INWARD (Purchase)</option>
                <option value="OUTWARD">OUTWARD (Issue to Veh)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Tyre Serial / Model</label>
              <input value={tyreForm.tyre_no} onChange={e => setTyreForm({ ...tyreForm, tyre_no: e.target.value })} placeholder="MRF-295-80-001" className="w-full px-2.5 py-2 border rounded-lg" required />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Qty</label>
              <input type="number" value={tyreForm.qty} onChange={e => setTyreForm({ ...tyreForm, qty: e.target.value })} className="w-full px-2.5 py-2 border rounded-lg" required />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Vehicle (if Out)</label>
              <select value={tyreForm.veh_id} onChange={e => setTyreForm({ ...tyreForm, veh_id: e.target.value })} className="w-full px-2.5 py-2 border rounded-lg bg-white">
                <option value="">— Stock —</option>
                {vehicles.map(v => <option key={v.id} value={v.id}>{v.veh_no}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Start KM</label>
              <input type="number" value={tyreForm.st_km} onChange={e => setTyreForm({ ...tyreForm, st_km: e.target.value })} className="w-full px-2.5 py-2 border rounded-lg" />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Unit Cost (₹)</label>
              <input type="number" value={tyreForm.unit_cost} onChange={e => setTyreForm({ ...tyreForm, unit_cost: e.target.value })} className="w-full px-2.5 py-2 border rounded-lg" />
            </div>
            <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 cursor-pointer">+ Record</button>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-3 px-3">Date</th>
                  <th className="py-3 px-3">Type</th>
                  <th className="py-3 px-3">Tyre No</th>
                  <th className="py-3 px-3 text-right">Qty</th>
                  <th className="py-3 px-3">Vehicle</th>
                  <th className="py-3 px-3 text-right">Run KM</th>
                  <th className="py-3 px-3">Old Tyre</th>
                  <th className="py-3 px-3">Remark</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tyres.transactions.map(t => (
                  <tr key={t.id} className="hover:bg-slate-50">
                    <td className="py-3 px-3 tabular-nums">{t.tx_date}</td>
                    <td className="py-3 px-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${t.tx_type === 'INWARD' ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700'}`}>
                        {t.tx_type}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-medium text-slate-900">{t.tyre_no}</td>
                    <td className="py-3 px-3 text-right tabular-nums">{t.qty}</td>
                    <td className="py-3 px-3">{t.veh_no || '—'}</td>
                    <td className="py-3 px-3 text-right tabular-nums">{t.run_km > 0 ? fmtNum(t.run_km) : '—'}</td>
                    <td className="py-3 px-3 text-slate-500">{t.old_tyre_no || '—'}</td>
                    <td className="py-3 px-3 text-slate-500">{t.remark}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'stock' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {stock.summary.map((s, i) => (
              <div key={i} className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs font-medium text-slate-500">{s.item_name}</div>
                <div className="text-2xl font-bold text-slate-900 mt-1">{s.balance} {s.unit}</div>
                <div className="text-xs text-slate-500 mt-1">In: {s.qty_in} • Out: {s.qty_out}</div>
              </div>
            ))}
          </div>

          <form
            onSubmit={async e => {
              e.preventDefault();
              await apiFetch('/api/fleet/stock', { method: 'POST', body: JSON.stringify(stockForm) });
              setStockForm(p => ({ ...p, item_name: '', unit_cost: '', remark: '' }));
              load();
            }}
            className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm grid grid-cols-2 md:grid-cols-8 gap-3 text-sm items-end"
          >
            <div>
              <label className="block text-xs text-slate-500 mb-1">Date</label>
              <input type="date" value={stockForm.tx_date} onChange={e => setStockForm({ ...stockForm, tx_date: e.target.value })} className="w-full px-2.5 py-2 border rounded-lg" required />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Type</label>
              <select value={stockForm.tx_type} onChange={e => setStockForm({ ...stockForm, tx_type: e.target.value })} className="w-full px-2.5 py-2 border rounded-lg bg-white">
                <option value="INWARD">INWARD</option>
                <option value="OUTWARD">OUTWARD</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Item Name</label>
              <input value={stockForm.item_name} onChange={e => setStockForm({ ...stockForm, item_name: e.target.value })} placeholder="DEF / Engine Oil" className="w-full px-2.5 py-2 border rounded-lg" required />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Qty</label>
              <input type="number" step="0.1" value={stockForm.qty} onChange={e => setStockForm({ ...stockForm, qty: e.target.value })} className="w-full px-2.5 py-2 border rounded-lg" required />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Unit</label>
              <input value={stockForm.unit} onChange={e => setStockForm({ ...stockForm, unit: e.target.value })} placeholder="LTR / PCS" className="w-full px-2.5 py-2 border rounded-lg" />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Vehicle (if Out)</label>
              <select value={stockForm.veh_id} onChange={e => setStockForm({ ...stockForm, veh_id: e.target.value })} className="w-full px-2.5 py-2 border rounded-lg bg-white">
                <option value="">— Stock —</option>
                {vehicles.map(v => <option key={v.id} value={v.id}>{v.veh_no}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Unit Cost (₹)</label>
              <input type="number" value={stockForm.unit_cost} onChange={e => setStockForm({ ...stockForm, unit_cost: e.target.value })} className="w-full px-2.5 py-2 border rounded-lg" />
            </div>
            <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 cursor-pointer">+ Record</button>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-3 px-3">Date</th>
                  <th className="py-3 px-3">Type</th>
                  <th className="py-3 px-3">Item Name</th>
                  <th className="py-3 px-3 text-right">Qty</th>
                  <th className="py-3 px-3">Vehicle</th>
                  <th className="py-3 px-3">Remark</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stock.transactions.map(s => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="py-3 px-3 tabular-nums">{s.tx_date}</td>
                    <td className="py-3 px-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${s.tx_type === 'INWARD' ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700'}`}>
                        {s.tx_type}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-medium text-slate-900">{s.item_name}</td>
                    <td className="py-3 px-3 text-right tabular-nums">{s.qty} {s.unit}</td>
                    <td className="py-3 px-3">{s.veh_no || '—'}</td>
                    <td className="py-3 px-3 text-slate-500">{s.remark}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
