import { useEffect, useState } from 'react';
import { BookOpen, Plus, Trash2 } from 'lucide-react';
import { apiFetch, fmtINR } from '../utils/format';

export default function AccountingModule() {
  const [tab, setTab] = useState('entrybook');
  const [entries, setEntries] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [payModes, setPayModes] = useState([]);
  const [trips, setTrips] = useState([]);
  const [form, setForm] = useState({
    entry_date: new Date().toISOString().slice(0, 10),
    debit_account: 'HDFC BANK',
    credit_account: 'Tata Steel Downstream Ltd',
    amount: '',
    pay_mode: 'PARTY PAYMENT REC',
    trip_id: '',
    remark: '',
    update_trip_received: false
  });

  const load = () => {
    Promise.all([
      apiFetch('/api/ledger/entrybook'),
      apiFetch('/api/ledger/accounts'),
      apiFetch('/api/masters/all'),
      apiFetch('/api/trips')
    ]).then(([e, a, m, t]) => {
      setEntries(e);
      setAccounts(a);
      setPayModes(m.pay_modes);
      setTrips(t);
    });
  };

  useEffect(() => { load(); }, []);

  const submitVoucher = async (e) => {
    e.preventDefault();
    await apiFetch('/api/ledger/entrybook', { method: 'POST', body: JSON.stringify(form) });
    setForm(f => ({ ...f, amount: '', remark: '', trip_id: '' }));
    load();
  };

  const deleteEntry = async (id) => {
    await apiFetch(`/api/ledger/entrybook/${id}`, { method: 'DELETE' });
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Double-Entry Ledger &amp; Entrybook</h1>
          <p className="text-sm text-slate-500">Party receipts, market vehicle settlements, cash/bank vouchers &amp; live ledger balances</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setTab('entrybook')}
            className={`px-4 py-2 rounded-lg text-sm font-medium cursor-pointer ${tab === 'entrybook' ? 'bg-indigo-600 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}
          >
            Entrybook Vouchers
          </button>
          <button
            onClick={() => setTab('accounts')}
            className={`px-4 py-2 rounded-lg text-sm font-medium cursor-pointer ${tab === 'accounts' ? 'bg-indigo-600 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}
          >
            Ledger Accounts ({accounts.length})
          </button>
        </div>
      </div>

      {tab === 'entrybook' ? (
        <div className="space-y-6">
          <form onSubmit={submitVoucher} className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
            <h2 className="font-semibold text-slate-900 flex items-center gap-2 text-sm">
              <Plus className="w-4 h-4 text-indigo-600" /> Post New Accounting Voucher
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-6 gap-3 text-sm">
              <div>
                <label className="block text-xs text-slate-500 mb-1">Date</label>
                <input type="date" value={form.entry_date} onChange={e => setForm({ ...form, entry_date: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-lg" required />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Debit Account (Dr)</label>
                <select value={form.debit_account} onChange={e => setForm({ ...form, debit_account: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white">
                  {accounts.map(a => <option key={a.name} value={a.name}>{a.name} ({a.category})</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Credit Account (Cr)</label>
                <select value={form.credit_account} onChange={e => setForm({ ...form, credit_account: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white">
                  {accounts.map(a => <option key={a.name} value={a.name}>{a.name} ({a.category})</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Amount (₹)</label>
                <input type="number" placeholder="0" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-lg" required />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Pay Mode</label>
                <select value={form.pay_mode} onChange={e => setForm({ ...form, pay_mode: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white">
                  {payModes.map(m => <option key={m.id} value={m.name}>{m.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Link Trip (Optional)</label>
                <select value={form.trip_id} onChange={e => setForm({ ...form, trip_id: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white">
                  <option value="">— None —</option>
                  {trips.map(t => <option key={t.id} value={t.id}>{t.trip_no} ({t.party_name})</option>)}
                </select>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <input
                type="text"
                placeholder="Voucher narration / remark..."
                value={form.remark}
                onChange={e => setForm({ ...form, remark: e.target.value })}
                className="flex-1 min-w-[240px] px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
              {form.trip_id && (
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input type="checkbox" checked={form.update_trip_received} onChange={e => setForm({ ...form, update_trip_received: e.target.checked })} />
                  Also add to Trip Received Amt
                </label>
              )}
              <button type="submit" className="px-5 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 cursor-pointer">
                Post Voucher
              </button>
            </div>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-3 px-3">V-No</th>
                  <th className="py-3 px-3">Date</th>
                  <th className="py-3 px-3">Debit Party (Dr)</th>
                  <th className="py-3 px-3">Credit Party (Cr)</th>
                  <th className="py-3 px-3">Mode / Trip</th>
                  <th className="py-3 px-3 text-right">Amount</th>
                  <th className="py-3 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {entries.map(e => (
                  <tr key={e.id} className="hover:bg-slate-50">
                    <td className="py-3 px-3 font-semibold text-indigo-600">{e.voucher_no}</td>
                    <td className="py-3 px-3 tabular-nums text-slate-600">{e.entry_date}</td>
                    <td className="py-3 px-3 font-medium text-slate-900">{e.debit_account}</td>
                    <td className="py-3 px-3 font-medium text-slate-700">{e.credit_account}</td>
                    <td className="py-3 px-3">
                      <div className="text-xs text-slate-600">{e.pay_mode} {e.trip_no ? `• ${e.trip_no}` : ''}</div>
                      <div className="text-xs text-slate-400">{e.remark}</div>
                    </td>
                    <td className="py-3 px-3 text-right font-semibold tabular-nums">{fmtINR(e.amount)}</td>
                    <td className="py-3 px-3 text-right">
                      <button onClick={() => deleteEntry(e.id)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded cursor-pointer">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-3 px-3">Ledger Account</th>
                <th className="py-3 px-3">Category</th>
                <th className="py-3 px-3 text-right">Opening Bal</th>
                <th className="py-3 px-3 text-right">Debit (Dr)</th>
                <th className="py-3 px-3 text-right">Credit (Cr)</th>
                <th className="py-3 px-3 text-right">Closing Bal</th>
                <th className="py-3 px-3 text-right">Entries</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {accounts.map((a, i) => (
                <tr key={i} className="hover:bg-slate-50">
                  <td className="py-3 px-3 font-semibold text-slate-900 flex items-center gap-2">
                    <BookOpen className="w-3.5 h-3.5 text-slate-400" /> {a.name}
                  </td>
                  <td className="py-3 px-3">
                    <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-700">{a.category}</span>
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums text-slate-600">
                    {fmtINR(a.open_bal)} <span className="text-[10px] text-slate-400">{a.open_type}</span>
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums">{fmtINR(a.debit_amt)}</td>
                  <td className="py-3 px-3 text-right tabular-nums">{fmtINR(a.credit_amt)}</td>
                  <td className="py-3 px-3 text-right font-semibold tabular-nums">
                    {fmtINR(a.closing_bal)}{' '}
                    <span className={`text-[10px] px-1.5 py-0.5 rounded ${a.closing_type === 'DR' ? 'bg-blue-50 text-blue-700' : a.closing_type === 'CR' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                      {a.closing_type}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums text-slate-500">{a.entry_count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
