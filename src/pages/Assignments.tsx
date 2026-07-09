import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { Loader } from '../components/Loader';
import { StatusBadge } from '../components/StatusBadge';
import { ProofModal } from '../components/ProofModal';
import { IssueModal } from '../components/IssueModal';
import { 
  Navigation, 
  Phone, 
  MapPin, 
  Package, 
  Check, 
  X, 
  AlertTriangle,
  Play,
  RotateCw,
  Clock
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
}

export const Assignments: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'All' | 'Morning' | 'Evening'>('All');

  // Modals state
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string | null>(null);
  const [isProofOpen, setIsProofOpen] = useState(false);
  const [isIssueOpen, setIsIssueOpen] = useState(false);

  // Rejection modal state
  const [rejectionId, setRejectionId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  const navigate = useNavigate();

  const fetchAssignments = async () => {
    setLoading(true);
    try {
      const res = await api.get('/agent/assignments');
      setAssignments(res.data || []);
    } catch (err) {
      console.warn('Failed to load assignments.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAssignments();
    
    // Set tab from query parameter if available
    const shiftParam = searchParams.get('shift');
    if (shiftParam === 'Morning' || shiftParam === 'Evening') {
      setActiveTab(shiftParam);
    }
  }, [searchParams]);

  const handleUpdateStatus = async (id: string, status: Assignment['status'], reason?: string) => {
    setLoading(true);
    try {
      await api.put(`/agent/assignments/${id}/status`, { status, rejection_reason: reason });
      setAssignments(prev => 
        prev.map(item => item.id === id ? { ...item, status, rejection_reason: reason } : item)
      );
      if (status === 'Out for Delivery') {
        navigate('/navigation'); // Redirect to map routing sequence immediately!
      }
    } catch (err) {
      console.error('Failed to update status', err);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenProof = (id: string) => {
    setSelectedAssignmentId(id);
    setIsProofOpen(true);
  };

  const handleOpenIssue = (id: string) => {
    setSelectedAssignmentId(id);
    setIsIssueOpen(true);
  };

  const submitRejection = () => {
    if (!rejectionId || !rejectionReason.trim()) return;
    handleUpdateStatus(rejectionId, 'Failed', rejectionReason);
    setRejectionId(null);
    setRejectionReason('');
  };

  const filteredAssignments = assignments.filter(item => {
    if (activeTab === 'All') return true;
    return item.delivery_slot === activeTab;
  });

  return (
    <div className="space-y-6 pb-24 md:pb-6">
      {/* Header and Refresh */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-white font-sans">Assignments</h1>
          <p className="text-xs text-slate-500">Manage shift work orders and execute deliveries</p>
        </div>
        <button
          onClick={fetchAssignments}
          className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors dark:bg-slate-800 dark:text-slate-300"
          title="Refresh assignments"
        >
          <RotateCw size={16} />
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-850">
        {(['All', 'Morning', 'Evening'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`py-3 px-6 text-sm font-bold border-b-2 transition-all cursor-pointer ${
              activeTab === tab
                ? 'border-brand-500 text-brand-600 dark:text-brand-400'
                : 'border-transparent text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
            }`}
          >
            {tab} Shift
          </button>
        ))}
      </div>

      {loading && <Loader message="Fetching delivery orders..." />}

      {/* Grid of Delivery cards */}
      {!loading && (
        filteredAssignments.length === 0 ? (
          <div className="py-16 text-center text-slate-400 dark:text-slate-500 glass-card border rounded-3xl p-8 max-w-sm mx-auto">
            <Package size={48} className="mx-auto text-slate-300 mb-3" />
            <h3 className="font-bold text-slate-700 dark:text-slate-300 text-sm">No Assignments Found</h3>
            <p className="text-xs text-slate-500 mt-1">You have no active orders assigned in this shift window.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
            {filteredAssignments.map((item) => {
              const order = item.orders || {};
              const pendingAction = item.status === 'Assigned';
              const canStart = item.status === 'Accepted';
              const inTransit = item.status === 'Out for Delivery';
              const isFinished = item.status === 'Delivered' || item.status === 'Failed';

              return (
                <div 
                  key={item.id}
                  className={`glass-card rounded-3xl p-6 glass-shadow border flex flex-col justify-between transition-all duration-300 ${
                    inTransit ? 'ring-2 ring-brand-500/50 dark:ring-brand-500/30' : ''
                  }`}
                >
                  {/* Card Header */}
                  <div>
                    <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800/80">
                      <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">ORDER ID</span>
                        <h3 className="font-extrabold text-sm text-slate-800 dark:text-white mt-0.5">
                          {order.id?.substring(0, 8) || 'N/A'}
                        </h3>
                      </div>
                      <div className="flex flex-col items-end">
                        <StatusBadge status={item.status} />
                        <span className="text-[9px] text-slate-400 font-bold mt-1 uppercase flex items-center">
                          <Clock size={10} className="mr-0.5 text-slate-500" /> {item.delivery_slot}
                        </span>
                      </div>
                    </div>

                    {/* Address & Customer details */}
                    <div className="space-y-3 mt-4">
                      <div className="flex items-start text-xs text-slate-600 dark:text-slate-300">
                        <MapPin size={16} className="mr-2 text-slate-400 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-bold text-slate-800 dark:text-white">{order.customer_name || 'Customer'}</p>
                          <p className="mt-0.5 text-slate-500 leading-relaxed font-sans">{order.delivery_address}</p>
                        </div>
                      </div>

                      <div className="flex items-center text-xs text-slate-600 dark:text-slate-300">
                        <Phone size={16} className="mr-2 text-slate-400 shrink-0" />
                        <a href={`tel:${order.phone_number}`} className="font-semibold text-brand-500 hover:underline">
                          {order.phone_number || 'N/A'}
                        </a>
                      </div>

                      {/* Products list */}
                      <div className="bg-slate-50 dark:bg-slate-900/30 p-3 rounded-2xl border border-slate-100 dark:border-slate-800/40 mt-1 flex items-start space-x-3.5">
                        <div className="p-2 bg-brand-50 dark:bg-brand-950/20 text-brand-500 rounded-xl">
                          <Package size={16} />
                        </div>
                        <div>
                          <p className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">Assigned Products</p>
                          <p className="text-xs font-bold text-slate-800 dark:text-white mt-0.5">
                            {order.product_details || '1L Pasteurized Milk'}
                          </p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">Qty: {order.quantity || 1} units</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Actions area */}
                  <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap gap-2.5">
                    {pendingAction && (
                      <>
                        <button
                          onClick={() => setRejectionId(item.id)}
                          className="flex-1 min-w-[100px] py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-500 border border-rose-100 hover:border-rose-200 dark:bg-rose-950/20 dark:text-rose-400 dark:border-rose-900/30 dark:hover:bg-rose-950/30 rounded-xl font-bold text-xs flex items-center justify-center transition-all cursor-pointer"
                        >
                          <X size={14} className="mr-1.5" /> Decline
                        </button>
                        <button
                          onClick={() => handleUpdateStatus(item.id, 'Accepted')}
                          className="flex-1 min-w-[100px] py-2.5 bg-brand-500 hover:bg-brand-600 text-white font-bold text-xs rounded-xl shadow-lg shadow-brand-500/10 flex items-center justify-center transition-all cursor-pointer hover-scale"
                        >
                          <Check size={14} className="mr-1.5" /> Accept
                        </button>
                      </>
                    )}

                    {canStart && (
                      <button
                        onClick={() => handleUpdateStatus(item.id, 'Out for Delivery')}
                        className="w-full py-2.5 bg-brand-500 hover:bg-brand-600 text-white font-bold text-xs rounded-xl shadow-lg shadow-brand-500/15 flex items-center justify-center transition-all hover-scale cursor-pointer"
                      >
                        <Play size={14} className="mr-1.5" /> Start Route Navigation
                      </button>
                    )}

                    {inTransit && (
                      <>
                        <button
                          onClick={() => handleOpenIssue(item.id)}
                          className="flex-1 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-500 border border-rose-100 dark:bg-rose-950/20 dark:text-rose-400 dark:border-rose-900/30 dark:hover:bg-rose-950/35 rounded-xl font-bold text-xs flex items-center justify-center transition-all cursor-pointer"
                        >
                          <AlertTriangle size={14} className="mr-1.5" /> Raise Issue
                        </button>
                        <button
                          onClick={() => handleOpenProof(item.id)}
                          className="flex-1 py-2.5 bg-brand-500 hover:bg-brand-600 text-white font-bold text-xs rounded-xl shadow-lg shadow-brand-500/15 flex items-center justify-center transition-all hover-scale cursor-pointer"
                        >
                          <Check size={14} className="mr-1.5" /> Mark Delivered
                        </button>
                      </>
                    )}

                    {isFinished && (
                      <button
                        disabled
                        className="w-full py-2 bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 font-bold text-xs rounded-xl border border-slate-200/50 dark:border-slate-800 flex items-center justify-center"
                      >
                        Delivery Completed
                      </button>
                    )}

                    {!pendingAction && !isFinished && (
                      <button
                        onClick={() => navigate('/navigation')}
                        className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 font-bold text-xs rounded-xl flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Navigation size={14} className="mr-1.5 text-brand-500" /> View Map Sequence
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {/* Reject Assignment Reason Modal */}
      {rejectionId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm dark:bg-slate-950/60 p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl border border-slate-100 dark:border-slate-800/80 p-6 space-y-4">
            <h3 className="font-bold text-slate-850 dark:text-white">Decline Assignment</h3>
            <p className="text-xs text-slate-500">Please provide a brief reason for declining this order.</p>
            <textarea
              rows={3}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="e.g., Vehicle issue, incorrect zone assignment, slot full..."
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-750 bg-slate-50 dark:bg-slate-850 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 resize-none text-slate-800 dark:text-white"
            />
            <div className="flex space-x-3 pt-2">
              <button
                onClick={() => { setRejectionId(null); setRejectionReason(''); }}
                className="flex-1 py-2.5 text-slate-500 font-bold text-xs bg-slate-100 dark:bg-slate-800 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-750"
              >
                Cancel
              </button>
              <button
                onClick={submitRejection}
                className="flex-1 py-2.5 bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs rounded-xl shadow-lg"
              >
                Decline
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Proof Modal */}
      {selectedAssignmentId && (
        <ProofModal
          isOpen={isProofOpen}
          onClose={() => { setIsProofOpen(false); setSelectedAssignmentId(null); }}
          assignmentId={selectedAssignmentId}
          onSuccess={fetchAssignments}
        />
      )}

      {/* Issue Modal */}
      {selectedAssignmentId && (
        <IssueModal
          isOpen={isIssueOpen}
          onClose={() => { setIsIssueOpen(false); setSelectedAssignmentId(null); }}
          assignmentId={selectedAssignmentId}
          onSuccess={fetchAssignments}
        />
      )}
    </div>
  );
};
