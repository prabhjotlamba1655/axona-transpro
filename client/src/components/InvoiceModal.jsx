import { useState } from 'react';
import { Printer, X } from 'lucide-react';
import { fmtINR, fmtNum } from '../utils/format';

function numberToIndianWords(num) {
  const n = Math.round(Number(num) || 0);
  if (n === 0) return 'Zero Rupees Only';
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
    'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const twoDigits = (x) => (x < 20 ? ones[x] : `${tens[Math.floor(x / 10)]}${x % 10 ? ' ' + ones[x % 10] : ''}`);
  const threeDigits = (x) => {
    const h = Math.floor(x / 100);
    const rem = x % 100;
    return `${h ? ones[h] + ' Hundred' : ''}${h && rem ? ' ' : ''}${rem ? twoDigits(rem) : ''}`;
  };

  let val = n;
  const crore = Math.floor(val / 10000000); val %= 10000000;
  const lakh = Math.floor(val / 100000); val %= 100000;
  const thousand = Math.floor(val / 1000); val %= 1000;
  const rest = val;

  const parts = [];
  if (crore) parts.push(`${twoDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (rest) parts.push(threeDigits(rest));

  return `${parts.join(' ')} Rupees Only`;
}

export default function InvoiceModal({ detail, onClose }) {
  const { trip, return_trips } = detail;

  // Company (Seller) editable header
  const [copyType, setCopyType] = useState('ORIGINAL');
  const [companyName, setCompanyName] = useState('SURYA EXCEL TRANSPORT');
  const [companyAddr1, setCompanyAddr1] = useState('BLOCK - 1, INDUSTRIAL AREA, PART - 3');
  const [companyCity, setCompanyCity] = useState('JAIPUR');
  const [companyGstin, setCompanyGstin] = useState('27AABCT9988K1Z1');
  const [companyState, setCompanyState] = useState('RAJASTHAN, 08');
  const [companyContact, setCompanyContact] = useState('9898989898');

  // Invoice metadata
  const [invNo, setInvNo] = useState(trip.inv_no || `INV-${trip.trip_no.replace('TRP-', '')}/26-27`);
  const [invDate, setInvDate] = useState(trip.trip_date);
  const [deliveryNote, setDeliveryNote] = useState(trip.lr_no || '—');
  const [paymentTerms, setPaymentTerms] = useState('NEFT / Cheque');
  const [supplierRef, setSupplierRef] = useState(trip.trip_no);
  const [otherRef, setOtherRef] = useState('—');
  const [buyerOrderNo, setBuyerOrderNo] = useState('—');
  const [buyerOrderDate, setBuyerOrderDate] = useState(trip.trip_date);
  const [despatchDocNo, setDespatchDocNo] = useState(trip.lr_no || '—');
  const [termsOfDelivery, setTermsOfDelivery] = useState('F.O.R. Destination');

  // Tax & charges
  const [taxType, setTaxType] = useState('CGST_SGST'); // 'CGST_SGST' | 'IGST'
  const [gstRate, setGstRate] = useState(5);
  const [overloadAmt, setOverloadAmt] = useState(0);
  const [discountAmt, setDiscountAmt] = useState(trip.shortage_amt + trip.deduction_amt);
  const [includeReturn, setIncludeReturn] = useState(false);

  const rows = [
    {
      sr: 1,
      veh_no: trip.veh_no,
      lr_date: trip.trip_date,
      lr_no: trip.lr_no || '—',
      qty: `${trip.load_wt || 0} MT`,
      freight: trip.freight_amt,
      detention: trip.holding_amt,
      overload: Number(overloadAmt) || 0,
      discount: Number(discountAmt) || 0
    },
    ...(includeReturn
      ? return_trips.map((rt, idx) => ({
          sr: idx + 2,
          veh_no: trip.veh_no,
          lr_date: rt.trip_date,
          lr_no: rt.lr_no || 'RET',
          qty: `${rt.unload_wt || 0} MT`,
          freight: rt.freight_amt,
          detention: rt.holding_amt,
          overload: 0,
          discount: rt.shortage_amt + rt.deduction_amt
        }))
      : [])
  ];

  const sumFreight = rows.reduce((s, r) => s + r.freight, 0);
  const sumDetention = rows.reduce((s, r) => s + r.detention, 0);
  const sumOverload = rows.reduce((s, r) => s + r.overload, 0);
  const sumGross = sumFreight + sumDetention + sumOverload;
  const sumDiscount = rows.reduce((s, r) => s + r.discount, 0);

  const taxableValue = Math.max(0, sumGross - sumDiscount);
  const totalTax = Math.round((taxableValue * gstRate) / 100);
  const cgstAmt = taxType === 'CGST_SGST' ? Math.round(totalTax / 2) : 0;
  const sgstAmt = taxType === 'CGST_SGST' ? totalTax - cgstAmt : 0;
  const igstAmt = taxType === 'IGST' ? totalTax : 0;
  const grandTotal = taxableValue + totalTax;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 print:p-0 print:bg-white print:static">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[94vh] overflow-y-auto print:shadow-none print:max-h-none print:w-full">
        {/* Toolbar (hidden on print) */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 border-b border-slate-200 bg-slate-50 print:hidden text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <label className="block text-slate-500 mb-0.5">Copy</label>
              <select value={copyType} onChange={e => setCopyType(e.target.value)} className="px-2 py-1 border rounded bg-white">
                <option value="ORIGINAL">ORIGINAL</option>
                <option value="DUPLICATE">DUPLICATE</option>
                <option value="TRIPLICATE">TRIPLICATE</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-500 mb-0.5">Tax Type</label>
              <select value={taxType} onChange={e => setTaxType(e.target.value)} className="px-2 py-1 border rounded bg-white">
                <option value="CGST_SGST">CGST + SGST</option>
                <option value="IGST">IGST</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-500 mb-0.5">GST Rate</label>
              <select value={gstRate} onChange={e => setGstRate(Number(e.target.value))} className="px-2 py-1 border rounded bg-white">
                <option value={0}>0% (Exempt / RCM)</option>
                <option value={5}>5% (GTA Forward)</option>
                <option value={12}>12% (GTA ITC)</option>
                <option value={18}>18%</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-500 mb-0.5">Over Load (₹)</label>
              <input type="number" value={overloadAmt} onChange={e => setOverloadAmt(e.target.value)} className="px-2 py-1 border rounded bg-white w-20" />
            </div>
            <div>
              <label className="block text-slate-500 mb-0.5">Discount (₹)</label>
              <input type="number" value={discountAmt} onChange={e => setDiscountAmt(e.target.value)} className="px-2 py-1 border rounded bg-white w-20" />
            </div>
            {return_trips.length > 0 && (
              <label className="flex items-center gap-1.5 pt-4 cursor-pointer text-slate-700 font-medium">
                <input type="checkbox" checked={includeReturn} onChange={e => setIncludeReturn(e.target.checked)} />
                Include Return Load
              </label>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 text-white text-xs font-semibold rounded-lg hover:bg-indigo-700 cursor-pointer"
            >
              <Printer className="w-4 h-4" /> Print / Save PDF
            </button>
            <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* INVOICE.SOFT(2).xlsb Template Layout */}
        <div className="p-6 text-xs text-slate-900">
          <div className="flex justify-between items-center mb-1">
            <span className="font-bold text-sm tracking-wide uppercase">Tax Invoice</span>
            <span className="font-semibold border border-slate-400 px-2 py-0.5 text-[11px]">{copyType}</span>
          </div>

          {/* Outer Box */}
          <div className="border border-slate-800">
            {/* Top Split: Seller + Buyer (Left) | Invoice Meta Grid (Right) */}
            <div className="grid grid-cols-12 border-b border-slate-800">
              {/* Left Column */}
              <div className="col-span-6 border-r border-slate-800 flex flex-col">
                <div className="p-2.5 border-b border-slate-800 space-y-0.5">
                  <input
                    value={companyName}
                    onChange={e => setCompanyName(e.target.value)}
                    className="font-bold text-sm text-slate-900 w-full bg-transparent focus:outline-none"
                  />
                  <input
                    value={companyAddr1}
                    onChange={e => setCompanyAddr1(e.target.value)}
                    className="text-[11px] text-slate-700 w-full bg-transparent focus:outline-none"
                  />
                  <input
                    value={companyCity}
                    onChange={e => setCompanyCity(e.target.value)}
                    className="text-[11px] text-slate-700 w-full bg-transparent focus:outline-none"
                  />
                  <div className="flex gap-1 text-[11px]">
                    <span className="text-slate-600">GSTIN/UIN :</span>
                    <input value={companyGstin} onChange={e => setCompanyGstin(e.target.value)} className="font-mono font-semibold bg-transparent focus:outline-none flex-1" />
                  </div>
                  <div className="flex gap-1 text-[11px]">
                    <span className="text-slate-600">State Name :</span>
                    <input value={companyState} onChange={e => setCompanyState(e.target.value)} className="bg-transparent focus:outline-none flex-1" />
                  </div>
                  <div className="flex gap-1 text-[11px]">
                    <span className="text-slate-600">Contact :</span>
                    <input value={companyContact} onChange={e => setCompanyContact(e.target.value)} className="bg-transparent focus:outline-none flex-1" />
                  </div>
                </div>

                {/* Buyer Block */}
                <div className="p-2.5 space-y-0.5 flex-1">
                  <div className="text-[10px] uppercase font-semibold text-slate-500">Buyer (Bill To)</div>
                  <div className="font-bold text-sm text-slate-900">{trip.party_name}</div>
                  <div className="text-[11px] text-slate-700">{trip.party_city || '—'}</div>
                  <div className="text-[11px]">
                    <span className="text-slate-600">GSTIN/UIN : </span>
                    <span className="font-mono font-semibold">{trip.party_gstin || '—'}</span>
                  </div>
                  <div className="text-[11px]">
                    <span className="text-slate-600">Contact : </span>
                    <span>{trip.party_contact || '—'}</span>
                  </div>
                </div>
              </div>

              {/* Right Column: Tally-style 2-col Metadata Grid */}
              <div className="col-span-6 grid grid-cols-2 text-[11px]">
                <MetaCell label="Invoice No." value={invNo} onChange={setInvNo} borderR borderB bold />
                <MetaCell label="Dated" value={invDate} onChange={setInvDate} type="date" borderB bold />
                <MetaCell label="Delivery - Note" value={deliveryNote} onChange={setDeliveryNote} borderR borderB />
                <MetaCell label="Mode / Terms of Payment" value={paymentTerms} onChange={setPaymentTerms} borderB />
                <MetaCell label="Supplier's Ref" value={supplierRef} onChange={setSupplierRef} borderR borderB />
                <MetaCell label="Other Reference(s)" value={otherRef} onChange={setOtherRef} borderB />
                <MetaCell label="Buyer's Order No" value={buyerOrderNo} onChange={setBuyerOrderNo} borderR borderB />
                <MetaCell label="Dated" value={buyerOrderDate} onChange={setBuyerOrderDate} type="date" borderB />
                <MetaCell label="Despatch Document No." value={despatchDocNo} onChange={setDespatchDocNo} borderR borderB />
                <MetaCell label="Delivery Note Date" value={trip.trip_date} readOnly borderB />
                <div className="p-1.5 border-r border-b border-slate-800">
                  <div className="text-[10px] text-slate-500">FROM</div>
                  <div className="font-semibold">{trip.origin}</div>
                </div>
                <div className="p-1.5 border-b border-slate-800">
                  <div className="text-[10px] text-slate-500">Destination</div>
                  <div className="font-semibold">{trip.destination}</div>
                </div>
                <div className="col-span-2 p-1.5">
                  <div className="text-[10px] text-slate-500">Terms of Delivery ({trip.origin} - {trip.destination})</div>
                  <input value={termsOfDelivery} onChange={e => setTermsOfDelivery(e.target.value)} className="w-full font-medium bg-transparent focus:outline-none" />
                </div>
              </div>
            </div>

            {/* Line Items Table (matching Row 54 of INVOICE.SOFT) */}
            <table className="w-full border-b border-slate-800 text-[11px]">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-800 text-slate-700">
                  <th className="py-1.5 px-2 border-r border-slate-800 text-center w-8">SR</th>
                  <th className="py-1.5 px-2 border-r border-slate-800 text-left">VEH NO</th>
                  <th className="py-1.5 px-2 border-r border-slate-800 text-left">LR DATE</th>
                  <th className="py-1.5 px-2 border-r border-slate-800 text-left">LR NO</th>
                  <th className="py-1.5 px-2 border-r border-slate-800 text-right">QTY</th>
                  <th className="py-1.5 px-2 border-r border-slate-800 text-right">FREIGHT</th>
                  <th className="py-1.5 px-2 border-r border-slate-800 text-right">DETENSION</th>
                  <th className="py-1.5 px-2 border-r border-slate-800 text-right">OVER LOAD</th>
                  <th className="py-1.5 px-2 border-r border-slate-800 text-right">TOTAL FREIGHT</th>
                  <th className="py-1.5 px-2 text-right">DISCOUNT</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(r => {
                  const rowTotal = r.freight + r.detention + r.overload;
                  return (
                    <tr key={r.sr} className="border-b border-slate-300">
                      <td className="py-2 px-2 border-r border-slate-800 text-center">{r.sr}</td>
                      <td className="py-2 px-2 border-r border-slate-800 font-semibold">{r.veh_no}</td>
                      <td className="py-2 px-2 border-r border-slate-800 tabular-nums">{r.lr_date}</td>
                      <td className="py-2 px-2 border-r border-slate-800">{r.lr_no}</td>
                      <td className="py-2 px-2 border-r border-slate-800 text-right tabular-nums">{r.qty}</td>
                      <td className="py-2 px-2 border-r border-slate-800 text-right tabular-nums">{fmtNum(r.freight)}</td>
                      <td className="py-2 px-2 border-r border-slate-800 text-right tabular-nums">{fmtNum(r.detention)}</td>
                      <td className="py-2 px-2 border-r border-slate-800 text-right tabular-nums">{fmtNum(r.overload)}</td>
                      <td className="py-2 px-2 border-r border-slate-800 text-right tabular-nums font-semibold">{fmtNum(rowTotal)}</td>
                      <td className="py-2 px-2 text-right tabular-nums">{fmtNum(r.discount)}</td>
                    </tr>
                  );
                })}
                {/* Subtotals / Deductions / GST */}
                <tr className="border-b border-slate-300 bg-slate-50/60">
                  <td colSpan={5} className="py-1.5 px-2 border-r border-slate-800 text-right font-semibold">Sub-Total</td>
                  <td className="py-1.5 px-2 border-r border-slate-800 text-right tabular-nums font-semibold">{fmtNum(sumFreight)}</td>
                  <td className="py-1.5 px-2 border-r border-slate-800 text-right tabular-nums font-semibold">{fmtNum(sumDetention)}</td>
                  <td className="py-1.5 px-2 border-r border-slate-800 text-right tabular-nums font-semibold">{fmtNum(sumOverload)}</td>
                  <td className="py-1.5 px-2 border-r border-slate-800 text-right tabular-nums font-semibold">{fmtNum(sumGross)}</td>
                  <td className="py-1.5 px-2 text-right tabular-nums font-semibold">{fmtNum(sumDiscount)}</td>
                </tr>
                <tr className="border-b border-slate-300">
                  <td colSpan={8} className="py-1.5 px-2 border-r border-slate-800 text-right">Less : Discount / Shortage Allowed</td>
                  <td className="py-1.5 px-2 border-r border-slate-800 text-right tabular-nums text-rose-700">-{fmtNum(sumDiscount)}</td>
                  <td className="py-1.5 px-2" />
                </tr>
                <tr className="border-b border-slate-300">
                  <td colSpan={8} className="py-1.5 px-2 border-r border-slate-800 text-right">
                    {taxType === 'CGST_SGST' ? `Output GST (CGST ${gstRate / 2}% + SGST ${gstRate / 2}%)` : `Output GST (IGST ${gstRate}%)`}
                  </td>
                  <td className="py-1.5 px-2 border-r border-slate-800 text-right tabular-nums">{fmtNum(totalTax)}</td>
                  <td className="py-1.5 px-2 text-right text-[10px] text-slate-500">GST {gstRate}%</td>
                </tr>
                <tr className="bg-slate-100 font-bold text-xs">
                  <td colSpan={8} className="py-2 px-2 border-r border-slate-800 text-right">Total &gt;&gt;</td>
                  <td className="py-2 px-2 border-r border-slate-800 text-right tabular-nums">{fmtINR(grandTotal)}</td>
                  <td className="py-2 px-2" />
                </tr>
              </tbody>
            </table>

            {/* Tax Summary Breakdown (matching Rows 80-87 of INVOICE.SOFT) */}
            <table className="w-full border-b border-slate-800 text-[11px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-800 text-slate-700">
                  <th rowSpan={2} className="py-1 px-2 border-r border-slate-800 text-left">SAC / HSN (996511)</th>
                  <th rowSpan={2} className="py-1 px-2 border-r border-slate-800 text-right">Taxable Value</th>
                  {taxType === 'CGST_SGST' ? (
                    <>
                      <th colSpan={2} className="py-1 px-2 border-r border-slate-800 text-center border-b">Central-Tax</th>
                      <th colSpan={2} className="py-1 px-2 border-r border-slate-800 text-center border-b">State-Tax</th>
                    </>
                  ) : (
                    <th colSpan={2} className="py-1 px-2 border-r border-slate-800 text-center border-b">Integrated-Tax (IGST)</th>
                  )}
                  <th rowSpan={2} className="py-1 px-2 text-right">Total Tax Amount</th>
                </tr>
                <tr className="bg-slate-50 border-b border-slate-800 text-[10px]">
                  {taxType === 'CGST_SGST' ? (
                    <>
                      <th className="py-0.5 px-2 border-r border-slate-800 text-right">Rate</th>
                      <th className="py-0.5 px-2 border-r border-slate-800 text-right">Amount</th>
                      <th className="py-0.5 px-2 border-r border-slate-800 text-right">Rate</th>
                      <th className="py-0.5 px-2 border-r border-slate-800 text-right">Amount</th>
                    </>
                  ) : (
                    <>
                      <th className="py-0.5 px-2 border-r border-slate-800 text-right">Rate</th>
                      <th className="py-0.5 px-2 border-r border-slate-800 text-right">Amount</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="py-1.5 px-2 border-r border-slate-800 font-medium">Goods Transport Agency</td>
                  <td className="py-1.5 px-2 border-r border-slate-800 text-right tabular-nums">{fmtINR(taxableValue)}</td>
                  {taxType === 'CGST_SGST' ? (
                    <>
                      <td className="py-1.5 px-2 border-r border-slate-800 text-right">{gstRate / 2}%</td>
                      <td className="py-1.5 px-2 border-r border-slate-800 text-right tabular-nums">{fmtINR(cgstAmt)}</td>
                      <td className="py-1.5 px-2 border-r border-slate-800 text-right">{gstRate / 2}%</td>
                      <td className="py-1.5 px-2 border-r border-slate-800 text-right tabular-nums">{fmtINR(sgstAmt)}</td>
                    </>
                  ) : (
                    <>
                      <td className="py-1.5 px-2 border-r border-slate-800 text-right">{gstRate}%</td>
                      <td className="py-1.5 px-2 border-r border-slate-800 text-right tabular-nums">{fmtINR(igstAmt)}</td>
                    </>
                  )}
                  <td className="py-1.5 px-2 text-right tabular-nums font-semibold">{fmtINR(totalTax)}</td>
                </tr>
              </tbody>
            </table>

            {/* Amount in Words */}
            <div className="p-2.5 border-b border-slate-800 text-[11px]">
              <span className="text-slate-500">Invoice Amt (in Words) : </span>
              <span className="font-bold text-slate-900">{numberToIndianWords(grandTotal)}</span>
            </div>

            {/* Declaration & Signatory */}
            <div className="grid grid-cols-12">
              <div className="col-span-7 p-2.5 border-r border-slate-800 text-[10px] text-slate-600">
                <div className="font-bold text-slate-800 underline mb-1">Declaration</div>
                <p>
                  We declare that this invoice shows the actual price of the goods/services described
                  and that all particulars are true and correct.
                </p>
              </div>
              <div className="col-span-5 p-2.5 flex flex-col justify-between text-right text-[11px]">
                <div className="font-bold text-slate-900">For {companyName}</div>
                <div className="mt-8 pt-1 border-t border-slate-400 inline-block ml-auto px-4 text-slate-600">
                  Authorised Sign
                </div>
              </div>
            </div>
          </div>

          <div className="text-center text-[10px] text-slate-500 mt-2">
            This is Computer Generated Invoice
          </div>
        </div>
      </div>
    </div>
  );
}

function MetaCell({ label, value, onChange, type = 'text', borderR, borderB, bold, readOnly }) {
  return (
    <div className={`p-1.5 ${borderR ? 'border-r border-slate-800' : ''} ${borderB ? 'border-b border-slate-800' : ''}`}>
      <div className="text-[10px] text-slate-500">{label}</div>
      {readOnly ? (
        <div className={bold ? 'font-bold' : 'font-medium'}>{value}</div>
      ) : (
        <input
          type={type}
          value={value}
          onChange={e => onChange(e.target.value)}
          className={`w-full bg-transparent focus:outline-none ${bold ? 'font-bold' : 'font-medium'}`}
        />
      )}
    </div>
  );
}
