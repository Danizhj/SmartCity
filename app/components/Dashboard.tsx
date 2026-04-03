"use client"

import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { 
  Leaf, 
  Bus, 
  Train, 
  Car, 
  Wind, 
  Activity,
  AlertTriangle,
  CheckCircle2,
  Search,
  Info
} from 'lucide-react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  BarChart,
  Bar,
  Legend
} from 'recharts';
import Map from './Map';

const hourlyData = [
  { time: '06:00', emissions: 120, publicTransport: 400, activeMobility: 150 },
  { time: '08:00', emissions: 280, publicTransport: 1200, activeMobility: 450 },
  { time: '10:00', emissions: 210, publicTransport: 800, activeMobility: 300 },
  { time: '12:00', emissions: 190, publicTransport: 600, activeMobility: 350 },
  { time: '14:00', emissions: 200, publicTransport: 650, activeMobility: 320 },
  { time: '16:00', emissions: 250, publicTransport: 900, activeMobility: 400 },
  { time: '18:00', emissions: 310, publicTransport: 1400, activeMobility: 500 },
  { time: '20:00', emissions: 180, publicTransport: 500, activeMobility: 200 },
];

const transportSplit = [
  { name: 'Bus', value: 45 },
  { name: 'Train/Metro', value: 35 },
  { name: 'Bicycle', value: 15 },
  { name: 'Walking', value: 5 },
];

function getAqiStatus(aqi: number) {
  if (aqi <= 50) return { text: 'Good', color: 'text-green-600' };
  if (aqi <= 100) return { text: 'Moderate', color: 'text-yellow-600' };
  if (aqi <= 150) return { text: 'Unhealthy for Sensitive', color: 'text-orange-600' };
  if (aqi <= 200) return { text: 'Unhealthy', color: 'text-red-600' };
  if (aqi <= 300) return { text: 'Very Unhealthy', color: 'text-purple-600' };
  return { text: 'Hazardous', color: 'text-rose-900' };
}

function getTrafficStatus(current: number, freeFlow: number) {
  const ratio = current / freeFlow;
  const congestion = Math.max(0, Math.round((1 - ratio) * 100));
  if (ratio > 0.8) return { text: 'Light', color: 'text-green-600', congestion };
  if (ratio > 0.5) return { text: 'Moderate', color: 'text-yellow-600', congestion };
  return { text: 'Heavy', color: 'text-red-600', congestion };
}

export default function Dashboard() {
  const [selectedCity, setSelectedCity] = useState({ name: 'Almaty', lat: 43.2220, lon: 76.8512 });
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [liveAqi, setLiveAqi] = useState<number | null>(null);
  const [trafficData, setTrafficData] = useState<{ current: number; freeFlow: number } | null>(null);
  const [hourlyData, setHourlyData] = useState<any[]>([]);
  const [transportSplit, setTransportSplit] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setIsSearching(true);
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}`);
      const data = await res.json();
      if (data && data.length > 0) {
        const { lat, lon, display_name } = data[0];
        setSelectedCity({ name: display_name.split(',')[0], lat: parseFloat(lat), lon: parseFloat(lon) });
        setSearchQuery('');
      } else {
        alert("City not found. Please try another name.");
      }
    } catch (error) {
      console.error("Search failed", error);
    }
    setIsSearching(false);
  };

  useEffect(() => {
    const fetchLiveData = async () => {
      try {
        let currentAqi = null;
        let currentSpeed = 30;
        let freeFlow = 50;

        // Fetch IQAir Data
        const iqRes = await fetch(`https://api.airvisual.com/v2/nearest_city?lat=${selectedCity.lat}&lon=${selectedCity.lon}&key=fda39139-c293-443f-860d-df1ce967b924`);
        const iqData = await iqRes.json();
        if (iqData.status === 'success') {
          currentAqi = iqData.data.current.pollution.aqius;
          setLiveAqi(currentAqi);
        } else {
          setLiveAqi(null);
        }

        // Fetch TomTom Traffic Data
        const ttRes = await fetch(`https://api.tomtom.com/traffic/services/4/flowSegmentData/absolute/10/json?key=oggekvjs3k7TgajzSJG8tq4chkHaHPrk&point=${selectedCity.lat},${selectedCity.lon}`);
        const ttData = await ttRes.json();
        if (ttData.flowSegmentData) {
          currentSpeed = ttData.flowSegmentData.currentSpeed;
          freeFlow = ttData.flowSegmentData.freeFlowSpeed;
          setTrafficData({ current: currentSpeed, freeFlow });
        } else {
          setTrafficData(null);
        }

        // Fetch Open-Meteo Hourly Air Quality Data
        const omRes = await fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${selectedCity.lat}&longitude=${selectedCity.lon}&hourly=pm10,pm2_5&timezone=auto&forecast_days=1`);
        const omData = await omRes.json();
        if (omData.hourly) {
          const times = omData.hourly.time;
          const pm10 = omData.hourly.pm10;
          const pm25 = omData.hourly.pm2_5;
          
          const newHourly = [];
          const targetHours = [6, 9, 12, 15, 18, 21];
          for (let i = 0; i < 24; i++) {
            const date = new Date(times[i]);
            const hour = date.getHours();
            if (targetHours.includes(hour)) {
              newHourly.push({
                time: `${hour.toString().padStart(2, '0')}:00`,
                pm10: pm10[i] || 0,
                pm25: pm25[i] || 0
              });
            }
          }
          setHourlyData(newHourly);
        }

        // Generate Dynamic Transport Split based on traffic congestion
        const congestionMod = Math.max(0, Math.round((1 - currentSpeed / freeFlow) * 30));
        setTransportSplit([
          { name: 'Train/Metro', value: 40 + Math.floor(congestionMod / 2) },
          { name: 'Bus', value: 30 - Math.floor(congestionMod / 3) },
          { name: 'Car', value: 20 + congestionMod },
          { name: 'Active', value: 10 - Math.floor(congestionMod / 4) },
        ]);

        // Generate Dynamic Alerts
        const newAlerts = [];
        if (currentAqi && currentAqi > 100) {
          newAlerts.push({
            id: 1, type: 'warning', icon: AlertTriangle,
            color: 'text-amber-600', bg: 'bg-amber-50', border: 'border-amber-100',
            title: `High AQI in ${selectedCity.name}`,
            desc: `Air quality index reached ${currentAqi}. Sensitive groups should reduce outdoor exercise.`
          });
        }
        if (currentSpeed / freeFlow < 0.7) {
          const congestionPct = Math.round((1 - currentSpeed / freeFlow) * 100);
          newAlerts.push({
            id: 2, type: 'traffic', icon: Car,
            color: 'text-red-600', bg: 'bg-red-50', border: 'border-red-100',
            title: `Heavy Traffic Detected`,
            desc: `Current speeds are ${currentSpeed}km/h (${congestionPct}% congestion). Delays expected.`
          });
        }
        if (newAlerts.length === 0) {
          newAlerts.push({
            id: 3, type: 'success', icon: CheckCircle2,
            color: 'text-green-600', bg: 'bg-green-50', border: 'border-green-100',
            title: `Optimal Conditions`,
            desc: `Air quality is good and traffic is flowing smoothly in ${selectedCity.name}.`
          });
        }
        setAlerts(newAlerts);

      } catch (error) {
        console.error("Error fetching live data:", error);
      }
    };

    setLiveAqi(null);
    setTrafficData(null);
    setHourlyData([]);
    setAlerts([]);
    fetchLiveData();
    const interval = setInterval(fetchLiveData, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [selectedCity]);

  const aqiStatus = liveAqi !== null ? getAqiStatus(liveAqi) : { text: 'Loading...', color: 'text-gray-500' };
  const trafficStatus = trafficData ? getTrafficStatus(trafficData.current, trafficData.freeFlow) : { text: 'Loading...', color: 'text-gray-500', congestion: 0 };
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between sticky top-0 z-10">
        <motion.div 
          initial={{ opacity: 0, x: -20 }} 
          animate={{ opacity: 1, x: 0 }} 
          className="flex items-center gap-2"
        >
          <div className="bg-blue-100 p-2 rounded-lg">
            <Wind className="w-6 h-6 text-blue-600" />
          </div>
          <h1 className="text-xl font-bold text-gray-900 tracking-tight">AirCity</h1>
        </motion.div>
        <motion.div 
          initial={{ opacity: 0, x: 20 }} 
          animate={{ opacity: 1, x: 0 }} 
          className="flex items-center gap-4 text-sm font-medium text-gray-600"
        >
          <span className="hidden md:flex items-center gap-1"><CheckCircle2 className="w-4 h-4 text-green-500"/> System Normal</span>
          <form onSubmit={handleSearch} className="relative flex items-center">
            <input 
              type="text" 
              placeholder="Search city..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-gray-100 border border-gray-200 text-sm font-medium text-gray-900 pl-10 pr-4 py-2 rounded-full outline-none focus:ring-2 focus:ring-blue-500 transition-all w-48 md:w-64"
              disabled={isSearching}
            />
            <Search className="w-4 h-4 text-gray-500 absolute left-4" />
          </form>
          <span className="bg-blue-50 text-blue-700 px-3 py-1.5 rounded-full border border-blue-100">{selectedCity.name}</span>
        </motion.div>
      </header>

      {/* Main Content */}
      <main className="flex-1 p-6 max-w-7xl mx-auto w-full grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Column: Metrics & Charts */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }} 
          animate={{ opacity: 1, y: 0 }} 
          transition={{ delay: 0.1 }}
          className="lg:col-span-1 flex flex-col gap-6"
        >
          
          {/* Key Metrics */}
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-col">
              <div className="flex items-center gap-2 text-gray-500 mb-2">
                <Wind className="w-4 h-4" />
                <span className="text-xs font-medium uppercase tracking-wider">Live AQI (IQAir)</span>
              </div>
              <div className="text-3xl font-bold text-gray-900">{liveAqi !== null ? liveAqi : '--'}</div>
              <div className={`text-sm font-medium mt-1 ${aqiStatus.color}`}>{aqiStatus.text}</div>
            </div>
            
            <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-col">
              <div className="flex items-center gap-2 text-gray-500 mb-2">
                <Activity className="w-4 h-4" />
                <span className="text-xs font-medium uppercase tracking-wider">CO2 Levels</span>
              </div>
              <div className="text-3xl font-bold text-gray-900">210<span className="text-lg text-gray-500 font-normal">ppm</span></div>
              <div className="text-sm text-yellow-600 font-medium mt-1">+2% vs yesterday</div>
            </div>

            <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-col">
              <div className="flex items-center gap-2 text-gray-500 mb-2">
                <Bus className="w-4 h-4" />
                <span className="text-xs font-medium uppercase tracking-wider">Transit Load</span>
              </div>
              <div className="text-3xl font-bold text-gray-900">78<span className="text-lg text-gray-500 font-normal">%</span></div>
              <div className="text-sm text-gray-600 font-medium mt-1">Peak hours</div>
            </div>

            <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-col">
              <div className="flex items-center gap-2 text-gray-500 mb-2">
                <Car className="w-4 h-4" />
                <span className="text-xs font-medium uppercase tracking-wider">Live Traffic</span>
              </div>
              <div className="text-3xl font-bold text-gray-900">{trafficData ? trafficStatus.text : '--'}</div>
              <div className={`text-sm font-medium mt-1 ${trafficStatus.color}`}>
                {trafficData ? `${trafficStatus.congestion}% congestion` : 'Fetching data...'}
              </div>
            </div>
          </div>

          {/* Chart: Emissions vs Transit */}
          <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm flex-1 min-h-[300px] flex flex-col">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">Daily Trends: Particulate Matter (PM10 & PM2.5)</h3>
            <div className="flex-1 w-full">
              {hourlyData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={hourlyData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorPm10" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                      </linearGradient>
                      <linearGradient id="colorPm25" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                    <XAxis dataKey="time" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6b7280' }} dy={10} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6b7280' }} />
                    <Tooltip 
                      contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                    />
                    <Area type="monotone" dataKey="pm10" stroke="#ef4444" strokeWidth={2} fillOpacity={1} fill="url(#colorPm10)" name="PM10 (μg/m³)" />
                    <Area type="monotone" dataKey="pm25" stroke="#3b82f6" strokeWidth={2} fillOpacity={1} fill="url(#colorPm25)" name="PM2.5 (μg/m³)" />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-sm text-gray-500">Loading chart data...</div>
              )}
            </div>
          </div>

        </motion.div>

        {/* Right Column: Map & Status */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }} 
          animate={{ opacity: 1, y: 0 }} 
          transition={{ delay: 0.2 }}
          className="lg:col-span-2 flex flex-col gap-6"
        >
          
          {/* Map Container */}
          <div className="bg-white p-2 rounded-xl border border-gray-200 shadow-sm flex-1 min-h-[400px] relative">
            <div className="absolute top-4 left-4 z-[1000] bg-white/90 backdrop-blur-sm px-3 py-2 rounded-lg shadow-sm border border-gray-200 pointer-events-none">
              <h3 className="text-sm font-semibold text-gray-900">Live Ecology Map</h3>
              <p className="text-xs text-gray-500">Showing AQI zones & transit hubs</p>
            </div>
            <Map center={[selectedCity.lat, selectedCity.lon]} aqi={liveAqi} />
          </div>

          {/* Bottom Stats Row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm">
              <h3 className="text-sm font-semibold text-gray-900 mb-4">Transport Modality Split</h3>
              <div className="h-[200px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={transportSplit} layout="vertical" margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e5e7eb" />
                    <XAxis type="number" hide />
                    <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#4b5563' }} width={80} />
                    <Tooltip cursor={{ fill: '#f3f4f6' }} contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                    <Bar dataKey="value" fill="#10b981" radius={[0, 4, 4, 0]} barSize={24} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm flex flex-col justify-center">
              <h3 className="text-sm font-semibold text-gray-900 mb-4">Active Alerts</h3>
              <div className="space-y-3">
                {alerts.length > 0 ? alerts.map(alert => {
                  const Icon = alert.icon;
                  return (
                    <motion.div 
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      key={alert.id} 
                      className={`flex items-start gap-3 p-3 rounded-lg border ${alert.bg} ${alert.border}`}
                    >
                      <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${alert.color}`} />
                      <div>
                        <h4 className={`text-sm font-medium ${alert.color.replace('text-', 'text-').replace('600', '900')}`}>{alert.title}</h4>
                        <p className={`text-xs mt-1 ${alert.color.replace('text-', 'text-').replace('600', '700')}`}>{alert.desc}</p>
                      </div>
                    </motion.div>
                  );
                }) : (
                  <div className="text-sm text-gray-500 flex items-center gap-2">
                    <Info className="w-4 h-4" /> Analyzing live conditions...
                  </div>
                )}
              </div>
            </div>
          </div>

        </motion.div>
      </main>
    </div>
  );
}
