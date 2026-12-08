import { useState } from 'react';
import { Download, Upload, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '../utils/format';

export default function SettingsModule({ currentUser, onSwitchUser }) {
  const [entity, setEntity] = useState('vehicles');
  const [csvText, setCsvText] = useState('');
  const [importMsg, setImportMsg] = useState('');

  const handleImport = async (e) => {
    e.preventDefault();
    setImportMsg('');
    const lines = csvText.trim().split(/\r?\n/).filter(Boolean);
    if (lines.length < 2) return setImportMsg('Please include header row and at least 1 data row.');
    const headers = lines[0].split(',').map(h => h.trim());
    const rows = lines.slice(1).map(line => {
      const vals = line.split(',').map(v => v.trim());
      const obj = {};
      headers.forEach((h, i) => { obj[h] = vals[i] || ''; });
      return obj;
    });
    const res = await apiFetch('/api/admin/import', {
      method: 'POST',
      body: JSON.stringify({ entity, rows })
    });
    setImportMsg(`Imported ${res.inserted} of ${res.total} ${entity} record(s).`);
    setCsvText('');
  };

  const samplePlaceholders = {
    vehicles: 'veh_no,veh_type,ownership,capacity_tons,current_km\nMH-14-AB-1122,32FT MXL Container,OWN,18,45000',
    parties: 'name,contact,gstin,city,credit_days\nMahindra Logistics Ltd,022-28715500,27AAACM1234A1Z1,Mumbai,30',
    drivers: 'name,contact,license_no,fixed_allowance\nRajesh Verma,9820011223,MH12-202000991,3500'
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Admin, Backup &amp; Bulk Import</h1>
        <p className="text-sm text-slate-500">1-click SQLite database backup, CSV master data importer &amp; role-based access control</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Database Backup */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <h2 className="font-semibold text-slate-900 flex items-center gap-2">
            <Download className="w-5 h-5 text-indigo-600" /> 1-Click Database Backup
          </h2>
          <p className="text-sm text-slate-600">
            Download a complete snapshot of your SQLite database (<code>tms.db</code>) including all trips, invoices, ledger vouchers, fleet documents, and stock.
          </p>
          <a
            href="/api/admin/backup"
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700"
          >
            <Download className="w-4 h-4" /> Download Backup (.db)
          </a>
        </div>

        {/* Role-Based Access Switcher */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <h2 className="font-semibold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-600" /> Active Role &amp; Permissions
          </h2>
          <p className="text-sm text-slate-600">
            Signed in as <b>{currentUser.full_name}</b> (<span className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">{currentUser.role}</span>).
            Dispatchers cannot view Company P&amp;L or unlock/delete locked trips.
          </p>
          <div className="flex flex-wrap gap-2">
            {[
              { username: 'admin', label: 'Admin (Full Access)' },
              { username: 'accountant', label: 'Accountant (Billing & P&L)' },
              { username: 'dispatcher', label: 'Dispatcher (Trips Only)' }
            ].map(u => (
              <button
                key={u.username}
                onClick={() => onSwitchUser(u.username)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                  currentUser.username === u.username
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {u.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* CSV Bulk Importer */}
      <form onSubmit={handleImport} className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-semibold text-slate-900 flex items-center gap-2">
            <Upload className="w-5 h-5 text-indigo-600" /> Bulk CSV Importer (Vehicles / Clients / Drivers)
          </h2>
          <select value={entity} onChange={e => setEntity(e.target.value)} className="px-3 py-1.5 border rounded-lg text-sm bg-white">
            <option value="vehicles">Vehicles</option>
            <option value="parties">Clients / Parties</option>
            <option value="drivers">Drivers</option>
          </select>
        </div>
        <textarea
          rows={5}
          value={csvText}
          onChange={e => setCsvText(e.target.value)}
          placeholder={samplePlaceholders[entity]}
          className="w-full p-3 border border-slate-300 rounded-lg font-mono text-xs"
          required
        />
        <div className="flex items-center justify-between">
          {importMsg ? (
            <span className="text-sm text-emerald-700 flex items-center gap-1.5 font-medium">
              <CheckCircle2 className="w-4 h-4" /> {importMsg}
            </span>
          ) : (
            <span className="text-xs text-slate-500">Paste CSV rows exported from Excel (.xlsb / .xlsx) with the header row shown above.</span>
          )}
          <button type="submit" className="px-5 py-2 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 cursor-pointer">
            Import CSV Rows
          </button>
        </div>
      </form>
    </div>
  );
}
