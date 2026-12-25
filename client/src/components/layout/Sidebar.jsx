import { NavLink } from 'react-router-dom';
import {
  Bookmark,
  Compass,
  Database,
  FileDown,
  History,
  LayoutDashboard,
  Search,
  Settings,
  X
} from 'lucide-react';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/generate', label: 'Generate Leads', icon: Search },
  { to: '/leads', label: 'All Leads', icon: Database },
  { to: '/saved', label: 'Saved Leads', icon: Bookmark },
  { to: '/history', label: 'Search History', icon: History },
  { to: '/exports', label: 'Export History', icon: FileDown },
  { to: '/settings', label: 'Settings', icon: Settings }
];

export default function Sidebar({ collapsed, mobileOpen, onCloseMobile }) {
  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex flex-col bg-slate-900 text-slate-300 border-r border-slate-800 transition-all duration-200 lg:static ${
          mobileOpen ? 'translate-x-0 w-60' : '-translate-x-full lg:translate-x-0'
        } ${collapsed ? 'lg:w-16' : 'lg:w-60'}`}
      >
        <div className="h-14 px-4 flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="h-8 w-8 rounded-md bg-blue-600 flex items-center justify-center text-white shrink-0">
              <Compass className="h-4.5 w-4.5" />
            </div>
            {!collapsed && (
              <div className="leading-tight truncate">
                <span className="text-sm font-semibold text-white tracking-tight">
                  LeadScout
                </span>
                <span className="block text-[11px] text-slate-400">
                  B2B Lead Intelligence
                </span>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1 rounded text-slate-400 hover:text-white"
            aria-label="Close navigation menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 px-2.5 py-4 space-y-1 overflow-y-auto" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onCloseMobile}
                title={collapsed ? item.label : undefined}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 h-9 rounded-md text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  } ${collapsed ? 'lg:justify-center lg:px-0' : ''}`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </NavLink>
            );
          })}
        </nav>

        {!collapsed && (
          <div className="p-3 border-t border-slate-800 text-[11px] text-slate-400">
            <p className="font-medium text-slate-300">Open Data Source</p>
            <p className="mt-0.5 leading-relaxed">
              © OpenStreetMap contributors (ODbL)
            </p>
          </div>
        )}
      </aside>
    </>
  );
}

