import { useEffect, useState } from 'react';
import { Wallet, Trash2 } from 'lucide-react';
import { apiFetch, fmtINR } from '../utils/format';

export default function DriverKhataModule() {
  const [data, setData] = useState({ summary: [], transactions: [] });
  const [trips, setTrips] = useState([]);
  const [form, setForm] = useState({
    adv_date: new Date().toISOString().slice(0, 10),
    driver_id: '',
    trip_id: '',
    tx_kind: 'ADVANCE', // ADVANCE (debit) | SETTLE (credit)
    mode: 'CASHBOOK',
    amount: '',
    fuel_ltr: '',
    remark: ''
  });

  const load = () => {
    Promise.all([apiFetch('/api/drivers/ledger'), apiFetch('/api/trips')]).then(([d, t]) => {
      setData(d);
      setTrips(t);
      if (!form.driver_id && d.summary[0]) {
        setForm(p => ({ ...p, driver_id: String(d.summary[0].driver_id) }));
      }
    });
  };

  useEffect(() => { load(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    const amt = Number(form.amount) || 0;
    await apiFetch('/api/drivers/advances', {
      method: 'POST',
      body: JSON.stringify({
        adv_date: form.adv_date,
        driver_id: Number(form.driver_id),
        trip_id: form.trip_id ? Number(form.trip_id) : null,
        mode: form.mode,
        debit_amt: form.tx_kind === 'ADVANCE' ? amt : 0,
        credit_amt: form.tx_kind === 'SETTLE' ? amt : 0,
        fuel_ltr: Number(form.fuel_ltr) || 0,
        remark: form.remark
      })
    });
    setForm(p => ({ ...p, amount: '', fuel_ltr: '', remark: '' }));
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Driver Advance &amp; Settlement Khata</h1>
        <p className="text-sm text-slate-500">Track cash/diesel advances given to drivers vs. trip bills settled &amp; closing balance</p>
      </div>

      {/* Entry Form */}
      <form onSubmit={submit} className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm grid grid-cols-2 md:grid-cols-8 gap-3 text-sm items-end">
        <div>
          <label className="block text-xs text-slate-500 mb-1">Date</label>
          <input type="date" value={form.adv_date} onChange={e => setForm({ ...form, adv_date: e.target.value })} className="w-full px-2.5 py-2 border rounded-lg" required />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">Driver</label>
          <select value={form.driver_id} onChange={e => setForm({ ...form, driver_id: e.target.value })} className="w-full px-2.5 py-2 border rounded-lg bg-white">
            {data.summary.map(d => <option key={d.driver_id} value={d.driver_id}>{d.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">Type</label>
          <select value={form.tx_kind} onChange={e => setForm({ ...form, tx_kind: e.target.value })} className="w-full px-2.5 py-2 border rounded-lg bg-white">
            <option value="ADVANCE">Give Advance (Dr)</option>
            <option value="SETTLE">Bill / Settle (Cr)</option>
          </select>
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">Mode</label>
          <select value={form.mode} onChange={e => setForm({ ...form, mode: e.target.value })} className="w-full px-2.5 py-2 border rounded-lg bg-white">
            <option value="CASHBOOK">CASHBOOK</option>
            <option value="BANK TRANSFER">BANK TRANSFER</option>
            <option value="DIESEL ISSUE">DIESEL ISSUE</option>
            <option value="TRIP SETTLEMENT">TRIP SETTLEMENT</option>
          </select>
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">Trip (Optional)</label>
          <select value={form.trip_id} onChange={e => setForm({ ...form, trip_id: e.target.value })} className="w-full px-2.5 py-2 border rounded-lg bg-white">
            <option value="">— None —</option>
            {trips.map(t => <option key={t.id} value={t.id}>{t.trip_no}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">Amount (₹)</label>
          <input type="number" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} className="w-full px-2.5 py-2 border rounded-lg" required />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">Remark</label>
          <input value={form.remark} onChange={e => setForm({ ...form, remark: e.target.value })} placeholder="Advance / Bills" className="w-full px-2.5 py-2 border rounded-lg" />
        </div>
        <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 cursor-pointer">+ Record</button>
      </form>

      {/* Driver Balances Summary */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <div className="px-5 py-3 border-b border-slate-200 font-semibold text-sm text-slate-900 flex items-center gap-2">
          <Wallet className="w-4 h-4 text-indigo-600" /> Driver Khata Balances
        </div>
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="py-3 px-4">Driver Name</th>
              <th className="py-3 px-4">Contact</th>
              <th className="py-3 px-4 text-right">Total Given (Dr)</th>
              <th className="py-3 px-4 text-right">Bills Settled (Cr)</th>
              <th className="py-3 px-4 text-right">Net Balance</th>
              <th className="py-3 px-4 text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.summary.map(d => (
              <tr key={d.driver_id} className="hover:bg-slate-50">
                <td className="py-3 px-4 font-semibold text-slate-900">{d.name}</td>
                <td className="py-3 px-4 text-slate-600">{d.contact}</td>
                <td className="py-3 px-4 text-right tabular-nums">{fmtINR(d.total_given)}</td>
                <td className="py-3 px-4 text-right tabular-nums text-emerald-700">{fmtINR(d.total_settled)}</td>
                <td className="py-3 px-4 text-right font-bold tabular-nums">{fmtINR(d.balance)}</td>
                <td className="py-3 px-4 text-right">
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                    d.balance_type.includes('RECOVERABLE') ? 'bg-amber-100 text-amber-800' :
                    d.balance_type.includes('PAYABLE') ? 'bg-blue-100 text-blue-700' : 'bg-emerald-100 text-emerald-700'
                  }`}>
                    {d.balance_type}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Transaction History */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <div className="px-5 py-3 border-b border-slate-200 font-semibold text-sm text-slate-900">
          Advance &amp; Settlement Entries
        </div>
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="py-2.5 px-3">Date</th>
              <th className="py-2.5 px-3">Driver</th>
              <th className="py-2.5 px-3">Mode / Trip</th>
              <th className="py-2.5 px-3">Remark</th>
              <th className="py-2.5 px-3 text-right">Given (Dr)</th>
              <th className="py-2.5 px-3 text-right">Settled (Cr)</th>
              <th className="py-2.5 px-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.transactions.map(t => (
              <tr key={t.id} className="hover:bg-slate-50">
                <td className="py-2.5 px-3 tabular-nums text-slate-600">{t.adv_date}</td>
                <td className="py-2.5 px-3 font-medium text-slate-900">{t.driver_name}</td>
                <td className="py-2.5 px-3 text-xs text-slate-600">{t.mode} {t.trip_no ? `• ${t.trip_no}` : ''}</td>
                <td className="py-2.5 px-3 text-slate-500">{t.remark}</td>
                <td className="py-2.5 px-3 text-right tabular-nums text-amber-700">{t.debit_amt > 0 ? fmtINR(t.debit_amt) : '—'}</td>
                <td className="py-2.5 px-3 text-right tabular-nums text-emerald-700">{t.credit_amt > 0 ? fmtINR(t.credit_amt) : '—'}</td>
                <td className="py-2.5 px-3 text-right">
                  <button onClick={() => apiFetch(`/api/drivers/advances/${t.id}`, { method: 'DELETE' }).then(load)} className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer">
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
}
