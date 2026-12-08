import { useEffect, useState } from 'react';
import { Plus, Eye, X, Trash2, FileText, Lock, Unlock, CheckCircle2, Printer, Upload, ExternalLink } from 'lucide-react';
import { apiFetch, fmtINR, fmtNum } from '../utils/format';
import { StatusBadge } from './Dashboard';
import InvoiceModal from './InvoiceModal';
import LrModal from './LrModal';

export default function TripsModule() {
  const [trips, setTrips] = useState([]);
  const [masters, setMasters] = useState(null);
  const [search, setSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [monthVal, setMonthVal] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [detail, setDetail] = useState(null);
  const [invoiceDetail, setInvoiceDetail] = useState(null);
  const [lrDetail, setLrDetail] = useState(null);

  const load = () => {
    Promise.all([apiFetch('/api/trips'), apiFetch('/api/masters/all')]).then(([t, m]) => {
      setTrips(t);
      setMasters(m);
    });
  };

  useEffect(() => { load(); }, []);

  const openDetail = async (id) => {
    const d = await apiFetch(`/api/trips/${id}`);
    setDetail(d);
  };

  const openInvoice = async (id) => {
    const d = await apiFetch(`/api/trips/${id}`);
    setInvoiceDetail(d);
  };

  const openLr = async (id) => {
    const d = await apiFetch(`/api/trips/${id}`);
    setLrDetail(d);
  };

  const deleteTrip = async (id, isLocked) => {
    if (isLocked) return alert('Trip is locked. Unlock it first to delete.');
    if (!confirm('Delete this trip and its return trips/expenses?')) return;
    await apiFetch(`/api/trips/${id}`, { method: 'DELETE' });
    load();
  };

  const changeStatus = async (t, status) => {
    if (t.is_locked) {
      alert('Trip is locked. Unlock it first to change status.');
      return;
    }
    try {
      await apiFetch(`/api/trips/${t.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      });
      load();
    } catch (err) {
      alert(err.message);
    }
  };

  const togglePod = async (t) => {
    await apiFetch(`/api/trips/${t.id}/pod`, {
      method: 'PATCH',
      body: JSON.stringify({ pod_received: !t.pod_received })
    });
    load();
  };

  const uploadPod = (tripId, file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      await apiFetch(`/api/trips/${tripId}/pod-upload`, {
        method: 'POST',
        body: JSON.stringify({ filename: file.name, dataUrl: reader.result })
      });
      load();
    };
    reader.readAsDataURL(file);
  };

  const toggleLock = async (t) => {
    if (t.is_locked) {
      const pwd = prompt('Enter unlock password (default: 1234):');
      if (pwd === null) return;
      try {
        await apiFetch(`/api/trips/${t.id}/lock`, { method: 'PATCH', body: JSON.stringify({ is_locked: false, password: pwd }) });
        load();
      } catch (err) {
        alert(err.message);
      }
    } else {
      await apiFetch(`/api/trips/${t.id}/lock`, { method: 'PATCH', body: JSON.stringify({ is_locked: true }) });
      load();
    }
  };

  const handleMonthChange = (val) => {
    setMonthVal(val);
    if (!val) {
      setFromDate('');
      setToDate('');
      return;
    }
    const [y, m] = val.split('-').map(Number);
    const lastDay = new Date(y, m, 0).getDate();
    setFromDate(`${val}-01`);
    setToDate(`${val}-${String(lastDay).padStart(2, '0')}`);
  };

  const filtered = trips.filter(t => {
    if (fromDate && t.trip_date < fromDate) return false;
    if (toDate && t.trip_date > toDate) return false;
    if (statusFilter && t.status !== statusFilter) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return [t.trip_no, t.veh_no, t.party_name, t.origin, t.destination, t.lr_no]
      .some(v => v && v.toLowerCase().includes(q));
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Trip Book &amp; Operations</h1>
          <p className="text-sm text-slate-500">Outbound trips, return loads, market vehicle hire, fuel &amp; trip expenses</p>
        </div>
        <button
          onClick={() => setShowNew(true)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> New Trip
        </button>
      </div>

      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-wrap items-end gap-3">
        <div className="flex-1 min-w-[200px]">
          <label className="block text-xs text-slate-500 mb-1">Search</label>
          <input
            type="text"
            placeholder="Trip no, vehicle, client, route, LR no..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-sm"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">Month</label>
          <input
            type="month"
            value={monthVal}
            onChange={e => handleMonthChange(e.target.value)}
            className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">From Date</label>
          <input
            type="date"
            value={fromDate}
            onChange={e => { setFromDate(e.target.value); setMonthVal(''); }}
            className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">To Date</label>
          <input
            type="date"
            value={toDate}
            onChange={e => { setToDate(e.target.value); setMonthVal(''); }}
            className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">Status</label>
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm bg-white"
          >
            <option value="">All Status</option>
            <option value="IN_TRANSIT">IN_TRANSIT</option>
            <option value="COMPLETED">COMPLETED</option>
            <option value="BILLED">BILLED</option>
            <option value="SETTLED">SETTLED</option>
          </select>
        </div>
        {(search || fromDate || toDate || monthVal || statusFilter) && (
          <button
            onClick={() => { setSearch(''); setFromDate(''); setToDate(''); setMonthVal(''); setStatusFilter(''); }}
            className="px-3 py-1.5 text-sm text-slate-600 hover:text-slate-900 underline cursor-pointer"
          >
            Reset
          </button>
        )}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="py-3 px-3">Trip / LR</th>
              <th className="py-3 px-3">Date</th>
              <th className="py-3 px-3">Vehicle / Driver</th>
              <th className="py-3 px-3">Client &amp; Route</th>
              <th className="py-3 px-3 text-right">KM</th>
              <th className="py-3 px-3 text-right">Total Rev</th>
              <th className="py-3 px-3 text-right">Pending</th>
              <th className="py-3 px-3 text-right">Net Profit</th>
              <th className="py-3 px-3 text-center">POD</th>
              <th className="py-3 px-3 text-right">Status</th>
              <th className="py-3 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map(t => (
              <tr key={t.id} className="hover:bg-slate-50">
                <td className="py-3 px-3">
                  <div className="font-semibold text-indigo-600">{t.trip_no}</div>
                  <div className="text-xs text-slate-500">{t.lr_no || '—'}</div>
                </td>
                <td className="py-3 px-3 tabular-nums text-slate-600">{t.trip_date}</td>
                <td className="py-3 px-3">
                  <div className="font-medium text-slate-900">{t.veh_no}</div>
                  <div className="text-xs text-slate-500">{t.driver_name || t.transporter_name || '—'}</div>
                </td>
                <td className="py-3 px-3">
                  <div className="font-medium text-slate-800">{t.party_name}</div>
                  <div className="text-xs text-slate-500">
                    {t.origin} → {t.destination}
                    {t.ret_net_rev > 0 && <span className="ml-1 text-indigo-600 font-medium">(+Return)</span>}
                    {t.drop_count > 0 && <span className="ml-1 text-emerald-700 font-medium">(+{t.drop_count} Drop{t.drop_count > 1 ? 's' : ''})</span>}
                  </div>
                </td>
                <td className="py-3 px-3 text-right tabular-nums">{fmtNum(t.trip_km)}</td>
                <td className="py-3 px-3 text-right font-medium tabular-nums">{fmtINR(t.total_revenue)}</td>
                <td className="py-3 px-3 text-right tabular-nums text-amber-700">{fmtINR(t.pending_amt)}</td>
                <td className={`py-3 px-3 text-right font-semibold tabular-nums ${t.net_profit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {fmtINR(t.net_profit)}
                </td>
                <td className="py-3 px-3 text-center whitespace-nowrap">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      onClick={() => togglePod(t)}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium cursor-pointer ${
                        t.pod_received ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                      }`}
                      title="Click to toggle POD status"
                    >
                      <CheckCircle2 className="w-3 h-3" /> {t.pod_received ? 'POD ✓' : 'Pending'}
                    </button>
                    <label className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 text-[11px] cursor-pointer" title="Upload POD Receipt (Image / PDF)">
                      <Upload className="w-3 h-3" />
                      <input type="file" accept="image/*,.pdf" className="hidden" onChange={e => uploadPod(t.id, e.target.files?.[0])} />
                    </label>
                    {t.pod_file && (
                      <a href={t.pod_file} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-[11px] text-indigo-600 hover:underline font-medium" title="View Uploaded POD Receipt">
                        <ExternalLink className="w-3 h-3" /> View
                      </a>
                    )}
                  </div>
                </td>
                <td className="py-3 px-3 text-right">
                  <select
                    value={t.status}
                    disabled={!!t.is_locked}
                    onChange={e => changeStatus(t, e.target.value)}
                    title={t.is_locked ? 'Locked — unlock to change status' : 'Change trip status'}
                    className={`px-2 py-0.5 rounded-full text-xs font-medium border-0 cursor-pointer focus:outline-none ${
                      t.status === 'SETTLED' ? 'bg-emerald-100 text-emerald-700' :
                      t.status === 'BILLED' ? 'bg-blue-100 text-blue-700' :
                      t.status === 'COMPLETED' ? 'bg-indigo-100 text-indigo-700' :
                      'bg-amber-100 text-amber-800'
                    } ${t.is_locked ? 'opacity-75 cursor-not-allowed' : ''}`}
                  >
                    <option value="IN_TRANSIT">IN_TRANSIT</option>
                    <option value="COMPLETED">COMPLETED</option>
                    <option value="BILLED">BILLED</option>
                    <option value="SETTLED">SETTLED</option>
                  </select>
                </td>
                <td className="py-3 px-3 text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-1">
                    <button onClick={() => openDetail(t.id)} className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded cursor-pointer" title="Manage Return Trip & Expenses">
                      <Eye className="w-4 h-4" />
                    </button>
                    <button onClick={() => openInvoice(t.id)} className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded cursor-pointer" title="Generate GST Invoice">
                      <FileText className="w-3.5 h-3.5" /> Inv
                    </button>
                    <button onClick={() => openLr(t.id)} className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded cursor-pointer" title="Print LR / Bilty">
                      <Printer className="w-3.5 h-3.5" /> LR
                    </button>
                    <button onClick={() => toggleLock(t)} className={`p-1.5 rounded cursor-pointer ${t.is_locked ? 'text-amber-600 hover:bg-amber-50' : 'text-slate-400 hover:bg-slate-100'}`} title={t.is_locked ? 'Unlock Trip' : 'Lock Trip'}>
                      {t.is_locked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                    </button>
                    <button onClick={() => deleteTrip(t.id, t.is_locked)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded cursor-pointer" title="Delete">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showNew && masters && (
        <NewTripModal
          masters={masters}
          onClose={() => setShowNew(false)}
          onSaved={() => { setShowNew(false); load(); }}
        />
      )}

      {detail && masters && (
        <TripDetailModal
          detail={detail}
          masters={masters}
          onClose={() => setDetail(null)}
          onRefresh={() => { openDetail(detail.trip.id); load(); }}
        />
      )}

      {invoiceDetail && (
        <InvoiceModal detail={invoiceDetail} onClose={() => setInvoiceDetail(null)} />
      )}

      {lrDetail && (
        <LrModal detail={lrDetail} onClose={() => setLrDetail(null)} />
      )}
    </div>
  );
}

function NewTripModal({ masters, onClose, onSaved }) {
  const [form, setForm] = useState({
    trip_date: new Date().toISOString().slice(0, 10),
    veh_id: masters.vehicles[0]?.id || '',
    driver_id: masters.drivers[0]?.id || '',
    party_id: masters.parties[0]?.id || '',
    transporter_id: '',
    origin: '',
    destination: '',
    lr_no: '',
    inv_no: '',
    st_meter: 0,
    end_meter: 0,
    trip_km: 0,
    freight_mode: 'FIXED',
    load_wt: 0,
    rate: 0,
    freight_amt: 0,
    holding_amt: 0,
    shortage_amt: 0,
    deduction_amt: 0,
    market_veh_rent: 0,
    fuel_ltr: 0,
    fuel_amt: 0,
    driver_adv_amt: 0,
    received_amt: 0,
    status: 'IN_TRANSIT',
    ewb_no: '',
    ewb_valid_upto: ''
  });
  const [ewbInput, setEwbInput] = useState('');
  const [ewbMsg, setEwbMsg] = useState('');

  const fillFromEwb = async () => {
    if (!ewbInput.trim()) return;
    try {
      const res = await apiFetch('/api/ulip/ewaybill/fetch', { method: 'POST', body: JSON.stringify({ ewb_no: ewbInput.trim() }) });
      setForm(p => ({
        ...p,
        origin: res.from_place || p.origin,
        destination: res.to_place || p.destination,
        load_wt: res.load_wt || p.load_wt,
        inv_no: res.invoice_no || p.inv_no,
        party_id: res.matched_party_id || p.party_id,
        veh_id: res.matched_veh_id || p.veh_id,
        ewb_no: res.ewb_no,
        ewb_valid_upto: res.valid_upto || ''
      }));
      setEwbMsg(`Loaded EWB ${res.ewb_no} (${res.from_place} → ${res.to_place})`);
    } catch (err) {
      setEwbMsg(err.message);
    }
  };

  const selectedVeh = masters.vehicles.find(v => String(v.id) === String(form.veh_id));

  const updateField = (k, v) => {
    setForm(prev => {
      const next = { ...prev, [k]: v };
      if (k === 'st_meter' || k === 'end_meter') {
        const km = Math.max(0, Number(next.end_meter) - Number(next.st_meter));
        if (km > 0) next.trip_km = km;
      }
      if (next.freight_mode === 'PER_TON' && (k === 'load_wt' || k === 'rate' || k === 'freight_mode')) {
        next.freight_amt = Math.round(Number(next.load_wt) * Number(next.rate));
      } else if (next.freight_mode === 'PER_KM' && (k === 'trip_km' || k === 'rate' || k === 'freight_mode')) {
        next.freight_amt = Math.round(Number(next.trip_km) * Number(next.rate));
      }
      return next;
    });
  };

  const submit = async (e) => {
    e.preventDefault();
    await apiFetch('/api/trips', {
      method: 'POST',
      body: JSON.stringify({
        ...form,
        transporter_id: selectedVeh?.ownership === 'MARKET' ? (selectedVeh.transporter_id || form.transporter_id) : null
      })
    });
    onSaved();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-slate-200">
          <h2 className="text-lg font-bold text-slate-900">Create New Trip</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 cursor-pointer"><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={submit} className="p-5 space-y-4 text-sm">
          <div className="flex flex-wrap items-center gap-2 p-3 bg-indigo-50 border border-indigo-200 rounded-lg">
            <span className="text-xs font-semibold text-indigo-900">⚡ Auto-Fill from ULIP E-Way Bill:</span>
            <input
              value={ewbInput}
              onChange={e => setEwbInput(e.target.value)}
              placeholder="Enter 12-digit EWB No (e.g. 141009887766)"
              className="px-2.5 py-1.5 border border-indigo-300 rounded bg-white text-xs w-60 font-mono"
            />
            <button type="button" onClick={fillFromEwb} className="px-3 py-1.5 bg-indigo-600 text-white rounded text-xs font-medium hover:bg-indigo-700 cursor-pointer">
              Fetch EWB
            </button>
            {ewbMsg && <span className="text-xs text-indigo-800 font-medium">{ewbMsg}</span>}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field label="Trip Date" type="date" value={form.trip_date} onChange={v => updateField('trip_date', v)} required />
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Vehicle</label>
              <select value={form.veh_id} onChange={e => updateField('veh_id', e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white">
                {masters.vehicles.map(v => (
                  <option key={v.id} value={v.id}>{v.veh_no} ({v.ownership})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Driver</label>
              <select value={form.driver_id} onChange={e => updateField('driver_id', e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white">
                {masters.drivers.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Billing Party (Client)</label>
              <select value={form.party_id} onChange={e => updateField('party_id', e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white">
                {masters.parties.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <Field label="Origin (From)" value={form.origin} onChange={v => updateField('origin', v)} required placeholder="e.g. Mumbai" />
            <Field label="Destination (To)" value={form.destination} onChange={v => updateField('destination', v)} required placeholder="e.g. Delhi" />
            <Field label="LR No" value={form.lr_no} onChange={v => updateField('lr_no', v)} placeholder="LR-1015" />
            <Field label="Invoice No" value={form.inv_no} onChange={v => updateField('inv_no', v)} placeholder="INV-2615" />
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Status</label>
              <select value={form.status} onChange={e => updateField('status', e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white">
                <option value="IN_TRANSIT">IN_TRANSIT</option>
                <option value="COMPLETED">COMPLETED</option>
                <option value="BILLED">BILLED</option>
                <option value="SETTLED">SETTLED</option>
              </select>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-4 grid grid-cols-2 md:grid-cols-4 gap-4">
            <Field label="Start Meter" type="number" value={form.st_meter} onChange={v => updateField('st_meter', v)} />
            <Field label="End Meter" type="number" value={form.end_meter} onChange={v => updateField('end_meter', v)} />
            <Field label="Trip KM" type="number" value={form.trip_km} onChange={v => updateField('trip_km', v)} />
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Freight Mode</label>
              <select value={form.freight_mode} onChange={e => updateField('freight_mode', e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white">
                <option value="FIXED">FIXED</option>
                <option value="PER_TON">PER_TON</option>
                <option value="PER_KM">PER_KM</option>
              </select>
            </div>
            <Field label="Load Weight (MT)" type="number" step="0.1" value={form.load_wt} onChange={v => updateField('load_wt', v)} />
            <Field label="Rate" type="number" value={form.rate} onChange={v => updateField('rate', v)} />
            <Field label="Freight Amount (₹)" type="number" value={form.freight_amt} onChange={v => updateField('freight_amt', v)} required />
            <Field label="Holding / Detention (₹)" type="number" value={form.holding_amt} onChange={v => updateField('holding_amt', v)} />
            <Field label="Fuel Liters" type="number" step="0.1" value={form.fuel_ltr} onChange={v => updateField('fuel_ltr', v)} />
            <Field label="Fuel Cost (₹)" type="number" value={form.fuel_amt} onChange={v => updateField('fuel_amt', v)} />
            <Field label="Market Veh Rent (₹)" type="number" value={form.market_veh_rent} onChange={v => updateField('market_veh_rent', v)} />
            <Field label="Received Amt (₹)" type="number" value={form.received_amt} onChange={v => updateField('received_amt', v)} />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
            <button type="button" onClick={onClose} className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 cursor-pointer">Cancel</button>
            <button type="submit" className="px-5 py-2 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 cursor-pointer">Save Trip</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function TripDetailModal({ detail, masters, onClose, onRefresh }) {
  const { trip, return_trips, drops = [], expenses } = detail;
  const [expForm, setExpForm] = useState({
    exp_date: trip.trip_date,
    category_name: masters.expense_categories[0]?.name || 'FASTAG',
    amount: '',
    pay_mode: 'CASHBOOK',
    remark: ''
  });
  const [retForm, setRetForm] = useState({
    trip_date: trip.trip_date,
    origin: trip.destination,
    destination: trip.origin,
    party_id: masters.parties[0]?.id || '',
    lr_no: '',
    freight_amt: '',
    received_amt: 0
  });
  const [dropForm, setDropForm] = useState({
    party_id: masters.parties[0]?.id || '',
    destination: '',
    lr_no: '',
    load_wt: '',
    rate: '',
    freight_amt: ''
  });

  const addDrop = async (e) => {
    e.preventDefault();
    await apiFetch(`/api/trips/${trip.id}/drops`, { method: 'POST', body: JSON.stringify(dropForm) });
    setDropForm(p => ({ ...p, destination: '', lr_no: '', load_wt: '', rate: '', freight_amt: '' }));
    onRefresh();
  };

  const deleteDrop = async (dropId) => {
    await apiFetch(`/api/trips/${trip.id}/drops/${dropId}`, { method: 'DELETE' });
    onRefresh();
  };

  const addExpense = async (e) => {
    e.preventDefault();
    await apiFetch(`/api/trips/${trip.id}/expenses`, { method: 'POST', body: JSON.stringify(expForm) });
    setExpForm(p => ({ ...p, amount: '', remark: '' }));
    onRefresh();
  };

  const addReturn = async (e) => {
    e.preventDefault();
    await apiFetch(`/api/trips/${trip.id}/return`, { method: 'POST', body: JSON.stringify(retForm) });
    setRetForm(p => ({ ...p, lr_no: '', freight_amt: '', received_amt: 0 }));
    onRefresh();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-slate-200">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{trip.trip_no} — {trip.origin} → {trip.destination}</h2>
            <p className="text-xs text-slate-500">{trip.veh_no} • {trip.party_name} • Freight: {fmtINR(trip.freight_amt)}</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 cursor-pointer"><X className="w-5 h-5" /></button>
        </div>

        <div className="p-5 space-y-6 text-sm">
          {/* Multi-Drop / Additional Dealer LRs */}
          <div>
            <h3 className="font-semibold text-slate-900 mb-2">Multi-Drop / Dealer LRs (Same Trip)</h3>
            <table className="w-full text-sm mb-3 border border-slate-200 rounded-lg overflow-hidden">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-2 px-3 text-left">Drop #</th>
                    <th className="py-2 px-3 text-left">Dealer / Party</th>
                    <th className="py-2 px-3 text-left">Destination</th>
                    <th className="py-2 px-3 text-left">LR No</th>
                    <th className="py-2 px-3 text-right">Wt (MT)</th>
                    <th className="py-2 px-3 text-right">Freight</th>
                    <th className="py-2 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr className="bg-indigo-50/40">
                    <td className="py-2 px-3 font-medium text-indigo-700">Drop #1 (Primary)</td>
                    <td className="py-2 px-3 font-medium">{trip.party_name}</td>
                    <td className="py-2 px-3">{trip.destination}</td>
                    <td className="py-2 px-3 font-mono text-xs">{trip.lr_no || '—'}</td>
                    <td className="py-2 px-3 text-right tabular-nums">{trip.load_wt}</td>
                    <td className="py-2 px-3 text-right tabular-nums font-medium">{fmtINR(trip.freight_amt)}</td>
                    <td className="py-2 px-3 text-right text-xs text-slate-400">Main Trip</td>
                  </tr>
                  {drops.map(d => (
                    <tr key={d.id}>
                      <td className="py-2 px-3 font-medium">Drop #{d.drop_no}</td>
                      <td className="py-2 px-3">{d.party_name}</td>
                      <td className="py-2 px-3">{d.destination}</td>
                      <td className="py-2 px-3 font-mono text-xs">{d.lr_no || '—'}</td>
                      <td className="py-2 px-3 text-right tabular-nums">{d.load_wt}</td>
                      <td className="py-2 px-3 text-right tabular-nums font-medium">{fmtINR(d.freight_amt)}</td>
                      <td className="py-2 px-3 text-right">
                        <button onClick={() => deleteDrop(d.id)} className="text-rose-600 hover:underline text-xs cursor-pointer">Remove</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            <form onSubmit={addDrop} className="grid grid-cols-2 md:grid-cols-7 gap-2 bg-slate-50 p-3 rounded-lg border border-slate-200">
              <select value={dropForm.party_id} onChange={e => setDropForm({ ...dropForm, party_id: e.target.value })} className="px-2 py-1.5 border rounded bg-white">
                {masters.parties.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <input placeholder="Destination" value={dropForm.destination} onChange={e => setDropForm({ ...dropForm, destination: e.target.value })} className="px-2 py-1.5 border rounded bg-white" required />
              <input placeholder="LR No" value={dropForm.lr_no} onChange={e => setDropForm({ ...dropForm, lr_no: e.target.value })} className="px-2 py-1.5 border rounded bg-white" />
              <input type="number" step="0.1" placeholder="Wt (MT)" value={dropForm.load_wt} onChange={e => {
                const wt = e.target.value;
                const fr = dropForm.rate ? Math.round(Number(wt) * Number(dropForm.rate)) : dropForm.freight_amt;
                setDropForm({ ...dropForm, load_wt: wt, freight_amt: fr });
              }} className="px-2 py-1.5 border rounded bg-white" />
              <input type="number" placeholder="Rate/MT" value={dropForm.rate} onChange={e => {
                const rt = e.target.value;
                const fr = dropForm.load_wt ? Math.round(Number(dropForm.load_wt) * Number(rt)) : dropForm.freight_amt;
                setDropForm({ ...dropForm, rate: rt, freight_amt: fr });
              }} className="px-2 py-1.5 border rounded bg-white" />
              <input type="number" placeholder="Freight ₹" value={dropForm.freight_amt} onChange={e => setDropForm({ ...dropForm, freight_amt: e.target.value })} className="px-2 py-1.5 border rounded bg-white" required />
              <button type="submit" className="px-3 py-1.5 bg-emerald-600 text-white rounded font-medium hover:bg-emerald-700 cursor-pointer">+ Add Drop</button>
            </form>
          </div>

          {/* Return Trips */}
          <div>
            <h3 className="font-semibold text-slate-900 mb-2">Return Trip Loads</h3>
            {return_trips.length > 0 && (
              <table className="w-full text-sm mb-3 border border-slate-200 rounded-lg overflow-hidden">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-2 px-3 text-left">Date</th>
                    <th className="py-2 px-3 text-left">Route</th>
                    <th className="py-2 px-3 text-left">Party</th>
                    <th className="py-2 px-3 text-right">Freight</th>
                    <th className="py-2 px-3 text-right">Received</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {return_trips.map(rt => (
                    <tr key={rt.id}>
                      <td className="py-2 px-3">{rt.trip_date}</td>
                      <td className="py-2 px-3">{rt.origin} → {rt.destination}</td>
                      <td className="py-2 px-3">{rt.party_name}</td>
                      <td className="py-2 px-3 text-right tabular-nums">{fmtINR(rt.freight_amt)}</td>
                      <td className="py-2 px-3 text-right tabular-nums">{fmtINR(rt.received_amt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <form onSubmit={addReturn} className="grid grid-cols-2 md:grid-cols-6 gap-2 bg-slate-50 p-3 rounded-lg border border-slate-200">
              <input type="date" value={retForm.trip_date} onChange={e => setRetForm({ ...retForm, trip_date: e.target.value })} className="px-2 py-1.5 border rounded bg-white" required />
              <input placeholder="From" value={retForm.origin} onChange={e => setRetForm({ ...retForm, origin: e.target.value })} className="px-2 py-1.5 border rounded bg-white" required />
              <input placeholder="To" value={retForm.destination} onChange={e => setRetForm({ ...retForm, destination: e.target.value })} className="px-2 py-1.5 border rounded bg-white" required />
              <select value={retForm.party_id} onChange={e => setRetForm({ ...retForm, party_id: e.target.value })} className="px-2 py-1.5 border rounded bg-white">
                {masters.parties.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <input type="number" placeholder="Freight ₹" value={retForm.freight_amt} onChange={e => setRetForm({ ...retForm, freight_amt: e.target.value })} className="px-2 py-1.5 border rounded bg-white" required />
              <button type="submit" className="px-3 py-1.5 bg-indigo-600 text-white rounded font-medium hover:bg-indigo-700 cursor-pointer">+ Add Return</button>
            </form>
          </div>

          {/* Trip Expenses */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-semibold text-slate-900">Trip Expenses (Toll, Border, Driver Fix, etc.)</h3>
              <button
                type="button"
                onClick={async () => {
                  const res = await apiFetch('/api/ulip/fastag/sync', { method: 'POST', body: JSON.stringify({ trip_id: trip.id }) });
                  alert(`Synced ${res.added_expenses} FASTag toll transaction(s) for ${res.veh_no}`);
                  onRefresh();
                }}
                className="px-3 py-1 bg-amber-500 text-white text-xs font-medium rounded-lg hover:bg-amber-600 cursor-pointer"
              >
                ⚡ Sync FASTag Tolls (ULIP)
              </button>
            </div>
            {expenses.length > 0 && (
              <table className="w-full text-sm mb-3 border border-slate-200 rounded-lg overflow-hidden">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-2 px-3 text-left">Date</th>
                    <th className="py-2 px-3 text-left">Category</th>
                    <th className="py-2 px-3 text-left">Mode</th>
                    <th className="py-2 px-3 text-left">Remark</th>
                    <th className="py-2 px-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {expenses.map(ex => (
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
            )}
            <form onSubmit={addExpense} className="grid grid-cols-2 md:grid-cols-6 gap-2 bg-slate-50 p-3 rounded-lg border border-slate-200">
              <input type="date" value={expForm.exp_date} onChange={e => setExpForm({ ...expForm, exp_date: e.target.value })} className="px-2 py-1.5 border rounded bg-white" required />
              <select value={expForm.category_name} onChange={e => setExpForm({ ...expForm, category_name: e.target.value })} className="px-2 py-1.5 border rounded bg-white">
                {masters.expense_categories.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
              </select>
              <select value={expForm.pay_mode} onChange={e => setExpForm({ ...expForm, pay_mode: e.target.value })} className="px-2 py-1.5 border rounded bg-white">
                {masters.pay_modes.map(m => <option key={m.id} value={m.name}>{m.name}</option>)}
              </select>
              <input type="number" placeholder="Amount ₹" value={expForm.amount} onChange={e => setExpForm({ ...expForm, amount: e.target.value })} className="px-2 py-1.5 border rounded bg-white" required />
              <input placeholder="Remark" value={expForm.remark} onChange={e => setExpForm({ ...expForm, remark: e.target.value })} className="px-2 py-1.5 border rounded bg-white" />
              <button type="submit" className="px-3 py-1.5 bg-slate-800 text-white rounded font-medium hover:bg-slate-900 cursor-pointer">+ Add Expense</button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

function Field({ label, value, onChange, type = 'text', required, placeholder, step }) {
  return (
    <div>
      <label className="block text-xs font-medium text-slate-600 mb-1">{label}</label>
      <input
        type={type}
        step={step}
        required={required}
        placeholder={placeholder}
        value={value}
        onChange={e => onChange(e.target.value)}
        className="w-full px-3 py-2 border border-slate-300 rounded-lg"
      />
    </div>
  );
}
