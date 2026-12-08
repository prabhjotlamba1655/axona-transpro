import { useEffect, useState } from 'react';
import { Zap, ShieldCheck, UserCheck, AlertTriangle, FileCheck2, RefreshCw, ExternalLink } from 'lucide-react';
import { apiFetch, fmtINR } from '../utils/format';

export default function UlipModule() {
  const [cfg, setCfg] = useState({ mode: 'SANDBOX', base_url: '', username: '', password: '' });
  const [cfgSaved, setCfgSaved] = useState('');
  const [masters, setMasters] = useState({ vehicles: [], drivers: [] });
  const [trips, setTrips] = useState([]);
  const [challans, setChallans] = useState([]);

  const [vahanVehId, setVahanVehId] = useState('');
  const [vahanRes, setVahanRes] = useState(null);

  const [sarathiDrvId, setSarathiDrvId] = useState('');
  const [sarathiDob, setSarathiDob] = useState('1990-05-15');
  const [sarathiRes, setSarathiRes] = useState(null);

  const [fastagTripId, setFastagTripId] = useState('');
  const [fastagRes, setFastagRes] = useState(null);

  const [challanVehId, setChallanVehId] = useState('');
  const [ewbNo, setEwbNo] = useState('141009887766');
  const [ewbRes, setEwbRes] = useState(null);
  const [partbVeh, setPartbVeh] = useState('');
  const [partbMsg, setPartbMsg] = useState('');

  const load = () => {
    Promise.all([
      apiFetch('/api/ulip/config'),
      apiFetch('/api/masters/all'),
      apiFetch('/api/ulip/challans'),
      apiFetch('/api/trips')
    ]).then(([c, m, ch, tr]) => {
      setCfg(c);
      setMasters(m);
      setChallans(ch);
      setTrips(tr);
      if (!vahanVehId && m.vehicles[0]) {
        setVahanVehId(String(m.vehicles[0].id));
        setChallanVehId(String(m.vehicles[0].id));
        setPartbVeh(m.vehicles[0].veh_no);
      }
      if (!sarathiDrvId && m.drivers[0]) setSarathiDrvId(String(m.drivers[0].id));
      if (!fastagTripId && tr[0]) setFastagTripId(String(tr[0].id));
    });
  };

  useEffect(() => { load(); }, []);

  const saveConfig = async (e) => {
    e.preventDefault();
    await apiFetch('/api/ulip/config', { method: 'POST', body: JSON.stringify(cfg) });
    setCfgSaved('Saved!');
    setTimeout(() => setCfgSaved(''), 2500);
  };

  const syncVahan = async () => {
    const res = await apiFetch('/api/ulip/vahan/sync', { method: 'POST', body: JSON.stringify({ veh_id: vahanVehId }) });
    setVahanRes(res);
  };

  const verifySarathi = async () => {
    const res = await apiFetch('/api/ulip/sarathi/verify', { method: 'POST', body: JSON.stringify({ driver_id: sarathiDrvId, dob: sarathiDob }) });
    setSarathiRes(res);
    load();
  };

  const syncChallans = async () => {
    await apiFetch('/api/ulip/challan/sync', { method: 'POST', body: JSON.stringify({ veh_id: challanVehId }) });
    load();
  };

  const recoverChallan = async (ch) => {
    const drvId = masters.drivers[0]?.id;
    await apiFetch(`/api/ulip/challans/${ch.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'RECOVERED', driver_id: drvId })
    });
    load();
  };

  const markPaid = async (ch) => {
    await apiFetch(`/api/ulip/challans/${ch.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'PAID' })
    });
    load();
  };

  const fetchEwb = async () => {
    const res = await apiFetch('/api/ulip/ewaybill/fetch', { method: 'POST', body: JSON.stringify({ ewb_no: ewbNo }) });
    setEwbRes(res);
    setPartbMsg('');
  };

  const updatePartB = async () => {
    const res = await apiFetch('/api/ulip/ewaybill/partb', {
      method: 'POST',
      body: JSON.stringify({ ewb_no: ewbNo, new_veh_no: partbVeh, reason: 'Transshipment' })
    });
    setPartbMsg(res.message);
  };

  const syncFastag = async () => {
    if (!fastagTripId) return;
    const res = await apiFetch('/api/ulip/fastag/sync', {
      method: 'POST',
      body: JSON.stringify({ trip_id: Number(fastagTripId) })
    });
    setFastagRes(res);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Zap className="w-6 h-6 text-indigo-600" /> ULIP Integration Hub
          </h1>
          <p className="text-sm text-slate-500">
            Vahan, Sarathi, FASTag, e-Challan &amp; E-Way Bill automation for both Own Fleet &amp; Market Vehicles
          </p>
        </div>
        <span className={`px-3 py-1 rounded-full text-xs font-semibold ${cfg.mode === 'LIVE' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'}`}>
          Mode: {cfg.mode}
        </span>
      </div>

      {/* ULIP Credentials */}
      <form onSubmit={saveConfig} className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-slate-900 text-sm">ULIP API Credentials (DPIIT)</h2>
          {cfgSaved && <span className="text-xs text-emerald-600 font-medium">{cfgSaved}</span>}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3 text-sm items-end">
          <div>
            <label className="block text-xs text-slate-500 mb-1">Mode</label>
            <select value={cfg.mode} onChange={e => setCfg({ ...cfg, mode: e.target.value })} className="w-full px-3 py-2 border rounded-lg bg-white">
              <option value="SANDBOX">SANDBOX (Demo Ready)</option>
              <option value="LIVE">LIVE (Production ULIP)</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs text-slate-500 mb-1">ULIP Base URL</label>
            <input value={cfg.base_url} onChange={e => setCfg({ ...cfg, base_url: e.target.value })} className="w-full px-3 py-2 border rounded-lg font-mono text-xs" />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Username</label>
            <input value={cfg.username} onChange={e => setCfg({ ...cfg, username: e.target.value })} placeholder="ULIP username" className="w-full px-3 py-2 border rounded-lg" />
          </div>
          <div className="flex gap-2">
            <div className="flex-1">
              <label className="block text-xs text-slate-500 mb-1">Password</label>
              <input type="password" value={cfg.password} onChange={e => setCfg({ ...cfg, password: e.target.value })} placeholder="••••••" className="w-full px-3 py-2 border rounded-lg" />
            </div>
            <button type="submit" className="px-4 py-2 bg-slate-900 text-white rounded-lg font-medium hover:bg-slate-800 cursor-pointer self-end">Save</button>
          </div>
        </div>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Vahan Verification */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <h2 className="font-semibold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-indigo-600" /> Vahan Vehicle Compliance (Own + Market)
          </h2>
          <div className="flex gap-2 text-sm">
            <select value={vahanVehId} onChange={e => setVahanVehId(e.target.value)} className="flex-1 px-3 py-2 border rounded-lg bg-white">
              {masters.vehicles.map(v => <option key={v.id} value={v.id}>{v.veh_no} ({v.ownership})</option>)}
            </select>
            <button onClick={syncVahan} className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 cursor-pointer">
              <RefreshCw className="w-4 h-4" /> Sync Vahan Docs
            </button>
          </div>
          {vahanRes && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs space-y-1">
              <div className="font-bold text-emerald-900">
                {vahanRes.veh_no} — RC: {vahanRes.rc_status} • Blacklist: {vahanRes.blacklist_status}
              </div>
              <div className="text-emerald-800">
                Class: {vahanRes.vehicle_class} • Synced {vahanRes.synced_docs} documents into Fleet Documents!
              </div>
            </div>
          )}
        </div>

        {/* 2. Sarathi Driver Verification */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <h2 className="font-semibold text-slate-900 flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-emerald-600" /> Sarathi Driver DL Verification
          </h2>
          <div className="flex flex-wrap gap-2 text-sm">
            <select value={sarathiDrvId} onChange={e => setSarathiDrvId(e.target.value)} className="flex-1 px-3 py-2 border rounded-lg bg-white">
              {masters.drivers.map(d => <option key={d.id} value={d.id}>{d.name} ({d.license_no})</option>)}
            </select>
            <input type="date" value={sarathiDob} onChange={e => setSarathiDob(e.target.value)} className="px-3 py-2 border rounded-lg" />
            <button onClick={verifySarathi} className="px-4 py-2 bg-emerald-600 text-white rounded-lg font-medium hover:bg-emerald-700 cursor-pointer">
              Verify DL
            </button>
          </div>
          {sarathiRes && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs space-y-1">
              <div className="font-bold text-emerald-900">
                {sarathiRes.driver_name} — Status: {sarathiRes.status} (Valid Upto: {sarathiRes.dl_valid_upto})
              </div>
              <div className="text-emerald-800">
                Classes: {(sarathiRes.classes || []).join(', ')} • Hazmat: {sarathiRes.hazardous_endorsed ? 'Yes' : 'No'}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 3. FASTag Toll Sync */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <h2 className="font-semibold text-slate-900 flex items-center gap-2">
          <Zap className="w-5 h-5 text-amber-500" /> FASTag Toll Sync &amp; Auto-Expense Posting (Own Fleet)
        </h2>
        <div className="flex flex-wrap gap-3 text-sm">
          <select value={fastagTripId} onChange={e => setFastagTripId(e.target.value)} className="flex-1 min-w-[260px] px-3 py-2 border rounded-lg bg-white">
            {trips.map(t => (
              <option key={t.id} value={t.id}>
                {t.trip_no} — {t.veh_no} ({t.origin} → {t.destination})
              </option>
            ))}
          </select>
          <button onClick={syncFastag} className="inline-flex items-center gap-1.5 px-4 py-2 bg-amber-500 text-white rounded-lg font-medium hover:bg-amber-600 cursor-pointer">
            <RefreshCw className="w-4 h-4" /> Sync FASTag Tolls to Trip
          </button>
        </div>
        {fastagRes && (
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs space-y-2">
            <div className="font-bold text-amber-900">
              {fastagRes.veh_no} — Added {fastagRes.added_expenses} new toll transaction(s) into Trip Expenses!
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              {(fastagRes.tolls || []).map((t, i) => (
                <div key={i} className="bg-white p-2 rounded border border-amber-200 flex justify-between items-center">
                  <div>
                    <div className="font-medium text-slate-800">{t.plaza}</div>
                    <div className="text-[10px] text-slate-500">{t.txn_date} • {t.txn_id}</div>
                  </div>
                  <span className="font-bold text-slate-900">{fmtINR(t.amount)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 4. E-Way Bill Lookup & Part-B */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <h2 className="font-semibold text-slate-900 flex items-center gap-2">
          <FileCheck2 className="w-5 h-5 text-indigo-600" /> E-Way Bill Verification &amp; Part-B Vehicle Update
        </h2>
        <div className="flex flex-wrap gap-3 text-sm">
          <input value={ewbNo} onChange={e => setEwbNo(e.target.value)} placeholder="12-digit E-Way Bill No" className="px-3 py-2 border rounded-lg w-56 font-mono" />
          <button onClick={fetchEwb} className="px-4 py-2 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 cursor-pointer">
            Fetch EWB Details
          </button>
        </div>
        {ewbRes && (
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-3">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div><span className="text-slate-500">Party:</span> <b>{ewbRes.party_name}</b></div>
              <div><span className="text-slate-500">Route:</span> <b>{ewbRes.from_place} → {ewbRes.to_place}</b></div>
              <div><span className="text-slate-500">Weight / Inv:</span> <b>{ewbRes.load_wt} MT • {ewbRes.invoice_no}</b></div>
              <div><span className="text-slate-500">Valid Upto:</span> <b className="text-emerald-700">{ewbRes.valid_upto}</b></div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200">
              <span className="text-slate-600 font-medium">Part-B Transshipment Update:</span>
              <select value={partbVeh} onChange={e => setPartbVeh(e.target.value)} className="px-2.5 py-1.5 border rounded bg-white">
                {masters.vehicles.map(v => <option key={v.id} value={v.veh_no}>{v.veh_no}</option>)}
              </select>
              <button onClick={updatePartB} className="px-3 py-1.5 bg-slate-800 text-white rounded font-medium cursor-pointer">
                Update Part-B Vehicle
              </button>
              {partbMsg && <span className="text-emerald-700 font-medium">{partbMsg}</span>}
            </div>
          </div>
        )}
      </div>

      {/* 4. e-Challan Tracker */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold text-slate-900 flex items-center gap-2 text-sm">
            <AlertTriangle className="w-4 h-4 text-amber-500" /> e-Challan Fine Tracker (Own + Market)
          </h2>
          <div className="flex gap-2 text-sm">
            <select value={challanVehId} onChange={e => setChallanVehId(e.target.value)} className="px-2.5 py-1.5 border rounded-lg bg-white text-xs">
              {masters.vehicles.map(v => <option key={v.id} value={v.id}>{v.veh_no}</option>)}
            </select>
            <button onClick={syncChallans} className="px-3 py-1.5 bg-amber-600 text-white text-xs font-medium rounded-lg hover:bg-amber-700 cursor-pointer">
              + Fetch e-Challans
            </button>
          </div>
        </div>
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="py-3 px-4">Challan No</th>
              <th className="py-3 px-4">Date</th>
              <th className="py-3 px-4">Vehicle</th>
              <th className="py-3 px-4">Offence &amp; Location</th>
              <th className="py-3 px-4 text-right">Amount</th>
              <th className="py-3 px-4 text-center">Status</th>
              <th className="py-3 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {challans.map(c => (
              <tr key={c.id} className="hover:bg-slate-50">
                <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900">{c.challan_no}</td>
                <td className="py-3 px-4 tabular-nums">{c.challan_date}</td>
                <td className="py-3 px-4 font-medium">{c.veh_no} <span className="text-[10px] text-slate-500">({c.ownership})</span></td>
                <td className="py-3 px-4">
                  <div className="font-medium text-slate-800">{c.offence}</div>
                  <div className="text-xs text-slate-500">{c.location}</div>
                </td>
                <td className="py-3 px-4 text-right font-semibold tabular-nums text-rose-600">{fmtINR(c.amount)}</td>
                <td className="py-3 px-4 text-center">
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                    c.status === 'PENDING' ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'
                  }`}>
                    {c.status}
                  </span>
                </td>
                <td className="py-3 px-4 text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-1.5">
                    <a
                      href={`https://echallan.parivahan.gov.in/index/accused-challan?challan_no=${encodeURIComponent(c.challan_no)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded text-xs font-medium"
                      title="Open Parivahan e-Challan Payment Portal"
                    >
                      Pay Online <ExternalLink className="w-3 h-3" />
                    </a>
                    {c.status !== 'PAID' && (
                      <button onClick={() => markPaid(c)} className="px-2.5 py-1 bg-slate-100 text-slate-700 hover:bg-slate-200 rounded text-xs font-medium cursor-pointer">
                        Mark Paid
                      </button>
                    )}
                    {c.status === 'PENDING' && (
                      <button onClick={() => recoverChallan(c)} className="px-2.5 py-1 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded text-xs font-medium cursor-pointer">
                        Recover in Driver Khata
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
