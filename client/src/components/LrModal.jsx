import { useState } from 'react';
import { Printer, X } from 'lucide-react';
import { fmtINR } from '../utils/format';

export default function LrModal({ detail, onClose }) {
  const { trip } = detail;
  const [copyType, setCopyType] = useState('CONSIGNOR COPY');
  const [companyName, setCompanyName] = useState('SURYA EXCEL TRANSPORT');
  const [companySub, setCompanySub] = useState('BLOCK - 1, INDUSTRIAL AREA, PART - 3, JAIPUR • Ph: 9898989898');
  const [companyGstin, setCompanyGstin] = useState('27AABCT9988K1Z1');

  const [lrNo, setLrNo] = useState(trip.lr_no || `LR-${trip.trip_no.replace('TRP-', '')}`);
  const [lrDate, setLrDate] = useState(trip.trip_date);
  const [consigneeName, setConsigneeName] = useState(trip.party_name);
  const [consigneeCity, setConsigneeCity] = useState(trip.destination);
  const [goodsDesc, setGoodsDesc] = useState('Industrial / Commercial Goods (As per Invoice)');
  const [packages, setPackages] = useState('1 Lot');
  const [ewayBill, setEwayBill] = useState('');
  const [payBasis, setPayBasis] = useState('TBB (To Be Billed)');
  const [riskType, setRiskType] = useState("AT OWNER'S RISK");
  const [showFreight, setShowFreight] = useState(true);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 print:p-0 print:bg-white print:static" onClick={onClose}>
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[94vh] overflow-y-auto print:shadow-none print:max-h-none" onClick={e => e.stopPropagation()}>
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 border-b border-slate-200 bg-slate-50 print:hidden text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <label className="block text-slate-500 mb-0.5">LR Copy</label>
              <select value={copyType} onChange={e => setCopyType(e.target.value)} className="px-2 py-1 border rounded bg-white">
                <option value="CONSIGNOR COPY">CONSIGNOR COPY</option>
                <option value="CONSIGNEE COPY">CONSIGNEE COPY</option>
                <option value="DRIVER COPY">DRIVER COPY</option>
                <option value="OFFICE COPY">OFFICE COPY</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-500 mb-0.5">Freight Basis</label>
              <select value={payBasis} onChange={e => setPayBasis(e.target.value)} className="px-2 py-1 border rounded bg-white">
                <option value="TBB (To Be Billed)">TBB (To Be Billed)</option>
                <option value="TO PAY">TO PAY</option>
                <option value="PAID">PAID</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-500 mb-0.5">E-Way Bill No</label>
              <input value={ewayBill} onChange={e => setEwayBill(e.target.value)} placeholder="12-digit EWB" className="px-2 py-1 border rounded bg-white w-32" />
            </div>
            <label className="flex items-center gap-1.5 pt-4 cursor-pointer text-slate-700 font-medium">
              <input type="checkbox" checked={showFreight} onChange={e => setShowFreight(e.target.checked)} />
              Show Freight Amt
            </label>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 text-white text-xs font-semibold rounded-lg hover:bg-indigo-700 cursor-pointer">
              <Printer className="w-4 h-4" /> Print / Save Bilty PDF
            </button>
            <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"><X className="w-5 h-5" /></button>
          </div>
        </div>

        {/* Printable Lorry Receipt / Bilty */}
        <div className="p-6 text-xs text-slate-900">
          <div className="flex justify-between items-center mb-1.5">
            <span className="font-extrabold text-base tracking-wide uppercase">LORRY RECEIPT (LR / BILTY)</span>
            <span className="font-bold border border-slate-900 px-2.5 py-0.5 text-[11px]">{copyType}</span>
          </div>
          <div className="border-2 border-slate-900">
            {/* Header */}
            <div className="flex justify-between items-start p-3 border-b-2 border-slate-900 bg-slate-50">
              <div>
                <input value={companyName} onChange={e => setCompanyName(e.target.value)} className="text-lg font-extrabold tracking-wide bg-transparent focus:outline-none w-80" />
                <input value={companySub} onChange={e => setCompanySub(e.target.value)} className="text-[11px] text-slate-600 bg-transparent focus:outline-none w-full block" />
                <div className="text-[11px] mt-0.5">GSTIN: <input value={companyGstin} onChange={e => setCompanyGstin(e.target.value)} className="font-mono font-semibold bg-transparent focus:outline-none" /></div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-sm font-bold uppercase border border-slate-900 px-2.5 py-0.5 inline-block mb-1">{copyType}</div>
                <div className="text-[11px] font-semibold text-indigo-700">LORRY RECEIPT / CONSIGNMENT NOTE</div>
                <div className="text-[10px] text-slate-600">{riskType}</div>
              </div>
            </div>

            {/* LR Metadata & Route */}
            <div className="grid grid-cols-4 border-b border-slate-900 text-[11px]">
              <div className="p-2 border-r border-slate-900">
                <div className="text-[10px] text-slate-500">LR / Bilty No.</div>
                <input value={lrNo} onChange={e => setLrNo(e.target.value)} className="font-bold text-sm w-full bg-transparent focus:outline-none" />
              </div>
              <div className="p-2 border-r border-slate-900">
                <div className="text-[10px] text-slate-500">LR Date</div>
                <input type="date" value={lrDate} onChange={e => setLrDate(e.target.value)} className="font-semibold w-full bg-transparent focus:outline-none" />
              </div>
              <div className="p-2 border-r border-slate-900">
                <div className="text-[10px] text-slate-500">Vehicle No.</div>
                <div className="font-bold text-sm">{trip.veh_no}</div>
                <div className="text-[10px] text-slate-500">{trip.veh_type}</div>
              </div>
              <div className="p-2">
                <div className="text-[10px] text-slate-500">From → To</div>
                <div className="font-bold">{trip.origin} → {trip.destination}</div>
                <div className="text-[10px] text-slate-500">Trip: {trip.trip_no}</div>
              </div>
            </div>

            {/* Consignor & Consignee */}
            <div className="grid grid-cols-2 border-b border-slate-900 text-[11px]">
              <div className="p-2.5 border-r border-slate-900">
                <div className="text-[10px] uppercase font-semibold text-slate-500">Consignor (Sender / Billing Party)</div>
                <div className="font-bold text-sm mt-0.5">{trip.party_name}</div>
                <div className="text-slate-600">{trip.party_city || trip.origin}</div>
                <div className="text-slate-600">GSTIN: <span className="font-mono">{trip.party_gstin || '—'}</span></div>
              </div>
              <div className="p-2.5">
                <div className="text-[10px] uppercase font-semibold text-slate-500">Consignee (Receiver)</div>
                <input value={consigneeName} onChange={e => setConsigneeName(e.target.value)} className="font-bold text-sm w-full bg-transparent focus:outline-none mt-0.5" />
                <input value={consigneeCity} onChange={e => setConsigneeCity(e.target.value)} className="text-slate-600 w-full bg-transparent focus:outline-none" />
                <div className="text-slate-600">Driver: {trip.driver_name || '—'}</div>
              </div>
            </div>

            {/* Goods Table */}
            <table className="w-full border-b border-slate-900 text-[11px]">
              <thead className="bg-slate-100 border-b border-slate-900">
                <tr>
                  <th className="py-1.5 px-2 border-r border-slate-900 text-left w-24">Packages</th>
                  <th className="py-1.5 px-2 border-r border-slate-900 text-left">Description of Goods (Said to Contain)</th>
                  <th className="py-1.5 px-2 border-r border-slate-900 text-right w-28">Actual Wt (MT)</th>
                  <th className="py-1.5 px-2 border-r border-slate-900 text-center w-32">Payment Basis</th>
                  <th className="py-1.5 px-2 text-right w-32">Freight (₹)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="py-3 px-2 border-r border-slate-900">
                    <input value={packages} onChange={e => setPackages(e.target.value)} className="w-full bg-transparent focus:outline-none font-medium" />
                  </td>
                  <td className="py-3 px-2 border-r border-slate-900">
                    <input value={goodsDesc} onChange={e => setGoodsDesc(e.target.value)} className="w-full bg-transparent focus:outline-none font-medium" />
                    <div className="text-[10px] text-slate-500 mt-1">
                      Party Inv No: {trip.inv_no || '—'} {ewayBill ? `• E-Way Bill: ${ewayBill}` : ''}
                    </div>
                  </td>
                  <td className="py-3 px-2 border-r border-slate-900 text-right font-semibold tabular-nums">{trip.load_wt} MT</td>
                  <td className="py-3 px-2 border-r border-slate-900 text-center font-semibold">{payBasis}</td>
                  <td className="py-3 px-2 text-right font-bold tabular-nums">
                    {showFreight ? fmtINR(trip.freight_amt) : 'AS AGREED'}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Signatures */}
            <div className="grid grid-cols-3 text-[10px] p-3 pt-6">
              <div>
                <div className="border-t border-slate-400 inline-block pt-1 pr-8 text-slate-600">Consignor Signature</div>
              </div>
              <div className="text-center">
                <div className="border-t border-slate-400 inline-block pt-1 px-6 text-slate-600">Driver Signature ({trip.driver_name || '—'})</div>
              </div>
              <div className="text-right">
                <div className="font-bold text-slate-800 mb-4">For {companyName}</div>
                <div className="border-t border-slate-400 inline-block pt-1 pl-6 text-slate-600">Booking Clerk / Sign</div>
              </div>
            </div>
          </div>
          <div className="text-center text-[10px] text-slate-500 mt-1.5">
            Goods booked at {riskType}. Subject to local jurisdiction only.
          </div>
        </div>
      </div>
    </div>
  );
}
