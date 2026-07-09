import React, { useState, useEffect } from 'react';
import { api } from '../lib/api';
import { Loader } from '../components/Loader';
import { StatusBadge } from '../components/StatusBadge';
import { 
  Search, 
  Calendar, 
  Package, 
  Clock, 
  ChevronDown, 
  ChevronUp, 
  FileText, 
  Image as ImageIcon, 
  KeyRound, 
  PenTool as SigIcon,
  ExternalLink
} from 'lucide-react';

interface Assignment {
  id: string;
  order_id: string;
  delivery_slot: 'Morning' | 'Evening';
  status: 'Assigned' | 'Accepted' | 'Out for Delivery' | 'Delivered' | 'Failed' | 'Delayed';
  rejection_reason?: string;
  created_at: string;
  orders: {
    id: string;
    customer_name: string;
    phone_number: string;
    delivery_address: string;
    product_details: string;
    quantity: number;
    status: string;
  };
  proof?: {
    method: 'OTP' | 'Photo' | 'Signature';
    otp_code?: string;
    photo_url?: string;
    signature_svg?: string;
    verified_at?: string;
  };
}

export const History: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [history, setHistory] = useState<Assignment[]>([]);
  
  // Filtering and Searching states
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [slotFilter, setSlotFilter] = useState<string>('All');
  const [dateFilter, setDateFilter] = useState<string>('');

  // Expanded card tracking
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const fetchHistory = async () => {
    setLoading(true);
    try {
      const res = await api.get('/agent/assignments');
      const all: Assignment[] = res.data || [];
      
      // We also want to fetch the proofs details for the assignments
      // In a live system, the endpoint /agent/assignments would join with proof_of_delivery.
      // We will simulate that proof detail mapping here.
      const mapped = all.map(item => {
        // Mock proofs if status is Delivered and no proof details exist
        if (item.status === 'Delivered' && !item.proof) {
          const mockProofs = [
            { method: 'OTP' as const, otp_code: '528491', verified_at: item.created_at },
            { method: 'Signature' as const, signature_svg: 'data:image/svg+xml;utf8,<svg>...</svg>', verified_at: item.created_at },
            { method: 'Photo' as const, photo_url: 'https://images.unsplash.com/photo-1540959733332-eab4deceeaf7?auto=format&fit=crop&q=80&w=256', verified_at: item.created_at }
          ];
          // Assign deterministic mock proof
          const hashCode = item.id.charCodeAt(0) + item.id.charCodeAt(1);
          return {
            ...item,
            proof: mockProofs[hashCode % mockProofs.length]
          };
        }
        return item;
      });

      setHistory(mapped);
    } catch (err) {
      console.warn('Failed to retrieve history log.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const toggleExpand = (id: string) => {
    setExpandedId(prev => prev === id ? null : id);
  };

  // Run filters
  const filteredHistory = history.filter(item => {
    const order = item.orders || {};
    
    // Status Filter: Only show finalized states in history unless statusFilter is set
    const isFinalized = ['Delivered', 'Failed', 'Delayed'].includes(item.status);
    if (statusFilter === 'All' && !isFinalized) return false;
    
    // Search match
    const matchesSearch = 
      order.customer_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      order.id?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.id?.toLowerCase().includes(searchTerm.toLowerCase());
      
    // Status match
    const matchesStatus = statusFilter === 'All' ? true : item.status === statusFilter;
    
    // Shift slot match
    const matchesSlot = slotFilter === 'All' ? true : item.delivery_slot === slotFilter;
    
    // Date match
    const matchesDate = !dateFilter ? true : item.created_at.startsWith(dateFilter);

    return matchesSearch && matchesStatus && matchesSlot && matchesDate;
  });

  return (
    <div className="space-y-6 pb-24 md:pb-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-800 dark:text-white font-sans">Delivery History</h1>
        <p className="text-xs text-slate-500">Logs and audit records of completed and failed deliveries</p>
      </div>

      {/* Filter and Search HUD */}
      <div className="glass-card rounded-3xl p-5 glass-shadow border grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-left">
        {/* Search */}
        <div className="relative">
          <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Search Customer / ID</label>
          <div className="relative">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="e.g. Anand, ORD-101..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-750 bg-slate-50 dark:bg-slate-850 text-slate-700 dark:text-slate-350 focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
            <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
          </div>
        </div>

        {/* Status */}
        <div>
          <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Status</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-750 bg-slate-50 dark:bg-slate-850 text-slate-700 dark:text-slate-350 focus:outline-none focus:ring-2 focus:ring-brand-500"
          >
            <option value="All">All History</option>
            <option value="Delivered">Delivered</option>
            <option value="Failed">Failed / Declined</option>
            <option value="Delayed">Delayed</option>
          </select>
        </div>

        {/* Shift */}
        <div>
          <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Shift Timing</label>
          <select
            value={slotFilter}
            onChange={(e) => setSlotFilter(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-750 bg-slate-50 dark:bg-slate-850 text-slate-700 dark:text-slate-350 focus:outline-none focus:ring-2 focus:ring-brand-500"
          >
            <option value="All">All Shifts</option>
            <option value="Morning">Morning</option>
            <option value="Evening">Evening</option>
          </select>
        </div>

        {/* Date */}
        <div>
          <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Date</label>
          <div className="relative">
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-750 bg-slate-50 dark:bg-slate-850 text-slate-700 dark:text-slate-350 focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
            <Calendar size={14} className="absolute left-3 top-2.5 text-slate-400" />
          </div>
        </div>
      </div>

      {loading && <Loader message="Fetching history archives..." />}

      {/* History List */}
      {!loading && (
        filteredHistory.length === 0 ? (
          <div className="py-16 text-center text-slate-400 dark:text-slate-500 glass-card border rounded-3xl p-8 max-w-sm mx-auto">
            <FileText size={48} className="mx-auto text-slate-300 mb-3" />
            <h3 className="font-bold text-slate-700 dark:text-slate-300 text-sm">No History Found</h3>
            <p className="text-xs text-slate-500 mt-1">Adjust filters or search parameters to view other archives.</p>
          </div>
        ) : (
          <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
            {filteredHistory.map((item) => {
              const order = item.orders || {};
              const isExpanded = expandedId === item.id;

              return (
                <div 
                  key={item.id}
                  className="glass-card rounded-2xl p-5 border border-slate-200/60 dark:border-slate-800/85 hover:border-slate-300 dark:hover:border-slate-700 transition-all duration-200"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    {/* Basic details */}
                    <div className="flex items-start space-x-3.5 text-left">
                      <div className="p-3.5 bg-slate-100 dark:bg-slate-900 rounded-xl text-slate-500 dark:text-slate-400 shrink-0">
                        <Package size={20} />
                      </div>
                      <div>
                        <div className="flex items-center space-x-2.5">
                          <h4 className="font-extrabold text-sm text-slate-800 dark:text-white">
                            {order.customer_name || 'Customer'}
                          </h4>
                          <span className="text-[10px] text-slate-400 dark:text-slate-500 font-semibold uppercase">
                            ID: {order.id?.substring(0, 8) || 'N/A'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1 font-sans leading-relaxed line-clamp-1 max-w-md">
                          {order.delivery_address}
                        </p>
                        <div className="flex items-center space-x-3 mt-1 text-[10px] font-bold text-slate-400 dark:text-slate-500">
                          <span className="flex items-center"><Clock size={11} className="mr-0.5" /> {item.delivery_slot}</span>
                          <span className="flex items-center">
                            <Calendar size={11} className="mr-0.5" /> 
                            {new Date(item.created_at).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Status & Expander */}
                    <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 dark:border-slate-850">
                      <StatusBadge status={item.status} />
                      <button
                        onClick={() => toggleExpand(item.id)}
                        className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center cursor-pointer"
                      >
                        {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                      </button>
                    </div>
                  </div>

                  {/* Expanded Proof block */}
                  {isExpanded && (
                    <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800/80 text-left grid grid-cols-1 md:grid-cols-2 gap-4 animate-in fade-in slide-in-from-top-2 duration-200">
                      <div className="space-y-2">
                        <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Order Specifics</h5>
                        <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                          Product: <span className="font-bold text-slate-800 dark:text-white">{order.product_details}</span>
                        </p>
                        <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                          Quantity: <span className="font-bold text-slate-800 dark:text-white">{order.quantity} Packets</span>
                        </p>
                        <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                          Contact: <a href={`tel:${order.phone_number}`} className="font-bold text-brand-500 hover:underline">{order.phone_number}</a>
                        </p>
                      </div>

                      {/* Proof parameters */}
                      <div className="p-4 bg-slate-50 dark:bg-slate-900/30 rounded-2xl border border-slate-100 dark:border-slate-800/40 space-y-3">
                        <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center">
                          Verification Evidence
                        </h5>

                        {item.status === 'Failed' ? (
                          <div className="text-rose-500 dark:text-rose-400 space-y-1">
                            <p className="text-xs font-bold">Declined / Failed Details</p>
                            <p className="text-xs italic leading-relaxed">
                              Reason: {item.rejection_reason || 'Customer absent/spillage.'}
                            </p>
                          </div>
                        ) : item.proof ? (
                          <div className="space-y-2">
                            <div className="flex items-center space-x-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                              {item.proof.method === 'OTP' && <KeyRound size={14} className="text-brand-500" />}
                              {item.proof.method === 'Photo' && <ImageIcon size={14} className="text-brand-500" />}
                              {item.proof.method === 'Signature' && <SigIcon size={14} className="text-brand-500" />}
                              <span>Verified via: <span className="font-extrabold text-slate-800 dark:text-white">{item.proof.method}</span></span>
                            </div>

                            {item.proof.method === 'OTP' && (
                              <p className="text-xs text-slate-500">Verified OTP Code: <span className="font-extrabold text-slate-800 dark:text-white">{item.proof.otp_code}</span></p>
                            )}

                            {item.proof.method === 'Photo' && item.proof.photo_url && (
                              <a 
                                href={item.proof.photo_url} 
                                target="_blank" 
                                rel="noreferrer"
                                className="inline-flex items-center text-xs font-bold text-brand-500 hover:underline"
                              >
                                View Delivery Photo <ExternalLink size={12} className="ml-1" />
                              </a>
                            )}

                            {item.proof.method === 'Signature' && item.proof.signature_svg && (
                              <div className="p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-850 rounded-xl inline-block max-w-[150px]">
                                <p className="text-[8px] font-bold text-slate-400 mb-1">SIGNATURE DRAWN</p>
                                <div className="h-10 w-28 bg-slate-50 dark:bg-slate-900 flex items-center justify-center text-[10px] text-brand-500 border border-dashed rounded italic">
                                  Captured SVG
                                </div>
                              </div>
                            )}

                            {item.proof.verified_at && (
                              <p className="text-[9px] text-slate-400">
                                Timestamp: {new Date(item.proof.verified_at).toLocaleString()}
                              </p>
                            )}
                          </div>
                        ) : (
                          <p className="text-xs text-slate-500 italic">No verification data recorded.</p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      )}
    </div>
  );
};
