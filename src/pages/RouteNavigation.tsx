import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { Loader } from '../components/Loader';
import { 
  Navigation, 
  MapPin, 
  Compass, 
  Clock, 
  Phone,
  Truck,
  CheckCircle
} from 'lucide-react';

interface Assignment {
  id: string;
  order_id: string;
  delivery_slot: 'Morning' | 'Evening';
  status: 'Assigned' | 'Accepted' | 'Out for Delivery' | 'Delivered' | 'Failed' | 'Delayed';
  orders: {
    id: string;
    customer_name: string;
    phone_number: string;
    delivery_address: string;
    product_details: string;
    quantity: number;
    status: string;
  };
  latitude?: number;
  longitude?: number;
}

export const RouteNavigation: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [activeDeliveries, setActiveDeliveries] = useState<Assignment[]>([]);
  const navigate = useNavigate();

  // Mock current location for agent: Adyar Chennai Hub
  const hubLat = 13.0012;
  const hubLng = 80.2565;

  const fetchActiveDeliveries = async () => {
    setLoading(true);
    try {
      const res = await api.get('/agent/assignments');
      const all: Assignment[] = res.data || [];
      
      // Filter only accepted or in-transit deliveries
      const active = all.filter(a => a.status === 'Accepted' || a.status === 'Out for Delivery');
      
      // Geocode simulation if coordinate is missing
      const geocoded = active.map((item, idx) => {
        // Mock coordinates if missing
        const mockCoords = [
          { lat: 13.0063, lng: 80.2574 }, // Stop 1
          { lat: 13.0042, lng: 80.2523 }, // Stop 2
          { lat: 13.0115, lng: 80.2511 }, // Stop 3
          { lat: 12.9972, lng: 80.2591 }  // Stop 4
        ];
        const coord = mockCoords[idx % mockCoords.length];
        return {
          ...item,
          latitude: item.latitude || coord.lat,
          longitude: item.longitude || coord.lng
        };
      });

      setActiveDeliveries(geocoded);
    } catch (err) {
      console.warn('Failed to load route navigation data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchActiveDeliveries();
  }, []);

  // Distance calculator helper (Haversine formula simulation)
  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371; // Radius of the earth in km
    const dLat = deg2rad(lat2 - lat1);
    const dLon = deg2rad(lon2 - lon1);
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) * 
      Math.sin(dLon/2) * Math.sin(dLon/2)
      ; 
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a)); 
    const d = R * c; // Distance in km
    return d.toFixed(1);
  };

  const deg2rad = (deg: number) => {
    return deg * (Math.PI/180);
  };

  const handleUpdateStatus = async (id: string, status: Assignment['status']) => {
    setLoading(true);
    try {
      await api.put(`/agent/assignments/${id}/status`, { status });
      // Remove from list or refresh
      fetchActiveDeliveries();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <Loader fullScreen message="Calculating optimized route map..." />;

  // Find next stop (first item in our list that isn't finished yet)
  const nextStop = activeDeliveries[0];
  const nextStopOrder = nextStop?.orders || {};
  const distance = nextStop ? calculateDistance(hubLat, hubLng, nextStop.latitude || hubLat, nextStop.longitude || hubLng) : '0';
  
  // 3 mins per km simulation + 5 mins buffer
  const etaMinutes = Math.round(parseFloat(distance) * 3 + 5);

  return (
    <div className="space-y-6 pb-24 md:pb-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-800 dark:text-white font-sans">Route & Navigation</h1>
        <p className="text-xs text-slate-500">Sequenced stops for optimal delivery times</p>
      </div>

      {activeDeliveries.length === 0 ? (
        <div className="py-16 text-center text-slate-400 dark:text-slate-500 glass-card border rounded-3xl p-8 max-w-sm mx-auto">
          <Truck size={48} className="mx-auto text-slate-300 mb-3" />
          <h3 className="font-bold text-slate-700 dark:text-slate-300 text-sm">No Active Deliveries</h3>
          <p className="text-xs text-slate-500 mt-1">Accept assignments and click "Start Route Navigation" on the deliveries page to see routing.</p>
          <button 
            onClick={() => navigate('/assignments')}
            className="mt-5 px-5 py-2 bg-brand-500 hover:bg-brand-600 text-white font-bold text-xs rounded-xl shadow-lg transition-all"
          >
            Go to Assignments
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-in fade-in slide-in-from-top-2 duration-300">
          
          {/* Main Stop navigation HUD */}
          <div className="lg:col-span-2 space-y-6">
            
            {/* Highlighted next stop */}
            <div className="glass-card rounded-3xl p-6 glass-shadow border relative overflow-hidden ring-2 ring-brand-500/40">
              <div className="absolute top-0 right-0 p-3 bg-brand-500 text-white rounded-bl-2xl font-bold text-[10px] uppercase tracking-wider">
                Next Destination
              </div>

              <div className="flex items-center space-x-2.5 mb-5 text-brand-600 dark:text-brand-400">
                <Compass size={20} className="animate-spin duration-300" />
                <h3 className="font-bold text-sm">Active Navigation HUD</h3>
              </div>

              {/* Stop metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pb-5 border-b border-slate-100 dark:border-slate-800/80">
                <div className="p-3 bg-slate-50 dark:bg-slate-900/30 rounded-2xl border border-slate-100 dark:border-slate-800/40">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Estimated Distance</span>
                  <p className="text-lg font-extrabold text-slate-800 dark:text-white mt-1">
                    {distance} km
                  </p>
                </div>
                <div className="p-3 bg-slate-50 dark:bg-slate-900/30 rounded-2xl border border-slate-100 dark:border-slate-800/40">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Estimated ETA</span>
                  <p className="text-lg font-extrabold text-slate-800 dark:text-white mt-1 flex items-center">
                    <Clock size={16} className="mr-1 text-slate-500" /> {etaMinutes} Mins
                  </p>
                </div>
                <div className="p-3 bg-brand-50/40 dark:bg-brand-950/15 rounded-2xl border border-brand-100/50 dark:border-brand-900/20 col-span-2 sm:col-span-1">
                  <span className="text-[10px] font-bold text-brand-500 uppercase">Current Status</span>
                  <p className="text-sm font-extrabold text-slate-800 dark:text-white mt-1">
                    {nextStop.status}
                  </p>
                </div>
              </div>

              {/* Next Customer Details */}
              <div className="space-y-4 mt-5">
                <div className="flex items-start text-sm">
                  <MapPin size={18} className="mr-3 text-brand-500 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-extrabold text-base text-slate-800 dark:text-white">
                      {nextStopOrder.customer_name}
                    </h4>
                    <p className="text-xs text-slate-500 leading-relaxed font-sans mt-0.5">
                      {nextStopOrder.delivery_address}
                    </p>
                  </div>
                </div>

                <div className="flex items-center text-xs">
                  <Phone size={16} className="mr-3 text-slate-400 shrink-0" />
                  <a href={`tel:${nextStopOrder.phone_number}`} className="font-bold text-brand-500 hover:underline">
                    {nextStopOrder.phone_number}
                  </a>
                </div>

                {/* Items */}
                <div className="bg-slate-50 dark:bg-slate-900/30 p-4 rounded-2xl border border-slate-100 dark:border-slate-800/40">
                  <p className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">Milk Packet Items</p>
                  <p className="text-xs font-bold text-slate-800 dark:text-white mt-1">
                    {nextStopOrder.product_details}
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">Quantity: {nextStopOrder.quantity} Packets</p>
                </div>

                {/* Action buttons */}
                <div className="flex flex-col sm:flex-row gap-3 pt-2">
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(nextStopOrder.delivery_address || '')}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex-1 py-3 bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs rounded-xl shadow-lg shadow-emerald-500/15 flex items-center justify-center transition-all hover-scale"
                  >
                    <Navigation size={14} className="mr-1.5" /> Google Maps Navigation
                  </a>

                  {nextStop.status !== 'Out for Delivery' ? (
                    <button
                      onClick={() => handleUpdateStatus(nextStop.id, 'Out for Delivery')}
                      className="flex-1 py-3 bg-brand-500 hover:bg-brand-600 text-white font-bold text-xs rounded-xl shadow-lg shadow-brand-500/15 flex items-center justify-center transition-all hover-scale"
                    >
                      <Truck size={14} className="mr-1.5" /> Mark Out For Delivery
                    </button>
                  ) : (
                    <button
                      onClick={() => navigate('/assignments')}
                      className="flex-1 py-3 bg-slate-800 hover:bg-slate-750 text-white font-bold text-xs rounded-xl flex items-center justify-center transition-colors"
                    >
                      <CheckCircle size={14} className="mr-1.5" /> Complete POD Verification
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Sidebar Stop sequence timeline */}
          <div className="glass-card rounded-3xl p-6 glass-shadow border">
            <h3 className="font-bold text-sm text-slate-800 dark:text-white mb-5 flex items-center">
              Route Sequence Timeline
            </h3>

            <div className="relative pl-8 space-y-6">
              {activeDeliveries.map((stop, idx) => {
                const isFirst = idx === 0;
                const isLast = idx === activeDeliveries.length - 1;
                const stopOrder = stop.orders || {};

                return (
                  <div key={stop.id} className="relative flex flex-col items-start text-left">
                    {/* Visual Connector Line */}
                    {!isLast && <div className="route-path-line"></div>}

                    {/* Timeline circle icon */}
                    <div className={`absolute -left-[27px] h-6.5 w-6.5 rounded-full flex items-center justify-center text-[10px] font-extrabold border ${
                      isFirst 
                        ? 'bg-brand-500 border-brand-500 text-white ring-4 ring-brand-100 dark:ring-brand-950/40 animate-pulse' 
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-400'
                    }`}>
                      {idx + 1}
                    </div>

                    <div className="min-w-0">
                      <h4 className={`text-xs font-bold ${
                        isFirst ? 'text-brand-500' : 'text-slate-700 dark:text-slate-300'
                      }`}>
                        {stopOrder.customer_name}
                      </h4>
                      <p className="text-[10px] text-slate-400 leading-snug line-clamp-2 mt-0.5">
                        {stopOrder.delivery_address}
                      </p>
                      <div className="mt-1 flex items-center space-x-2">
                        <span className="text-[8px] bg-slate-50 dark:bg-slate-900 px-1.5 py-0.5 rounded text-slate-400 dark:text-slate-500 border border-slate-100 dark:border-slate-850">
                          {stop.delivery_slot}
                        </span>
                        {isFirst && <span className="text-[8px] bg-emerald-50 dark:bg-emerald-950/20 px-1.5 py-0.5 rounded text-emerald-500 font-bold border border-emerald-100 dark:border-emerald-950/10">Active</span>}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

        </div>
      )}
    </div>
  );
};
