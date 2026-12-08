import { useState } from 'react';
import {
  LayoutDashboard, TrendingUp, Truck, BookOpen, Wrench, Database,
  FileSpreadsheet, Wallet, Settings, Zap
} from 'lucide-react';
import Dashboard from './components/Dashboard';
import PnLAnalytics from './components/PnLAnalytics';
import TripsModule from './components/TripsModule';
import AccountingModule from './components/AccountingModule';
import FleetModule from './components/FleetModule';
import MastersModule from './components/MastersModule';
import SaleBookModule from './components/SaleBookModule';
import DriverKhataModule from './components/DriverKhataModule';
import SettingsModule from './components/SettingsModule';
import UlipModule from './components/UlipModule';
import { apiFetch } from './utils/format';

const NAV = [
  { id: 'dashboard', label: 'Executive Dashboard', icon: LayoutDashboard, roles: ['ADMIN', 'ACCOUNTANT', 'DISPATCHER'] },
  { id: 'pnl', label: 'Profit & Loss Analytics', icon: TrendingUp, roles: ['ADMIN', 'ACCOUNTANT'] },
  { id: 'trips', label: 'Trip Book & Dispatch', icon: Truck, roles: ['ADMIN', 'ACCOUNTANT', 'DISPATCHER'] },
  { id: 'salebook', label: 'Sale Book & Billing', icon: FileSpreadsheet, roles: ['ADMIN', 'ACCOUNTANT'] },
  { id: 'drivers', label: 'Driver Khata', icon: Wallet, roles: ['ADMIN', 'ACCOUNTANT', 'DISPATCHER'] },
  { id: 'accounting', label: 'Ledger & Entrybook', icon: BookOpen, roles: ['ADMIN', 'ACCOUNTANT'] },
  { id: 'fleet', label: 'Fleet, Docs & Stock', icon: Wrench, roles: ['ADMIN', 'ACCOUNTANT', 'DISPATCHER'] },
  { id: 'ulip', label: 'ULIP Compliance & Sync', icon: Zap, roles: ['ADMIN', 'ACCOUNTANT', 'DISPATCHER'] },
  { id: 'masters', label: 'Master Directories', icon: Database, roles: ['ADMIN', 'ACCOUNTANT', 'DISPATCHER'] },
  { id: 'settings', label: 'Admin & Backup', icon: Settings, roles: ['ADMIN', 'ACCOUNTANT', 'DISPATCHER'] }
];

export default function App() {
  const [page, setPage] = useState('dashboard');
  const [currentUser, setCurrentUser] = useState({ username: 'admin', role: 'ADMIN', full_name: 'Fleet Director (Admin)' });

  const switchUser = async (username) => {
    const user = await apiFetch('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ username, password: '1234' })
    });
    setCurrentUser(user);
    if (user.role === 'DISPATCHER' && ['pnl', 'salebook', 'accounting'].includes(page)) {
      setPage('trips');
    }
  };

  const visibleNav = NAV.filter(n => n.roles.includes(currentUser.role));

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Sidebar */}
      <aside className="w-64 bg-slate-900 text-slate-200 flex flex-col shrink-0 print:hidden">
        <div className="px-5 py-5 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-[radial-gradient(circle,rgba(255,255,255,0.24)_0%,transparent_72%)]">
              <img src="/logo.png" alt="Axona Logo" className="w-8 h-8 object-contain" />
            </div>
            <div>
              <div className="font-bold text-white leading-tight">TransSoft Pro</div>
              <div className="text-[11px] text-slate-400 leading-snug">Smart Transport ERP, Billing &amp; P&amp;L</div>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {visibleNav.map(item => {
            const Icon = item.icon;
            const active = page === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setPage(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 text-xs text-slate-400">
          <div className="font-medium text-slate-200">{currentUser.full_name}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Role: {currentUser.role} • SQLite Local</div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 overflow-y-auto">
        <div className="max-w-7xl mx-auto p-6 md:p-8">
          {page === 'dashboard' && <Dashboard onNavigate={setPage} />}
          {page === 'pnl' && <PnLAnalytics />}
          {page === 'trips' && <TripsModule />}
          {page === 'salebook' && <SaleBookModule />}
          {page === 'drivers' && <DriverKhataModule />}
          {page === 'accounting' && <AccountingModule />}
          {page === 'fleet' && <FleetModule />}
          {page === 'ulip' && <UlipModule />}
          {page === 'masters' && <MastersModule />}
          {page === 'settings' && <SettingsModule currentUser={currentUser} onSwitchUser={switchUser} />}
        </div>
      </main>
    </div>
  );
}
