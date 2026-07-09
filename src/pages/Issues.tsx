import React, { useState, useEffect } from 'react';
import { api } from '../lib/api';
import { Loader } from '../components/Loader';
import { 
  AlertTriangle, 
  Clock, 
  ExternalLink, 
  RotateCw,
  SlidersHorizontal,
  ClipboardList
} from 'lucide-react';

interface Issue {
  id: string;
  assignment_id: string;
  issue_type: 'Spillage' | 'Damage' | 'Delayed Delivery' | 'Wrong Address' | 'Customer Unavailable' | 'Vehicle Breakdown' | string;
  description: string;
  priority: 'Low' | 'Medium' | 'High' | 'Critical';
  evidence_url?: string;
  status: 'Open' | 'In Progress' | 'Resolved';
  reported_at: string;
}

export const Issues: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [priorityFilter, setPriorityFilter] = useState<string>('All');

  const fetchIssues = async () => {
    setLoading(true);
    try {
      const res = await api.get('/agent/issues');
      setIssues(res.data || []);
    } catch (err) {
      console.warn('Failed to load issue logs.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchIssues();
  }, []);

  const getPriorityBadge = (prio: Issue['priority']) => {
    switch (prio) {
      case 'Low':
        return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300';
      case 'Medium':
        return 'bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300';
      case 'High':
        return 'bg-orange-100 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300 border-orange-200';
      case 'Critical':
        return 'bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border-rose-200 animate-pulse';
      default:
        return 'bg-slate-100 text-slate-700';
    }
  };

  const getStatusBadge = (status: Issue['status']) => {
    switch (status) {
      case 'Open':
        return 'bg-rose-50 text-rose-600 border border-rose-200/50 dark:bg-rose-950/20 dark:text-rose-400';
      case 'In Progress':
        return 'bg-amber-50 text-amber-600 border border-amber-200/50 dark:bg-amber-950/20 dark:text-amber-400';
      case 'Resolved':
        return 'bg-emerald-50 text-emerald-600 border border-emerald-200/50 dark:bg-emerald-950/20 dark:text-emerald-400';
      default:
        return 'bg-slate-50 text-slate-600';
    }
  };

  const filteredIssues = issues.filter(item => {
    const matchesStatus = statusFilter === 'All' ? true : item.status === statusFilter;
    const matchesPriority = priorityFilter === 'All' ? true : item.priority === priorityFilter;
    return matchesStatus && matchesPriority;
  });

  return (
    <div className="space-y-6 pb-24 md:pb-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-white font-sans">Reported Issues</h1>
          <p className="text-xs text-slate-500">Transit exceptions, spillage, and damage reports</p>
        </div>
        <button
          onClick={fetchIssues}
          className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors dark:bg-slate-800 dark:text-slate-300"
          title="Refresh issue logs"
        >
          <RotateCw size={16} />
        </button>
      </div>

      {/* Filter HUD */}
      <div className="glass-card rounded-3xl p-5 border glass-shadow flex flex-wrap gap-4 text-left">
        <div className="flex items-center space-x-2.5 text-slate-400 dark:text-slate-500 mr-2">
          <SlidersHorizontal size={16} />
          <span className="text-xs font-bold uppercase tracking-wider">Filters</span>
        </div>

        {/* Status */}
        <div className="flex items-center space-x-2">
          <span className="text-[11px] font-bold text-slate-500">Status:</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-750 bg-slate-50 dark:bg-slate-850 text-slate-750 focus:outline-none focus:ring-2 focus:ring-brand-500"
          >
            <option value="All">All Statuses</option>
            <option value="Open">Open</option>
            <option value="In Progress">In Progress</option>
            <option value="Resolved">Resolved</option>
          </select>
        </div>

        {/* Priority */}
        <div className="flex items-center space-x-2">
          <span className="text-[11px] font-bold text-slate-500">Priority:</span>
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-750 bg-slate-50 dark:bg-slate-850 text-slate-750 focus:outline-none focus:ring-2 focus:ring-brand-500"
          >
            <option value="All">All Priorities</option>
            <option value="Low">Low</option>
            <option value="Medium">Medium</option>
            <option value="High">High</option>
            <option value="Critical">Critical</option>
          </select>
        </div>
      </div>

      {loading && <Loader message="Fetching reported exception logs..." />}

      {/* List */}
      {!loading && (
        filteredIssues.length === 0 ? (
          <div className="py-16 text-center text-slate-400 dark:text-slate-500 glass-card border rounded-3xl p-8 max-w-sm mx-auto">
            <AlertTriangle size={48} className="mx-auto text-slate-300 mb-3" />
            <h3 className="font-bold text-slate-700 dark:text-slate-300 text-sm">No Issues Logged</h3>
            <p className="text-xs text-slate-500 mt-1">There are no reported spillage or damage logs matching these filters.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
            {filteredIssues.map((item) => (
              <div 
                key={item.id}
                className="glass-card rounded-2xl p-5 border border-slate-200/60 dark:border-slate-800/85 hover:border-slate-300 dark:hover:border-slate-700 flex flex-col justify-between"
              >
                {/* Header */}
                <div>
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-850">
                    <div className="flex items-center space-x-2">
                      <span className={`inline-block h-2 w-2 rounded-full ${
                        item.status === 'Open' ? 'bg-rose-500 animate-pulse' :
                        item.status === 'In Progress' ? 'bg-amber-500' : 'bg-emerald-500'
                      }`}></span>
                      <h4 className="font-extrabold text-sm text-slate-800 dark:text-white">
                        {item.issue_type}
                      </h4>
                    </div>
                    <div className="flex space-x-1.5">
                      <span className={`px-2 py-0.5 rounded text-[9px] font-bold ${getPriorityBadge(item.priority)}`}>
                        {item.priority}
                      </span>
                      <span className={`px-2 py-0.5 rounded text-[9px] font-bold ${getStatusBadge(item.status)}`}>
                        {item.status}
                      </span>
                    </div>
                  </div>

                  {/* Body */}
                  <div className="mt-3.5 space-y-2 text-left">
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-sans leading-relaxed">
                      {item.description}
                    </p>
                    <div className="flex items-center space-x-3 text-[10px] font-bold text-slate-400 dark:text-slate-500">
                      <span className="flex items-center"><Clock size={11} className="mr-0.5" /> 
                        {new Date(item.reported_at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </span>
                      <span className="flex items-center"><ClipboardList size={11} className="mr-0.5" /> ID: {item.assignment_id?.substring(0, 8)}</span>
                    </div>
                  </div>
                </div>

                {/* Evidence Photo URL */}
                {item.evidence_url && (
                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 text-left">
                    <a
                      href={item.evidence_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center text-xs font-bold text-brand-500 hover:underline"
                    >
                      View Photo Evidence <ExternalLink size={12} className="ml-1" />
                    </a>
                  </div>
                )}
              </div>
            ))}
          </div>
        )
      )}
    </div>
  );
};
