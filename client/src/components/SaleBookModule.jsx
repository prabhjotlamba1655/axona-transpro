import { useEffect, useState } from 'react';
import { FileText, Plus, Printer, Download, Trash2, X } from 'lucide-react';
import { apiFetch, fmtINR, fmtNum, exportExcel } from '../utils/format';

export default function SaleBookModule() {
  const [invoices, setInvoices] = useState([]);
  const [trips, setTrips] = useState([]);
  const [parties, setParties] = useState([]);
  const [partyId, setPartyId] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [invNo, setInvNo] = useState('');
  const [invDate, setInvDate] = useState(new Date().toISOString().slice(0, 10));
  const [taxType, setTaxType] = useState('CGST_SGST');
  const [gstRate, setGstRate] = useState(5);
  const [printInv, setPrintInv] = useState(null);

  const load = () => {
    Promise.all([
      apiFetch('/api/invoices'),
      apiFetch('/api/trips'),
      apiFetch('/api/masters/all')
    ]).then(([invs, trps, mas]) => {
      setInvoices(invs);
      setTrips(trps);
      setParties(mas.parties);
      if (!partyId && mas.parties[0]) setPartyId(String(mas.parties[0].id));
    });
  };

  useEffect(() => { load(); }, []);

  const clientTrips = trips.filter(t => String(t.party_id) === String(partyId));

  const toggleTrip = (id) => {
    setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  };

  const createConsolidated = async (e) => {
    e.preventDefault();
    if (!selectedIds.length) return alert('Select at least one trip');
    const res = await apiFetch('/api/invoices', {
      method: 'POST',
      body: JSON.stringify({
        inv_no: invNo,
        inv_date: invDate,
        party_id: Number(partyId),
        tax_type: taxType,
        gst_rate: Number(gstRate),
        trip_ids: selectedIds
      })
    });
    setSelectedIds([]);
    setInvNo('');
    load();
    const full = await apiFetch(`/api/invoices/${res.id}`);
    setPrintInv(full);
  };

  const openPrint = async (id) => {
    const full = await apiFetch(`/api/invoices/${id}`);
    setPrintInv(full);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Sale Book &amp; Consolidated Billing</h1>
          <p className="text-sm text-slate-500">Multi-trip monthly GST invoicing &amp; GSTR-1 Sale Book register</p>
        </div>
        {invoices.length > 0 && (
          <button
            onClick={() => exportExcel({
              filename: `salebook-${new Date().toISOString().slice(0, 10)}.xlsx`,
              title: 'TransSoft Pro — GST Sale Book Register',
              columns: [
                { header: 'Invoice No', key: 'inv_no', type: 'text' },
                { header: 'Date', key: 'inv_date', type: 'text' },
                { header: 'Client / Party', key: 'party_name', type: 'text' },
                { header: 'GSTIN', key: 'party_gstin', type: 'text' },
                { header: 'Trips', key: 'trip_count', type: 'number' },
                { header: 'Taxable Value (₹)', key: 'taxable_value', type: 'currency' },
                { header: 'GST Rate %', key: 'gst_rate', type: 'percent' },
                { header: 'GST Amount (₹)', key: 'tax_amt', type: 'currency' },
                { header: 'Grand Total (₹)', key: 'grand_total', type: 'currency' }
              ],
              rows: invoices
            })}
            className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-300 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            <Download className="w-4 h-4" /> Export Sale Book (.xlsx)
          </button>
        )}
      </div>

      {/* Multi-Trip Invoice Builder */}
      <form onSubmit={createConsolidated} className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <h2 className="font-semibold text-slate-900 flex items-center gap-2 text-sm">
          <Plus className="w-4 h-4 text-indigo-600" /> Generate Consolidated Multi-Trip Invoice
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-sm">
          <div className="col-span-2 md:col-span-1">
            <label className="block text-xs text-slate-500 mb-1">Client / Party</label>
            <select value={partyId} onChange={e => { setPartyId(e.target.value); setSelectedIds([]); }} className="w-full px-3 py-2 border rounded-lg bg-white">
              {parties.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Invoice No (Auto if blank)</label>
            <input value={invNo} onChange={e => setInvNo(e.target.value)} placeholder="INV-2650/26-27" className="w-full px-3 py-2 border rounded-lg" />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Invoice Date</label>
            <input type="date" value={invDate} onChange={e => setInvDate(e.target.value)} className="w-full px-3 py-2 border rounded-lg" required />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Tax Type</label>
            <select value={taxType} onChange={e => setTaxType(e.target.value)} className="w-full px-3 py-2 border rounded-lg bg-white">
              <option value="CGST_SGST">CGST + SGST</option>
              <option value="IGST">IGST</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">GST Rate</label>
            <select value={gstRate} onChange={e => setGstRate(Number(e.target.value))} className="w-full px-3 py-2 border rounded-lg bg-white">
              <option value={0}>0% (RCM / Exempt)</option>
              <option value={5}>5% (GTA Forward)</option>
              <option value={12}>12% (GTA ITC)</option>
              <option value={18}>18%</option>
            </select>
          </div>
        </div>

        <div className="border border-slate-200 rounded-lg overflow-x-auto max-h-56 overflow-y-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b border-slate-200 uppercase text-slate-500 sticky top-0">
              <tr>
                <th className="py-2 px-3 w-8">Pick</th>
                <th className="py-2 px-3">Trip No</th>
                <th className="py-2 px-3">Date</th>
                <th className="py-2 px-3">Vehicle &amp; LR</th>
                <th className="py-2 px-3">Route</th>
                <th className="py-2 px-3">Current Inv</th>
                <th className="py-2 px-3 text-right">Net Freight</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {clientTrips.map(t => (
                <tr key={t.id} className="hover:bg-slate-50 cursor-pointer" onClick={() => toggleTrip(t.id)}>
                  <td className="py-2 px-3">
                    <input type="checkbox" checked={selectedIds.includes(t.id)} onChange={() => {}} />
                  </td>
                  <td className="py-2 px-3 font-semibold text-indigo-600">{t.trip_no}</td>
                  <td className="py-2 px-3 tabular-nums">{t.trip_date}</td>
                  <td className="py-2 px-3">{t.veh_no} • {t.lr_no || '—'}</td>
                  <td className="py-2 px-3">{t.origin} → {t.destination}</td>
                  <td className="py-2 px-3 text-slate-500">{t.inv_no || 'Unbilled'}</td>
                  <td className="py-2 px-3 text-right tabular-nums font-medium">{fmtINR(t.outbound_net)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-xs text-slate-500">{selectedIds.length} trip(s) selected</span>
          <button type="submit" className="px-5 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 cursor-pointer">
            Generate Consolidated Invoice
          </button>
        </div>
      </form>

      {/* Sale Book Register */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <div className="px-5 py-3.5 border-b border-slate-200 font-semibold text-slate-900 text-sm">
          Sale Book Register ({invoices.length} Invoices)
        </div>
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="py-3 px-3">Invoice No</th>
              <th className="py-3 px-3">Date</th>
              <th className="py-3 px-3">Client / GSTIN</th>
              <th className="py-3 px-3 text-right">Trips</th>
              <th className="py-3 px-3 text-right">Taxable Value</th>
              <th className="py-3 px-3 text-right">GST</th>
              <th className="py-3 px-3 text-right">Grand Total</th>
              <th className="py-3 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {invoices.map(inv => (
              <tr key={inv.id} className="hover:bg-slate-50">
                <td className="py-3 px-3 font-semibold text-indigo-600">{inv.inv_no}</td>
                <td className="py-3 px-3 tabular-nums text-slate-600">{inv.inv_date}</td>
                <td className="py-3 px-3">
                  <div className="font-medium text-slate-900">{inv.party_name}</div>
                  <div className="text-xs font-mono text-slate-500">{inv.party_gstin || '—'}</div>
                </td>
                <td className="py-3 px-3 text-right tabular-nums">{inv.trip_count}</td>
                <td className="py-3 px-3 text-right tabular-nums">{fmtINR(inv.taxable_value)}</td>
                <td className="py-3 px-3 text-right tabular-nums text-slate-600">{fmtINR(inv.tax_amt)} ({inv.gst_rate}%)</td>
                <td className="py-3 px-3 text-right font-bold tabular-nums text-slate-900">{fmtINR(inv.grand_total)}</td>
                <td className="py-3 px-3 text-right whitespace-nowrap">
                  <button onClick={() => openPrint(inv.id)} className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded cursor-pointer" title="View / Print">
                    <FileText className="w-4 h-4" />
                  </button>
                  <button onClick={() => apiFetch(`/api/invoices/${inv.id}`, { method: 'DELETE' }).then(load)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded cursor-pointer ml-1" title="Delete">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Consolidated Printable Invoice Modal */}
      {printInv && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 print:p-0 print:bg-white print:static" onClick={() => setPrintInv(null)}>
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[92vh] overflow-y-auto print:shadow-none print:max-h-none" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4 border-b border-slate-200 bg-slate-50 print:hidden">
              <span className="font-semibold text-sm">Consolidated Tax Invoice — {printInv.invoice.inv_no}</span>
              <div className="flex gap-2">
                <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-indigo-600 text-white text-xs font-semibold rounded-lg cursor-pointer">
                  <Printer className="w-4 h-4" /> Print / Save PDF
                </button>
                <button onClick={() => setPrintInv(null)} className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"><X className="w-5 h-5" /></button>
              </div>
            </div>
            <div className="p-6 text-xs space-y-4">
              <div className="flex justify-between border-b-2 border-slate-800 pb-3">
                <div>
                  <div className="text-lg font-bold">SURYA EXCEL TRANSPORT</div>
                  <div className="text-slate-600">SAC: 996511 (Goods Transport Agency)</div>
                </div>
                <div className="text-right">
                  <div className="font-bold text-sm">TAX INVOICE (CONSOLIDATED)</div>
                  <div>Invoice No: <b>{printInv.invoice.inv_no}</b></div>
                  <div>Date: <b>{printInv.invoice.inv_date}</b></div>
                </div>
              </div>
              <div className="bg-slate-50 p-3 rounded border border-slate-300">
                <div className="text-[10px] uppercase text-slate-500">Buyer (Bill To)</div>
                <div className="font-bold text-sm">{printInv.invoice.party_name}</div>
                <div>{printInv.invoice.party_city} • GSTIN: <span className="font-mono">{printInv.invoice.party_gstin}</span></div>
              </div>
              <table className="w-full border border-slate-800">
                <thead className="bg-slate-100 border-b border-slate-800">
                  <tr>
                    <th className="py-1.5 px-2 border-r border-slate-800">SR</th>
                    <th className="py-1.5 px-2 border-r border-slate-800 text-left">VEH NO</th>
                    <th className="py-1.5 px-2 border-r border-slate-800 text-left">LR DATE</th>
                    <th className="py-1.5 px-2 border-r border-slate-800 text-left">LR NO / ROUTE</th>
                    <th className="py-1.5 px-2 border-r border-slate-800 text-right">WT</th>
                    <th className="py-1.5 px-2 border-r border-slate-800 text-right">FREIGHT</th>
                    <th className="py-1.5 px-2 border-r border-slate-800 text-right">HOLDING</th>
                    <th className="py-1.5 px-2 text-right">DEDUCTION</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-300">
                  {printInv.trips.map((t, idx) => (
                    <tr key={t.id}>
                      <td className="py-1.5 px-2 border-r border-slate-800 text-center">{idx + 1}</td>
                      <td className="py-1.5 px-2 border-r border-slate-800 font-semibold">{t.veh_no}</td>
                      <td className="py-1.5 px-2 border-r border-slate-800">{t.trip_date}</td>
                      <td className="py-1.5 px-2 border-r border-slate-800">{t.lr_no || t.trip_no} ({t.origin} → {t.destination})</td>
                      <td className="py-1.5 px-2 border-r border-slate-800 text-right">{t.load_wt} MT</td>
                      <td className="py-1.5 px-2 border-r border-slate-800 text-right tabular-nums">{fmtNum(t.freight_amt)}</td>
                      <td className="py-1.5 px-2 border-r border-slate-800 text-right tabular-nums">{fmtNum(t.holding_amt)}</td>
                      <td className="py-1.5 px-2 text-right tabular-nums">{fmtNum(t.shortage_amt + t.deduction_amt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="flex justify-end">
                <div className="w-64 space-y-1">
                  <div className="flex justify-between"><span>Taxable Value:</span><b>{fmtINR(printInv.invoice.taxable_value)}</b></div>
                  <div className="flex justify-between"><span>GST ({printInv.invoice.gst_rate}%):</span><b>{fmtINR(printInv.invoice.tax_amt)}</b></div>
                  <div className="flex justify-between border-t border-slate-800 pt-1 text-sm font-bold">
                    <span>Grand Total:</span><span>{fmtINR(printInv.invoice.grand_total)}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
