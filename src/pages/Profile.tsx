import React, { useState, useEffect, useRef } from 'react';
import { api } from '../lib/api';
import { Loader } from '../components/Loader';
import { DEFAULT_ZONES } from '../lib/mockData';
import { 
  User, 
  Phone, 
  Truck, 
  MapPin, 
  Mail, 
  KeyRound, 
  ShieldCheck, 
  Camera, 
  Check, 
  AlertCircle 
} from 'lucide-react';

interface AgentProfile {
  id: string;
  name: string;
  phone: string;
  vehicle_details: string;
  assigned_zone: string;
  assigned_zone_id?: string;
  availability: 'On Duty' | 'Off Duty' | 'On Leave';
  profile_photo_url?: string;
  email: string;
}

export const Profile: React.FC = () => {
  const [profile, setProfile] = useState<AgentProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saveLoading, setSaveLoading] = useState(false);
  const [pwdLoading, setPwdLoading] = useState(false);

  // Forms state
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [vehicle, setVehicle] = useState('');
  const [zone, setZone] = useState('');
  const [availability, setAvailability] = useState<'On Duty' | 'Off Duty' | 'On Leave'>('On Duty');
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);

  // Autocomplete state
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);
  const [zoneSuggestions, setZoneSuggestions] = useState<any[]>([]);
  const [zonesLoading, setZonesLoading] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(-1);
  const [suggestionsError, setSuggestionsError] = useState<string | null>(null);
  const queryCache = useRef<Record<string, any[]>>({});
  
  const [recentZones, setRecentZones] = useState<any[]>(() => {
    try {
      const saved = localStorage.getItem('recent_zones');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Refs for click outside & scroll
  const containerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  // Password state
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Status flags
  const [profileSuccess, setProfileSuccess] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [pwdSuccess, setPwdSuccess] = useState(false);
  const [pwdError, setPwdError] = useState<string | null>(null);

  const fetchProfile = async () => {
    try {
      const res = await api.get('/agent/profile');
      const data = res.data;
      setProfile(data);
      setName(data.name || '');
      setPhone(data.phone || '');
      setVehicle(data.vehicle_details || '');
      setZone(data.assigned_zone || '');
      setSelectedZoneId(data.assigned_zone_id || null);
      setAvailability(data.availability || 'On Duty');
      setPhotoPreview(data.profile_photo_url || null);
    } catch (err) {
      console.warn('Failed to load profile details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  // Debounced search effect
  useEffect(() => {
    const trimmed = zone.trim();
    if (trimmed.length < 2) {
      setZoneSuggestions([]);
      return;
    }

    // Do not fetch if the query is an exact match for the already selected zone
    const currentSelected = DEFAULT_ZONES.find(z => z.id === selectedZoneId) || 
                            recentZones.find(z => z.id === selectedZoneId) ||
                            (profile && profile.assigned_zone_id === selectedZoneId ? { name: profile.assigned_zone } : null);
                            
    if (currentSelected && currentSelected.name === zone) {
      setZoneSuggestions([]);
      return;
    }

    const delayDebounceFn = setTimeout(async () => {
      // Check query session cache
      if (queryCache.current[trimmed]) {
        setZoneSuggestions(queryCache.current[trimmed]);
        setSuggestionsError(null);
        return;
      }

      setZonesLoading(true);
      setSuggestionsError(null);
      try {
        const res = await api.get(`/agent/zones?search=${encodeURIComponent(trimmed)}`);
        const data = res.data || [];
        queryCache.current[trimmed] = data;
        setZoneSuggestions(data);
      } catch (err) {
        console.error('Failed to fetch zones:', err);
        // Fallback to queryCache query values
        const fallback = Object.values(queryCache.current).flat().filter((z, index, self) =>
          self.findIndex(t => t.id === z.id) === index && z.name.toLowerCase().includes(trimmed.toLowerCase())
        );
        if (fallback.length > 0) {
          setZoneSuggestions(fallback.slice(0, 8));
        } else {
          // Fallback to static list
          const localFallback = DEFAULT_ZONES.filter(z => 
            z.is_active && z.name.toLowerCase().includes(trimmed.toLowerCase())
          ).slice(0, 8);
          setZoneSuggestions(localFallback);
          setSuggestionsError('Unable to load zones. Showing cached items.');
        }
      } finally {
        setZonesLoading(false);
      }
    }, 300);

    return () => clearTimeout(delayDebounceFn);
  }, [zone, selectedZoneId, profile, recentZones]);

  // Click outside to close dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
        setActiveSuggestionIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Scroll active item into view
  useEffect(() => {
    if (activeSuggestionIndex >= 0 && listRef.current) {
      const activeEl = listRef.current.children[activeSuggestionIndex] as HTMLElement;
      if (activeEl) {
        activeEl.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [activeSuggestionIndex]);

  const getDisplayedSuggestions = () => {
    if (zone.trim().length >= 2) {
      return zoneSuggestions;
    }
    return recentZones;
  };

  const selectZone = (z: { id: string; name: string; city?: string }) => {
    setSelectedZoneId(z.id);
    setZone(z.name);
    setShowSuggestions(false);
    setActiveSuggestionIndex(-1);

    // Save to recently selected list
    setRecentZones(prev => {
      const filtered = prev.filter(item => item.id !== z.id);
      const updated = [z, ...filtered].slice(0, 3);
      localStorage.setItem('recent_zones', JSON.stringify(updated));
      return updated;
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!showSuggestions) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        setShowSuggestions(true);
      }
      return;
    }

    const currentSuggestions = getDisplayedSuggestions();
    const suggestionsCount = currentSuggestions.length;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveSuggestionIndex(prev => (prev + 1) % suggestionsCount);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveSuggestionIndex(prev => (prev - 1 + suggestionsCount) % suggestionsCount);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeSuggestionIndex >= 0 && activeSuggestionIndex < suggestionsCount) {
        selectZone(currentSuggestions[activeSuggestionIndex]);
      } else if (suggestionsCount > 0) {
        selectZone(currentSuggestions[0]);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setShowSuggestions(false);
      setActiveSuggestionIndex(-1);
    } else if (e.key === 'Tab') {
      if (activeSuggestionIndex >= 0 && activeSuggestionIndex < suggestionsCount) {
        selectZone(currentSuggestions[activeSuggestionIndex]);
      }
    }
  };

  const escapeRegExp = (str: string) => {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  };

  const highlightMatch = (text: string, query: string) => {
    if (!query.trim() || query.trim().length < 2) return <span>{text}</span>;
    const parts = text.split(new RegExp(`(${escapeRegExp(query.trim())})`, 'gi'));
    return (
      <span>
        {parts.map((part, i) => 
          part.toLowerCase() === query.trim().toLowerCase() 
            ? <strong key={i} className="font-extrabold text-brand-600 dark:text-brand-400">{part}</strong> 
            : part
        )}
      </span>
    );
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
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

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveLoading(true);
    setProfileSuccess(false);
    setProfileError(null);

    // Validate zone selection before saving
    let isValidZone = false;
    let finalZoneId = selectedZoneId;

    if (finalZoneId) {
      isValidZone = true;
    } else if (zone.trim() === '') {
      isValidZone = false;
    } else {
      // Check if text exactly matches a zone in our static list
      const matched = DEFAULT_ZONES.find(z => z.name.toLowerCase() === zone.trim().toLowerCase());
      if (matched) {
        finalZoneId = matched.id;
        setSelectedZoneId(matched.id);
        isValidZone = true;
      }
    }

    if (!isValidZone && zone.trim() !== '') {
      // Check if it matches existing agent zone name from profile fetch
      if (profile && profile.assigned_zone === zone) {
        finalZoneId = profile.assigned_zone_id || null;
        isValidZone = true;
      }
    }

    if (!isValidZone) {
      setProfileError('Please select a valid, active zone from the suggestion dropdown.');
      setSaveLoading(false);
      return;
    }

    try {
      const formData = new FormData();
      formData.append('name', name);
      formData.append('phone', phone);
      formData.append('vehicle_details', vehicle);
      if (finalZoneId) {
        formData.append('assigned_zone_id', finalZoneId);
      }
      formData.append('assigned_zone', zone); // Backward compatibility
      
      if (photoFile) {
        formData.append('profile_photo', photoFile);
      }

      const res = await api.put('/agent/profile', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      
      // Update availability too
      await api.put('/agent/availability', { availability });

      setProfile(prev => prev ? { ...prev, ...res.data, availability } : null);
      setProfileSuccess(true);
    } catch (err: any) {
      const errorMsg = err.response?.data?.error || 'Failed to save profile changes.';
      setProfileError(errorMsg);
    } finally {
      setSaveLoading(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setPwdError('Passwords do not match.');
      return;
    }
    if (newPassword.length < 6) {
      setPwdError('Password must be at least 6 characters long.');
      return;
    }

    setPwdLoading(true);
    setPwdSuccess(false);
    setPwdError(null);

    try {
      await api.put('/agent/change-password', { new_password: newPassword });
      setNewPassword('');
      setConfirmPassword('');
      setPwdSuccess(true);
    } catch (err: any) {
      setPwdError(err.response?.data?.error || 'Failed to update password.');
    } finally {
      setPwdLoading(false);
    }
  };

  if (loading) return <Loader fullScreen message="Loading agent settings..." />;
  if (!profile) return <div className="p-8 text-center text-rose-500">Error loading agent profile.</div>;

  return (
    <div className="space-y-6 pb-24 md:pb-6 text-left">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-800 dark:text-white font-sans">Profile & Settings</h1>
        <p className="text-xs text-slate-500">Manage vehicle details, availability and passwords</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Profile Card & Photo Form */}
        <div className="lg:col-span-2 space-y-6">
          <div className="glass-card rounded-3xl p-6 glass-shadow border">
            <h3 className="font-bold text-sm text-slate-800 dark:text-white mb-6">Agent Specific Details</h3>
            
            {profileSuccess && (
              <div className="mb-5 p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-600 rounded-2xl text-xs font-semibold flex items-center space-x-2 dark:bg-emerald-950/20 dark:border-emerald-900/30 dark:text-emerald-400">
                <Check size={16} />
                <span>Profile details saved successfully.</span>
              </div>
            )}

            {profileError && (
              <div className="mb-5 p-3.5 bg-rose-50 border border-rose-200 text-rose-600 rounded-2xl text-xs font-semibold flex items-center space-x-2 dark:bg-rose-950/20 dark:border-rose-900/30 dark:text-rose-400">
                <AlertCircle size={16} />
                <span>{profileError}</span>
              </div>
            )}

            <form onSubmit={handleSaveProfile} className="space-y-5">
              
              {/* Profile Photo selector */}
              <div className="flex flex-col sm:flex-row items-center gap-5 pb-4 border-b border-slate-100 dark:border-slate-800/80">
                <div className="relative">
                  <img 
                    src={photoPreview || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256'} 
                    alt={profile.name} 
                    className="h-20 w-20 rounded-2xl object-cover border-2 border-slate-200 dark:border-slate-700"
                  />
                  <label className="absolute -bottom-1.5 -right-1.5 p-1.5 bg-brand-500 text-white rounded-xl shadow-lg border border-white dark:border-slate-900 cursor-pointer hover:bg-brand-600 transition-colors">
                    <Camera size={12} />
                    <input 
                      type="file" 
                      accept="image/*" 
                      onChange={handlePhotoChange} 
                      className="hidden" 
                    />
                  </label>
                </div>
                <div>
                  <h4 className="font-bold text-sm text-slate-800 dark:text-white">Profile Photo</h4>
                  <p className="text-xs text-slate-500 mt-0.5">Upload a clean face photo for customer verification.</p>
                </div>
              </div>

              {/* Grid fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Full Name
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-750 bg-slate-50 dark:bg-slate-850 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 text-slate-800 dark:text-white"
                      required
                    />
                    <User size={16} className="absolute left-3.5 top-3 text-slate-400" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Phone Number
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-750 bg-slate-50 dark:bg-slate-850 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 text-slate-800 dark:text-white"
                      required
                    />
                    <Phone size={16} className="absolute left-3.5 top-3 text-slate-400" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Vehicle Type & Number
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={vehicle}
                      onChange={(e) => setVehicle(e.target.value)}
                      placeholder="e.g. TVS King (TN-01-AB-1234)"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-750 bg-slate-50 dark:bg-slate-850 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 text-slate-800 dark:text-white"
                      required
                    />
                    <Truck size={16} className="absolute left-3.5 top-3 text-slate-400" />
                  </div>
                </div>

                <div ref={containerRef} className="relative">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Assigned Zone
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={zone}
                      onChange={(e) => {
                        setZone(e.target.value);
                        setSelectedZoneId(null);
                        setShowSuggestions(true);
                      }}
                      onFocus={() => setShowSuggestions(true)}
                      onKeyDown={handleKeyDown}
                      role="combobox"
                      aria-autocomplete="list"
                      aria-expanded={showSuggestions}
                      aria-haspopup="listbox"
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 dark:border-slate-750 bg-slate-50 dark:bg-slate-850 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 text-slate-800 dark:text-white"
                      required
                      placeholder="Type to search zone (e.g. Adyar)"
                    />
                    <MapPin size={16} className="absolute left-3.5 top-3 text-slate-400" />
                    
                    {/* Searching status spinner */}
                    {zonesLoading && (
                      <div className="absolute right-3.5 top-3 flex items-center justify-center">
                        <svg className="animate-spin h-4 w-4 text-brand-500" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                        </svg>
                      </div>
                    )}
                  </div>

                  {showSuggestions && (
                    <ul 
                      ref={listRef}
                      role="listbox"
                      className="absolute z-50 w-full mt-1.5 bg-white dark:bg-slate-850 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-750 max-h-60 overflow-y-auto focus:outline-none scrollbar-thin scrollbar-thumb-slate-200 dark:scrollbar-thumb-slate-700"
                    >
                      {zonesLoading && zoneSuggestions.length === 0 ? (
                        /* Skeleton loader items */
                        [...Array(3)].map((_, i) => (
                          <li key={i} className="flex items-center gap-3 px-4 py-3 animate-pulse border-b last:border-0 border-slate-50 dark:border-slate-800/60">
                            <div className="h-4 w-4 bg-slate-200 dark:bg-slate-700 rounded-full" />
                            <div className="flex-1 space-y-2">
                              <div className="h-3 bg-slate-200 dark:bg-slate-700 rounded w-2/3" />
                              <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded w-1/3" />
                            </div>
                          </li>
                        ))
                      ) : suggestionsError && zoneSuggestions.length === 0 ? (
                        <li className="px-4 py-3.5 text-xs text-rose-500 font-medium flex items-center gap-2">
                          <AlertCircle size={14} />
                          <span>{suggestionsError}</span>
                        </li>
                      ) : getDisplayedSuggestions().length === 0 ? (
                        <li className="px-4 py-5 text-center text-xs text-slate-400 dark:text-slate-500 font-semibold">
                          No matching zones found.
                        </li>
                      ) : (
                        <>
                          {zone.trim().length < 2 && recentZones.length > 0 && (
                            <li className="px-4 py-1.5 text-[10px] font-bold tracking-wider text-slate-400 dark:text-slate-500 uppercase bg-slate-50 dark:bg-slate-800/40 select-none">
                              Recently Selected
                            </li>
                          )}
                          {getDisplayedSuggestions().map((suggestion, index) => {
                            const isSelected = suggestion.id === selectedZoneId;
                            const isActive = index === activeSuggestionIndex;
                            return (
                              <li
                                key={suggestion.id}
                                role="option"
                                aria-selected={isSelected}
                                onClick={() => selectZone(suggestion)}
                                onMouseEnter={() => setActiveSuggestionIndex(index)}
                                className={`flex items-center justify-between gap-3 px-4 py-3 cursor-pointer text-sm select-none transition-colors border-b last:border-0 border-slate-50 dark:border-slate-800/60 min-h-[48px] ${
                                  isActive 
                                    ? 'bg-brand-50 dark:bg-brand-950/20 text-brand-600 dark:text-brand-400' 
                                    : 'text-slate-700 dark:text-slate-300'
                                }`}
                              >
                                <div className="flex items-center gap-3">
                                  <MapPin size={16} className={isActive ? 'text-brand-500' : 'text-slate-400'} />
                                  <div className="flex flex-col text-left">
                                    <span className="font-semibold text-slate-800 dark:text-slate-100">
                                      {highlightMatch(suggestion.name, zone)}
                                    </span>
                                    {suggestion.city && (
                                      <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">
                                        {suggestion.city}
                                      </span>
                                    )}
                                  </div>
                                </div>
                                {isSelected && (
                                  <Check size={16} className="text-brand-500" />
                                )}
                              </li>
                            );
                          })}
                        </>
                      )}
                    </ul>
                  )}
                </div>

                {/* Availability status */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Availability Status
                  </label>
                  <select
                    value={availability}
                    onChange={(e: any) => setAvailability(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-750 bg-slate-50 dark:bg-slate-850 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 text-slate-800 dark:text-white"
                  >
                    <option value="On Duty">On Duty (Available for shifts)</option>
                    <option value="Off Duty">Off Duty (Offline)</option>
                    <option value="On Leave">On Leave (Vacation)</option>
                  </select>
                </div>

                {/* Email (Readonly) */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Email Address (Readonly)
                  </label>
                  <div className="relative">
                    <input
                      type="email"
                      value={profile.email}
                      disabled
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-250 dark:border-slate-800 bg-slate-100 dark:bg-slate-900/50 text-sm text-slate-400 cursor-not-allowed focus:outline-none"
                    />
                    <Mail size={16} className="absolute left-3.5 top-3 text-slate-400" />
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-3">
                <button
                  type="submit"
                  disabled={saveLoading}
                  className="px-6 py-2.5 bg-brand-500 hover:bg-brand-600 text-white font-bold text-xs rounded-xl shadow-lg shadow-brand-500/10 flex items-center justify-center hover-scale"
                >
                  {saveLoading ? 'Saving...' : 'Save Profile Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Change password sidebar */}
        <div className="space-y-6">
          <div className="glass-card rounded-3xl p-6 glass-shadow border">
            <h3 className="font-bold text-sm text-slate-800 dark:text-white mb-6 flex items-center">
              <KeyRound size={16} className="mr-2 text-brand-500" /> Security
            </h3>

            {pwdSuccess && (
              <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-600 rounded-xl text-xs font-medium dark:bg-emerald-950/20 dark:border-emerald-900/30 dark:text-emerald-400">
                Password updated successfully.
              </div>
            )}

            {pwdError && (
              <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-600 rounded-xl text-xs font-medium dark:bg-rose-950/20 dark:border-rose-900/30 dark:text-rose-400">
                {pwdError}
              </div>
            )}

            <form onSubmit={handleChangePassword} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  New Password
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-750 bg-slate-50 dark:bg-slate-850 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 text-slate-800 dark:text-white"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Confirm Password
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-750 bg-slate-50 dark:bg-slate-850 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 text-slate-800 dark:text-white"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={pwdLoading}
                className="w-full py-2.5 bg-slate-800 hover:bg-slate-750 dark:bg-slate-700 dark:hover:bg-slate-650 text-white font-bold text-xs rounded-xl transition-all"
              >
                {pwdLoading ? 'Updating...' : 'Change Password'}
              </button>
            </form>
          </div>
          
          {/* Info Card */}
          <div className="bg-slate-900 text-white rounded-3xl p-5 border border-slate-800 relative overflow-hidden text-center">
            <div className="h-10 w-10 bg-brand-500 text-white rounded-full flex items-center justify-center mx-auto mb-3 border border-slate-800">
              <ShieldCheck size={20} />
            </div>
            <h4 className="font-bold text-xs">Security Standards</h4>
            <p className="text-[10px] text-slate-400 mt-1 max-w-xs mx-auto leading-relaxed">
              Passwords are encrypted at rest using Supabase Auth cryptographic hashing functions.
            </p>
          </div>
        </div>

      </div>
    </div>
  );
};
