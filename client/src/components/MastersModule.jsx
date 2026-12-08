import { useEffect, useState } from 'react';
import { Truck, Users, Building2, Handshake } from 'lucide-react';
import { apiFetch, fmtNum } from '../utils/format';

export default function MastersModule() {
  const [tab, setTab] = useState('vehicles');
  const [masters, setMasters] = useState(null);
  const [vehForm, setVehForm] = useState({ veh_no: '', veh_type: '32FT MXL Container', ownership: 'OWN', transporter_id: '', capacity_tons: 18 });
  const [drvForm, setDrvForm] = useState({ name: '', contact: '', license_no: '', fixed_allowance: 3500 });
  const [partyForm, setPartyForm] = useState({ name: '', contact: '', gstin: '', city: '', credit_days: 30 });
  const [transForm, setTransForm] = useState({ name: '', contact: '', gstin: '' });

  const load = () => apiFetch('/api/masters/all').then(setMasters);
  useEffect(() => { load(); }, []);

  if (!masters) return <div className="p-8 text-slate-500">Loading master directories...</div>;

  const tabs = [
    { id: 'vehicles', label: `Vehicles (${masters.vehicles.length})`, icon: Truck },
    { id: 'parties', label: `Clients / Parties (${masters.parties.length})`, icon: Building2 },
    { id: 'drivers', label: `Drivers (${masters.drivers.length})`, icon: Users },
    { id: 'transporters', label: `Transporters (${masters.transporters.length})`, icon: Handshake }
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Master Directories</h1>
        <p className="text-sm text-slate-500">Fleet vehicles, corporate clients, drivers &amp; market vehicle transporters</p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {tabs.map(t => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium cursor-pointer ${
                tab === t.id ? 'bg-indigo-600 text-white' : 'bg-white border border-slate-200 text-slate-700'
              }`}
            >
              <Icon className="w-4 h-4" /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'vehicles' && (
        <div className="space-y-4">
          <form
            onSubmit={async e => {
              e.preventDefault();
              await apiFetch('/api/masters/vehicles', { method: 'POST', body: JSON.stringify(vehForm) });
              setVehForm({ veh_no: '', veh_type: '32FT MXL Container', ownership: 'OWN', transporter_id: '', capacity_tons: 18 });
              load();
            }}
            className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm grid grid-cols-2 md:grid-cols-6 gap-3 text-sm items-end"
          >
            <div>
              <label className="block text-xs text-slate-500 mb-1">Vehicle No</label>
              <input value={vehForm.veh_no} onChange={e => setVehForm({ ...vehForm, veh_no: e.target.value })} placeholder="MH-12-XX-0001" className="w-full px-3 py-2 border rounded-lg" required />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Vehicle Type</label>
              <input value={vehForm.veh_type} onChange={e => setVehForm({ ...vehForm, veh_type: e.target.value })} className="w-full px-3 py-2 border rounded-lg" required />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Ownership</label>
              <select value={vehForm.ownership} onChange={e => setVehForm({ ...vehForm, ownership: e.target.value })} className="w-full px-3 py-2 border rounded-lg bg-white">
                <option value="OWN">OWN FLEET</option>
                <option value="MARKET">MARKET</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Transporter (if Market)</label>
              <select value={vehForm.transporter_id} onChange={e => setVehForm({ ...vehForm, transporter_id: e.target.value })} className="w-full px-3 py-2 border rounded-lg bg-white">
                <option value="">— Own Fleet —</option>
                {masters.transporters.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Capacity (MT)</label>
              <input type="number" value={vehForm.capacity_tons} onChange={e => setVehForm({ ...vehForm, capacity_tons: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
            </div>
            <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 cursor-pointer">+ Add Vehicle</button>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-3 px-4">Vehicle No</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Ownership</th>
                  <th className="py-3 px-4">Transporter</th>
                  <th className="py-3 px-4 text-right">Capacity (MT)</th>
                  <th className="py-3 px-4 text-right">Odometer (KM)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {masters.vehicles.map(v => (
                  <tr key={v.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-semibold text-slate-900">{v.veh_no}</td>
                    <td className="py-3 px-4">{v.veh_type}</td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${v.ownership === 'OWN' ? 'bg-indigo-100 text-indigo-700' : 'bg-amber-100 text-amber-800'}`}>
                        {v.ownership}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-600">{v.transporter_name || 'Company Owned'}</td>
                    <td className="py-3 px-4 text-right tabular-nums">{v.capacity_tons}</td>
                    <td className="py-3 px-4 text-right tabular-nums">{fmtNum(v.current_km)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'parties' && (
        <div className="space-y-4">
          <form
            onSubmit={async e => {
              e.preventDefault();
              await apiFetch('/api/masters/parties', { method: 'POST', body: JSON.stringify(partyForm) });
              setPartyForm({ name: '', contact: '', gstin: '', city: '', credit_days: 30 });
              load();
            }}
            className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm grid grid-cols-2 md:grid-cols-6 gap-3 text-sm items-end"
          >
            <input value={partyForm.name} onChange={e => setPartyForm({ ...partyForm, name: e.target.value })} placeholder="Client Company Name" className="px-3 py-2 border rounded-lg" required />
            <input value={partyForm.city} onChange={e => setPartyForm({ ...partyForm, city: e.target.value })} placeholder="City" className="px-3 py-2 border rounded-lg" />
            <input value={partyForm.gstin} onChange={e => setPartyForm({ ...partyForm, gstin: e.target.value })} placeholder="GSTIN" className="px-3 py-2 border rounded-lg" />
            <input value={partyForm.contact} onChange={e => setPartyForm({ ...partyForm, contact: e.target.value })} placeholder="Contact Phone" className="px-3 py-2 border rounded-lg" />
            <input type="number" value={partyForm.credit_days} onChange={e => setPartyForm({ ...partyForm, credit_days: e.target.value })} placeholder="Credit Days" className="px-3 py-2 border rounded-lg" />
            <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 cursor-pointer">+ Add Client</button>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-3 px-4">Client Name</th>
                  <th className="py-3 px-4">City</th>
                  <th className="py-3 px-4">GSTIN</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4 text-right">Credit Days</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {masters.parties.map(p => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-semibold text-slate-900">{p.name}</td>
                    <td className="py-3 px-4">{p.city}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600">{p.gstin}</td>
                    <td className="py-3 px-4">{p.contact}</td>
                    <td className="py-3 px-4 text-right">{p.credit_days}d</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'drivers' && (
        <div className="space-y-4">
          <form
            onSubmit={async e => {
              e.preventDefault();
              await apiFetch('/api/masters/drivers', { method: 'POST', body: JSON.stringify(drvForm) });
              setDrvForm({ name: '', contact: '', license_no: '', fixed_allowance: 3500 });
              load();
            }}
            className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm grid grid-cols-2 md:grid-cols-5 gap-3 text-sm items-end"
          >
            <input value={drvForm.name} onChange={e => setDrvForm({ ...drvForm, name: e.target.value })} placeholder="Driver Name" className="px-3 py-2 border rounded-lg" required />
            <input value={drvForm.contact} onChange={e => setDrvForm({ ...drvForm, contact: e.target.value })} placeholder="Mobile" className="px-3 py-2 border rounded-lg" />
            <input value={drvForm.license_no} onChange={e => setDrvForm({ ...drvForm, license_no: e.target.value })} placeholder="License No" className="px-3 py-2 border rounded-lg" />
            <input type="number" value={drvForm.fixed_allowance} onChange={e => setDrvForm({ ...drvForm, fixed_allowance: e.target.value })} placeholder="Trip Allowance ₹" className="px-3 py-2 border rounded-lg" />
            <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 cursor-pointer">+ Add Driver</button>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-3 px-4">Driver Name</th>
                  <th className="py-3 px-4">Mobile</th>
                  <th className="py-3 px-4">License No</th>
                  <th className="py-3 px-4">Sarathi DL</th>
                  <th className="py-3 px-4 text-right">Fixed Trip Allowance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {masters.drivers.map(d => (
                  <tr key={d.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-semibold text-slate-900">{d.name}</td>
                    <td className="py-3 px-4">{d.contact}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600">{d.license_no}</td>
                    <td className="py-3 px-4">
                      {d.dl_verified ? (
                        <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700">
                          Verified ✓ ({d.dl_valid_upto || 'Active'})
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-500">Unverified</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums">₹{fmtNum(d.fixed_allowance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'transporters' && (
        <div className="space-y-4">
          <form
            onSubmit={async e => {
              e.preventDefault();
              await apiFetch('/api/masters/transporters', { method: 'POST', body: JSON.stringify(transForm) });
              setTransForm({ name: '', contact: '', gstin: '' });
              load();
            }}
            className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm grid grid-cols-2 md:grid-cols-4 gap-3 text-sm items-end"
          >
            <input value={transForm.name} onChange={e => setTransForm({ ...transForm, name: e.target.value })} placeholder="Transporter Name" className="px-3 py-2 border rounded-lg" required />
            <input value={transForm.contact} onChange={e => setTransForm({ ...transForm, contact: e.target.value })} placeholder="Contact" className="px-3 py-2 border rounded-lg" />
            <input value={transForm.gstin} onChange={e => setTransForm({ ...transForm, gstin: e.target.value })} placeholder="GSTIN" className="px-3 py-2 border rounded-lg" />
            <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 cursor-pointer">+ Add Transporter</button>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-3 px-4">Transporter / Fleet Broker</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4">GSTIN</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {masters.transporters.map(t => (
                  <tr key={t.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-semibold text-slate-900">{t.name}</td>
                    <td className="py-3 px-4">{t.contact}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600">{t.gstin}</td>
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
