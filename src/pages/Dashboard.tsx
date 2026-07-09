import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { Loader } from '../components/Loader';
import { 
  Sun, 
  Moon, 
  UserCheck, 
  MapPin, 
  Megaphone,
  TrendingUp,
  ClipboardList,
  ShieldCheck,
  ChevronRight
} from 'lucide-react';

interface DashboardStats {
  morning: { assigned: number; accepted: number; outForDelivery: number; delivered: number; failed: number; delayed: number };
  evening: { assigned: number; accepted: number; outForDelivery: number; delivered: number; failed: number; delayed: number };
  totalPending: number;
  totalCompleted: number;
  totalFailed: number;
  totalDelayed: number;
  completionRate: number;
}

interface Announcement {
  id: string;
  title: string;
  message: string;
  created_at: string;
}

interface DashboardData {
  agent: {
    name: string;
    phone: string;
    vehicle_details: string;
    assigned_zone: string;
    availability: string;
    profile_photo_url?: string;
  };
  stats: DashboardStats;
  announcements: Announcement[];
  shiftTimings: { morning: string; evening: string };
}

export const Dashboard: React.FC = () => {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const navigate = useNavigate();

  const fetchDashboardData = async () => {
    try {
      const res = await api.get('/agent/dashboard/summary');
      setData(res.data);
    } catch (err) {
      console.warn('Failed to load dashboard summary.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const handleToggleAvailability = async () => {
    if (!data) return;
    setAvailabilityLoading(true);
    const options = ['On Duty', 'Off Duty', 'On Leave'];
    const currentIndex = options.indexOf(data.agent.availability);
    const nextAvailability = options[(currentIndex + 1) % options.length];
    
    try {
      const res = await api.put('/agent/availability', { availability: nextAvailability });
      setData(prev => prev ? {
        ...prev,
        agent: { ...prev.agent, availability: res.data.availability }
      } : null);
    } catch (err) {
      // Local fallback
      setData(prev => prev ? {
        ...prev,
        agent: { ...prev.agent, availability: nextAvailability }
      } : null);
    } finally {
      setAvailabilityLoading(false);
    }
  };

  if (loading) return <Loader fullScreen message="Loading dashboard statistics..." />;
  if (!data) return <div className="p-8 text-center text-rose-500">Error loading dashboard summary.</div>;

  const { agent, stats, announcements, shiftTimings } = data;

  return (
    <div className="space-y-6 pb-24 md:pb-6">
      {/* Welcome Hero Card */}
      <section className="bg-slate-900 text-white rounded-3xl p-6 md:p-8 relative overflow-hidden shadow-xl shadow-slate-900/10">
        {/* Decorative elements */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-brand-500/10 rounded-full blur-3xl -mr-16 -mt-16 pointer-events-none"></div>
        <div className="absolute bottom-0 left-0 w-48 h-48 bg-emerald-500/5 rounded-full blur-2xl -ml-16 -mb-16 pointer-events-none"></div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="flex items-center space-x-4">
            <img 
              src={agent.profile_photo_url || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256'} 
              alt={agent.name} 
              className="h-16 w-16 rounded-2xl object-cover border-2 border-slate-700 shadow-md"
            />
            <div>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/20 mb-1">
                <ShieldCheck size={12} className="mr-1" /> Verified Agent
              </span>
              <h1 className="text-2xl font-bold font-sans tracking-tight text-white">{agent.name}</h1>
              <p className="text-xs text-slate-400 flex items-center mt-1">
                <MapPin size={12} className="mr-1 text-slate-500" /> {agent.assigned_zone}
              </p>
            </div>
          </div>

          {/* Availability Switch */}
          <div className="flex items-center bg-slate-800/80 border border-slate-700/80 rounded-2xl p-3 md:px-5">
            <div className="mr-4">
              <p className="text-[10px] uppercase font-bold tracking-wider text-slate-500">Current Status</p>
              <p className={`text-sm font-extrabold mt-0.5 ${
                agent.availability === 'On Duty' ? 'text-emerald-400' :
                agent.availability === 'Off Duty' ? 'text-amber-400' : 'text-rose-400'
              }`}>
                {agent.availability}
              </p>
            </div>
            <button
              onClick={handleToggleAvailability}
              disabled={availabilityLoading}
              className={`px-4 py-2 text-xs font-bold rounded-xl transition-all ${
                agent.availability === 'On Duty' 
                  ? 'bg-emerald-500 hover:bg-emerald-600 text-white shadow-lg shadow-emerald-500/15' 
                  : 'bg-slate-700 hover:bg-slate-650 text-slate-200'
              }`}
            >
              {availabilityLoading ? '...' : 'Toggle'}
            </button>
          </div>
        </div>
      </section>

      {/* Main Grid: Shift metrics & Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Morning Shift Card */}
        <div className="glass-card rounded-3xl p-6 glass-shadow border relative overflow-hidden flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800/80">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 rounded-xl bg-orange-100 dark:bg-orange-950/40 text-orange-500">
                  <Sun size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-800 dark:text-white">Morning Shift</h3>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">{shiftTimings.morning}</p>
                </div>
              </div>
              <span className="text-xs font-bold text-brand-500 bg-brand-50 dark:bg-brand-950/20 px-2.5 py-1 rounded-lg">Active</span>
            </div>
            <div className="grid grid-cols-3 gap-4 mt-5 text-center">
              <div className="bg-slate-50 dark:bg-slate-900/30 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800/50">
                <span className="text-[10px] font-bold text-slate-500">Pending</span>
                <p className="text-xl font-extrabold text-slate-800 dark:text-white mt-1">
                  {stats.morning.assigned + stats.morning.accepted + stats.morning.outForDelivery}
                </p>
              </div>
              <div className="bg-emerald-50/30 dark:bg-emerald-950/10 p-2.5 rounded-xl border border-emerald-100/50 dark:border-emerald-950/20">
                <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-500">Completed</span>
                <p className="text-xl font-extrabold text-emerald-600 mt-1">{stats.morning.delivered}</p>
              </div>
              <div className="bg-rose-50/30 dark:bg-rose-950/10 p-2.5 rounded-xl border border-rose-100/50 dark:border-rose-950/20">
                <span className="text-[10px] font-bold text-rose-500">Failed</span>
                <p className="text-xl font-extrabold text-rose-500 mt-1">{stats.morning.failed}</p>
              </div>
            </div>
          </div>
          <button 
            onClick={() => navigate('/assignments?shift=Morning')} 
            className="w-full mt-5 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-300 font-bold text-xs rounded-xl flex items-center justify-center transition-colors"
          >
            Manage Deliveries <ChevronRight size={14} className="ml-1" />
          </button>
        </div>

        {/* Evening Shift Card */}
        <div className="glass-card rounded-3xl p-6 glass-shadow border relative overflow-hidden flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800/80">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                  <Moon size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-800 dark:text-white">Evening Shift</h3>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">{shiftTimings.evening}</p>
                </div>
              </div>
              <span className="text-xs font-bold text-slate-400 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg">Pending</span>
            </div>
            <div className="grid grid-cols-3 gap-4 mt-5 text-center">
              <div className="bg-slate-50 dark:bg-slate-900/30 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800/50">
                <span className="text-[10px] font-bold text-slate-500">Pending</span>
                <p className="text-xl font-extrabold text-slate-800 dark:text-white mt-1">
                  {stats.evening.assigned + stats.evening.accepted + stats.evening.outForDelivery}
                </p>
              </div>
              <div className="bg-emerald-50/30 dark:bg-emerald-950/10 p-2.5 rounded-xl border border-emerald-100/50 dark:border-emerald-950/20">
                <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-500">Completed</span>
                <p className="text-xl font-extrabold text-emerald-600 mt-1">{stats.evening.delivered}</p>
              </div>
              <div className="bg-rose-50/30 dark:bg-rose-950/10 p-2.5 rounded-xl border border-rose-100/50 dark:border-rose-950/20">
                <span className="text-[10px] font-bold text-rose-500">Failed</span>
                <p className="text-xl font-extrabold text-rose-500 mt-1">{stats.evening.failed}</p>
              </div>
            </div>
          </div>
          <button 
            onClick={() => navigate('/assignments?shift=Evening')} 
            className="w-full mt-5 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-300 font-bold text-xs rounded-xl flex items-center justify-center transition-colors"
          >
            Manage Deliveries <ChevronRight size={14} className="ml-1" />
          </button>
        </div>

        {/* Performance Circle Summary */}
        <div className="glass-card rounded-3xl p-6 glass-shadow border relative overflow-hidden flex flex-col justify-between items-center text-center">
          <div className="w-full">
            <h3 className="font-bold text-sm text-slate-800 dark:text-white text-left mb-4 flex items-center">
              <TrendingUp size={16} className="mr-2 text-brand-500" /> Performance
            </h3>
            
            {/* Radial progress ring */}
            <div className="relative flex items-center justify-center my-4">
              <svg className="w-32 h-32 transform -rotate-90">
                <circle 
                  cx="64" 
                  cy="64" 
                  r="52" 
                  strokeWidth="8" 
                  stroke="currentColor" 
                  className="text-slate-100 dark:text-slate-800" 
                  fill="transparent" 
                />
                <circle 
                  cx="64" 
                  cy="64" 
                  r="52" 
                  strokeWidth="8" 
                  strokeDasharray={2 * Math.PI * 52}
                  strokeDashoffset={2 * Math.PI * 52 * (1 - stats.completionRate / 100)}
                  strokeLinecap="round"
                  stroke="currentColor" 
                  className="text-brand-500 transition-all duration-1000" 
                  fill="transparent" 
                />
              </svg>
              <div className="absolute flex flex-col items-center">
                <span className="text-2xl font-extrabold text-slate-800 dark:text-white font-sans">
                  {stats.completionRate}%
                </span>
                <span className="text-[9px] uppercase tracking-wider font-bold text-slate-400">Success Rate</span>
              </div>
            </div>
          </div>
          
          <div className="w-full grid grid-cols-2 gap-2 mt-2 pt-3 border-t border-slate-100 dark:border-slate-800/80">
            <div className="text-left">
              <span className="text-[9px] font-bold text-slate-400">TOTAL ORDERS</span>
              <p className="text-sm font-extrabold text-slate-800 dark:text-white">
                {stats.totalPending + stats.totalCompleted + stats.totalFailed + stats.totalDelayed}
              </p>
            </div>
            <div className="text-right">
              <span className="text-[9px] font-bold text-slate-400">COMPLETED</span>
              <p className="text-sm font-extrabold text-emerald-500">{stats.totalCompleted}</p>
            </div>
          </div>
        </div>

      </div>

      {/* Grid: Announcements & Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Admin announcements panel */}
        <div className="glass-card rounded-3xl p-6 glass-shadow border lg:col-span-2">
          <h3 className="font-bold text-sm text-slate-800 dark:text-white mb-4 flex items-center">
            <Megaphone size={16} className="mr-2 text-rose-500 animate-pulse" /> Admin Announcements
          </h3>
          <div className="space-y-3">
            {announcements.length === 0 ? (
              <div className="py-8 text-center text-slate-400 dark:text-slate-500">
                <p className="text-xs">No active announcements from hub manager.</p>
              </div>
            ) : (
              announcements.map((item) => (
                <div key={item.id} className="p-4 bg-slate-50 dark:bg-slate-900/30 rounded-2xl border border-slate-100 dark:border-slate-800/40 relative overflow-hidden">
                  <div className="flex justify-between items-start mb-1">
                    <h4 className="font-bold text-xs text-slate-800 dark:text-white">{item.title}</h4>
                    <span className="text-[9px] text-slate-400 dark:text-slate-500 font-semibold uppercase">
                      {new Date(item.created_at).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mt-1">
                    {item.message}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Quick Actions Panel */}
        <div className="glass-card rounded-3xl p-6 glass-shadow border">
          <h3 className="font-bold text-sm text-slate-800 dark:text-white mb-4">Quick Actions</h3>
          <div className="grid grid-cols-1 gap-3">
            <button
              onClick={() => navigate('/assignments')}
              className="flex items-center justify-between p-3.5 bg-brand-50 hover:bg-brand-100 dark:bg-brand-950/20 dark:hover:bg-brand-950/30 rounded-2xl border border-brand-100/50 dark:border-brand-900/20 text-left transition-all duration-200 hover-scale"
            >
              <div className="flex items-center space-x-3 text-brand-600 dark:text-brand-400">
                <ClipboardList size={18} />
                <span className="text-xs font-bold">Start Deliveries</span>
              </div>
              <ChevronRight size={14} className="text-brand-500" />
            </button>

            <button
              onClick={() => navigate('/profile')}
              className="flex items-center justify-between p-3.5 bg-slate-50 hover:bg-slate-100 dark:bg-slate-900/30 dark:hover:bg-slate-900/65 rounded-2xl border border-slate-200 dark:border-slate-800/80 text-left transition-all duration-200 hover-scale"
            >
              <div className="flex items-center space-x-3 text-slate-700 dark:text-slate-300">
                <UserCheck size={18} />
                <span className="text-xs font-bold">Agent Settings</span>
              </div>
              <ChevronRight size={14} className="text-slate-400" />
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
