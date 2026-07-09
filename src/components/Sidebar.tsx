import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { 
  LayoutDashboard, 
  ShoppingBag, 
  History, 
  AlertTriangle, 
  User, 
  LogOut,
  Milk
} from 'lucide-react';

export const Sidebar: React.FC = () => {
  const { logout, user } = useAuth();

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/assignments', label: 'Deliveries', icon: ShoppingBag },
    { to: '/history', label: 'History', icon: History },
    { to: '/issues', label: 'Issues', icon: AlertTriangle },
    { to: '/profile', label: 'Profile', icon: User }
  ];

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col w-64 bg-slate-900 border-r border-slate-800 text-slate-300 h-screen fixed top-0 left-0 z-20">
        {/* Brand Header */}
        <div className="flex items-center px-6 py-5 border-b border-slate-800 space-x-3">
          <div className="p-2 rounded-xl bg-brand-500 text-white shadow-lg shadow-brand-500/20 animate-pulse-slow">
            <Milk size={24} />
          </div>
          <div>
            <h1 className="font-extrabold text-xl tracking-tight text-white font-sans">MILZO</h1>
            <p className="text-xs text-brand-400 font-semibold uppercase tracking-wider">Delivery Agent</p>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-4 py-6 space-y-1">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `
                flex items-center px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 group
                ${isActive 
                  ? 'bg-brand-500 text-white shadow-lg shadow-brand-500/10' 
                  : 'hover:bg-slate-800 hover:text-slate-100'}
              `}
            >
              {({ isActive }) => (
                <>
                  <item.icon 
                    size={20} 
                    className={`mr-3 transition-transform duration-200 group-hover:scale-110 ${isActive ? 'text-white' : 'text-slate-400 group-hover:text-slate-300'}`} 
                  />
                  {item.label}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Footer Area */}
        <div className="p-4 border-t border-slate-800">
          <div className="flex items-center justify-between mb-4 px-2">
            <div className="flex items-center space-x-3">
              <div className="h-9 w-9 rounded-full bg-slate-800 flex items-center justify-center text-brand-500 font-bold uppercase ring-1 ring-slate-700">
                {user?.user_metadata?.name?.substring(0, 2) || 'DA'}
              </div>
              <div className="text-left">
                <p className="text-xs font-semibold text-white max-w-[120px] truncate">
                  {user?.user_metadata?.name || 'Delivery Agent'}
                </p>
                <p className="text-[10px] text-slate-500 truncate max-w-[120px]">
                  {user?.email || 'agent@milzo.com'}
                </p>
              </div>
            </div>
          </div>
          <button
            onClick={logout}
            className="flex items-center justify-center w-full px-4 py-2.5 text-sm font-semibold text-rose-400 bg-rose-950/20 hover:bg-rose-950/40 border border-rose-900/30 hover:border-rose-900/50 rounded-xl transition-all duration-200"
          >
            <LogOut size={16} className="mr-2" />
            Logout
          </button>
        </div>
      </aside>

      {/* Mobile Bottom Navigation Bar (one-handed operation design) */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white/95 dark:bg-slate-950/95 border-t border-slate-200 dark:border-slate-800/80 px-2 py-1 flex justify-around items-center z-40 backdrop-blur-md shadow-2xl">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) => `
              flex flex-col items-center justify-center py-1.5 px-3 rounded-xl transition-all duration-200
              ${isActive 
                ? 'text-brand-500 font-semibold' 
                : 'text-slate-500 dark:text-slate-400'}
            `}
          >
            <item.icon size={22} className="mb-0.5" />
            <span className="text-[10px] tracking-wide">{item.label}</span>
          </NavLink>
        ))}
      </div>
    </>
  );
};
