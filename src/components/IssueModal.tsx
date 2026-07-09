import React, { useState, useEffect } from 'react';
import { api } from '../lib/api';
import { Loader } from './Loader';
import { 
  X, 
  AlertTriangle, 
  Check, 
  Camera 
} from 'lucide-react';

interface IssueModalProps {
  isOpen: boolean;
  onClose: () => void;
  assignmentId: string;
  onSuccess: () => void;
}

export const IssueModal: React.FC<IssueModalProps> = ({ 
  isOpen, 
  onClose, 
  assignmentId, 
  onSuccess 
}) => {
  const [issueType, setIssueType] = useState<string>('Spillage');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<string>('Medium');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const issueTypes = [
    'Spillage', 
    'Damage', 
    'Delayed Delivery', 
    'Wrong Address', 
    'Customer Unavailable', 
    'Vehicle Breakdown'
  ];

  useEffect(() => {
    if (isOpen) {
      setIssueType('Spillage');
      setDescription('');
      setPriority('Medium');
      setPhotoFile(null);
      setPhotoPreview(null);
      setError(null);
    }
  }, [isOpen, assignmentId]);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPhotoFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) {
      setError('Please provide details/description about the issue.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('assignment_id', assignmentId);
      // Map delayed delivery type to backend delayed status if needed
      formData.append('issue_type', issueType === 'Delayed Delivery' ? 'Delayed Delivery' : issueType);
      formData.append('description', description);
      formData.append('priority', priority);
      if (photoFile) {
        formData.append('photo', photoFile);
      }

      await api.post('/agent/issues', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to submit issue report.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm dark:bg-slate-950/60 p-4">
      <div className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl border border-slate-100 dark:border-slate-800/80 glass-shadow flex flex-col max-h-[90vh] relative">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800/80">
          <div className="flex items-center space-x-2 text-rose-500">
            <AlertTriangle size={20} />
            <div>
              <h3 className="font-bold text-base text-slate-800 dark:text-white">Report Transit Issue</h3>
              <p className="text-[11px] text-slate-500">Notify hub manager of exception</p>
            </div>
          </div>
          <button 
            onClick={onClose} 
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 dark:text-slate-500"
          >
            <X size={18} />
          </button>
        </div>

        {/* Loading overlay */}
        {loading && (
          <div className="absolute inset-0 bg-white/70 dark:bg-slate-900/70 z-30 flex items-center justify-center">
            <Loader message="Submitting issue details..." />
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4 flex-1">
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-600 rounded-xl text-xs font-medium dark:bg-rose-950/20 dark:border-rose-900/30 dark:text-rose-400">
              {error}
            </div>
          )}

          {/* Issue Type */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Issue Type
            </label>
            <select
              value={issueType}
              onChange={(e) => setIssueType(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-750 bg-slate-50 dark:bg-slate-850 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              {issueTypes.map((type) => (
                <option key={type} value={type}>{type}</option>
              ))}
            </select>
          </div>

          {/* Priority */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Urgency / Priority
            </label>
            <div className="grid grid-cols-4 gap-2">
              {['Low', 'Medium', 'High', 'Critical'].map((level) => {
                const getPriorityColor = () => {
                  if (level === 'Low') return 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300';
                  if (level === 'Medium') return 'bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-300';
                  if (level === 'High') return 'bg-orange-100 dark:bg-orange-950 text-orange-600 dark:text-orange-300';
                  return 'bg-rose-100 dark:bg-rose-950 text-rose-600 dark:text-rose-300';
                };
                
                const isSelected = priority === level;
                return (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setPriority(level)}
                    className={`py-2 rounded-xl text-[10px] font-bold border transition-all ${
                      isSelected 
                        ? 'border-brand-500 ring-2 ring-brand-500/20 ' + getPriorityColor()
                        : 'border-slate-200 dark:border-slate-850 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-500'
                    }`}
                  >
                    {level}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Description / Notes
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Provide exact details (e.g. 1L pack spilled during sorting, customer out of station...)"
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-750 bg-slate-50 dark:bg-slate-850 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 resize-none"
            />
          </div>

          {/* Photo upload */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Photo Evidence (Optional)
            </label>
            {!photoPreview ? (
              <div className="border-2 border-dashed border-slate-200 dark:border-slate-750 rounded-xl p-4 text-center flex flex-col items-center justify-center bg-slate-50/50 dark:bg-slate-850/30 hover:bg-slate-50 transition-all relative cursor-pointer">
                <Camera size={24} className="text-slate-400 mb-1" />
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400">Snap Photo or Upload File</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                />
              </div>
            ) : (
              <div className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-50 h-32 flex items-center justify-center">
                <img 
                  src={photoPreview} 
                  alt="Evidence Preview" 
                  className="object-contain h-32 w-full"
                />
                <button
                  type="button"
                  onClick={() => { setPhotoFile(null); setPhotoPreview(null); }}
                  className="absolute top-1.5 right-1.5 p-1 bg-black/60 rounded-full text-white hover:bg-black/80 transition-colors"
                >
                  <X size={12} />
                </button>
              </div>
            )}
          </div>

          {/* Footer Action */}
          <div className="flex space-x-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 text-slate-500 font-bold text-xs bg-slate-100 dark:bg-slate-800 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-750 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 py-3 bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs rounded-xl shadow-lg shadow-rose-500/20 transition-all flex items-center justify-center"
            >
              <Check size={16} className="mr-1.5" />
              File Issue
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
