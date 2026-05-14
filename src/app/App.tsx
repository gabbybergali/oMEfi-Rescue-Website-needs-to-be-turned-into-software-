import { useState, useMemo, useEffect } from "react";
import { AlertTriangle, Bell, Radio, Search, SlidersHorizontal, ChevronDown, LayoutDashboard, Map, FileText, Database } from "lucide-react";
import { io } from "socket.io-client";
import { Alert, HistoryRecord, getFullName, isPriorityAlert } from "./data/alerts";
import { AlertCard } from "./components/AlertCard";
import { AlertDetailModal } from "./components/AlertDetailModal";
import { EmergencyMap } from "./components/EmergencyMap";
import { DataLog } from "./components/DataLog";
import { LiveDbStudio } from "./components/LiveDbStudio";

const SOCKET_SERVER = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"
  ? "http://127.0.0.1:3000" 
  : `http://${window.location.hostname}:3000`;

type FilterStatus = "All" | "Priority" | "Standard";
type View = "dashboard" | "datalog" | "dbstudio";

export default function App() {
  const [dbAlerts, setDbAlerts] = useState<Alert[]>([]);
  const [history, setHistory] = useState<HistoryRecord[]>([]);
  const [totalSignals, setTotalSignals] = useState(0);
  const [selectedAlert, setSelectedAlert] = useState<Alert | null>(null);
  const [detailAlert, setDetailAlert] = useState<Alert | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState<FilterStatus>("All");
  const [currentTime, setCurrentTime] = useState(new Date());
  const [lastDataUpdate, setLastDataUpdate] = useState(new Date());
  const [cacheProgress, setCacheProgress] = useState({ percentage: 0, status: "" });
  const [isCached, setIsCached] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [activeView, setActiveView] = useState<View>("dashboard");
  const [serialStatus, setSerialStatus] = useState({ isConnected: false, port: "" });

  // Fetch initial data and setup socket
  const fetchAlerts = async (showLoading = false) => {
    if (showLoading && !hasLoadedOnce) setIsLoading(true);
    try {
      const response = await fetch(`${SOCKET_SERVER}/victims`);
      const data = await response.json();
      
      const formattedData = data.map((item: any) => ({
        ...item,
        timestamp: new Date(item.timestamp)
      }));
      
      setDbAlerts(formattedData);
      
      // Fetch History
      const histResponse = await fetch(`${SOCKET_SERVER}/victims/history`);
      const histData = await histResponse.json();
      setHistory(histData.map((h: any) => ({ ...h, timestamp: new Date(h.timestamp) })));
      
      // Fetch Total Count
      const countResp = await fetch(`${SOCKET_SERVER}/victims/count`);
      const countData = await countResp.json();
      setTotalSignals(countData.count || 0);
      
      setLastDataUpdate(new Date());
      setHasLoadedOnce(true);
    } catch (error) {
      console.error("Failed to fetch victims:", error);
    } finally {
      setIsLoading(false);
    }
  };

  // Initial mount
  useEffect(() => {
    fetchAlerts(true);

    const socket = io(SOCKET_SERVER);
    
    const playNotificationSound = () => {
      const audio = new Audio("https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3");
      audio.volume = 0.5;
      audio.play().catch(() => {});
    };

    socket.on("victim:created", (formatted: any) => {
      setDbAlerts((prev) => {
        const exists = prev.some(alert => alert.uid === formatted.uid);
        if (exists) {
          return prev.map(alert => alert.uid === formatted.uid ? formatted : alert);
        }
        return [formatted, ...prev];
      });

      setLastDataUpdate(new Date());
      playNotificationSound();
      setSelectedAlert(formatted);
    });

    socket.on("history:created", (newRecord: any) => {
      const formattedRecord = {
        ...newRecord,
        timestamp: new Date(newRecord.timestamp)
      };
      
      setHistory(prev => [formattedRecord, ...prev]);
      setLastDataUpdate(new Date());
    });

    socket.on("signal:received", (data: any) => {
      if (data && typeof data.totalCount === 'number') {
        setTotalSignals(data.totalCount);
      }
    });

    socket.on("serial:connected", (data: any) => {
      setSerialStatus({ isConnected: true, port: data.port });
    });

    socket.on("serial:disconnected", () => {
      setSerialStatus({ isConnected: false, port: "" });
    });

    socket.on("serial:error", () => {
      setSerialStatus({ isConnected: false, port: "Error" });
    });
    
    socket.on("victim:updated", (updatedVictim: any) => {
      const formatted = { ...updatedVictim, timestamp: new Date(updatedVictim.timestamp) };
      setDbAlerts((prev) => prev.map((a) => (a.uid === formatted.uid ? formatted : a)));
      setLastDataUpdate(new Date());
    });
    
    socket.on("victim:deleted", (uid: number) => {
      setDbAlerts((prev) => prev.filter((a) => a.uid !== uid));
      setLastDataUpdate(new Date());
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  // Live clock that updates every second using local system time (works offline)
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  // Manual download of entire Nabua, Camarines Sur for streetview
  const handleDownloadNabua = async () => {
    if (typeof window === 'undefined' || !window.precacheUtils) return;
    
    setCacheProgress({ percentage: 0, status: 'Starting download...' });
    try {
      console.log('Downloading entire Nabua, Camarines Sur for offline streetview...');
      const result = await window.precacheUtils.precacheNabuaStreetView();
      if (result) {
        setCacheProgress({ percentage: 100, status: `Downloaded ${result.success} tiles` });
        setIsCached(true);
        setTimeout(() => setCacheProgress({ percentage: 0, status: '' }), 5000);
      }
    } catch (error) {
      setCacheProgress({ percentage: 0, status: 'Download failed' });
      console.error('Nabua download failed:', error);
    }
  };

  // Format date and time in the requested format
  const formatDateTime = (date: Date) => {
    const timeString = date.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true
    });

    const dateString = date.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });

    // Get timezone offset and format as GMT+8
    const timezoneOffset = date.getTimezoneOffset();
    const hoursOffset = Math.abs(Math.floor(timezoneOffset / 60));
    const gmtString = `GMT${timezoneOffset <= 0 ? '+' : '-'}${hoursOffset}`;

    return `${timeString} ${dateString} (${gmtString}) PH`;
  };

  const filteredAlerts = useMemo(() => {
    return dbAlerts.filter((alert) => {
      const fullName = getFullName(alert);
      const isPriority = isPriorityAlert(alert.medicalStatus);
      
      const matchesSearch =
        fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        alert.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        `${alert.latitude.toFixed(4)}, ${alert.longitude.toFixed(4)}`.includes(searchQuery);

      const matchesFilter =
        filterStatus === "All" ||
        (filterStatus === "Priority" && isPriority) ||
        (filterStatus === "Standard" && !isPriority);

      return matchesSearch && matchesFilter;
    }).sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }, [dbAlerts, searchQuery, filterStatus]);

  const priorityCount = dbAlerts.filter((a) => isPriorityAlert(a.medicalStatus)).length;
  const totalSignalsCount = totalSignals;
  const activeCount = dbAlerts.filter((a) => a.status === "Active").length;
  const respondingCount = dbAlerts.filter((a) => a.status === "Responding").length;

  if (isLoading && dbAlerts.length === 0) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-[#EFF6FF]">
        <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-blue-600 font-bold animate-pulse">Initializing Command Center...</p>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen w-full"
      style={{
        background: "#EFF6FF",
        fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
      }}
    >
      {/* Top Nav */}
      <header className="bg-white border-b border-slate-100 shadow-sm sticky top-0 z-30">
        <div className="max-w-[1600px] mx-auto px-5 h-14 flex items-center justify-between">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-blue-500 flex items-center justify-center">
              <Radio size={15} className="text-white" />
            </div>
            <div>
              <span className="font-semibold text-[#1F2937] text-[15px] tracking-tight">
                oMEfi
              </span>
              <span className="ml-1.5 text-[11px] text-slate-400 font-medium">Command Center</span>
            </div>
          </div>

          {/* Nav links */}
          <nav className="hidden md:flex items-center gap-1">
            <button 
              onClick={() => setActiveView("dashboard")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13px] font-medium transition-all ${
                activeView === "dashboard" ? "bg-blue-50 text-blue-600" : "text-slate-500 hover:bg-slate-50"
              }`}
            >
              <LayoutDashboard size={13} />
              Dashboard
            </button>
            <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-slate-500 hover:bg-slate-50 text-[13px] font-medium transition-colors">
              <Map size={13} />
              Full Map
            </button>
            <button 
              onClick={() => setActiveView("datalog")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13px] font-medium transition-all ${
                activeView === "datalog" ? "bg-blue-50 text-blue-600" : "text-slate-500 hover:bg-slate-50"
              }`}
            >
              <FileText size={13} />
              Data Log
            </button>
            <button 
              onClick={() => setActiveView("dbstudio")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13px] font-medium transition-all ${
                activeView === "dbstudio" ? "bg-blue-50 text-blue-600" : "text-slate-500 hover:bg-slate-50"
              }`}
            >
              <Database size={13} />
              Live DB Studio
            </button>
          </nav>

          {/* Right side */}
          <div className="flex items-center gap-3">
            {/* Total Signals Count */}
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-100">
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Signals:</span>
              <span className="text-xs text-slate-600 font-bold">{totalSignalsCount}</span>
            </div>

            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-50 border border-red-100">
              <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
              <span className="text-xs text-red-600 font-semibold">{activeCount} Alerts</span>
            </div>
            
            {/* Serial Status Badge */}
            <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border ${
              serialStatus.isConnected ? "bg-green-50 border-green-100 text-green-600" : "bg-slate-50 border-slate-200 text-slate-500"
            }`}>
              <Radio size={12} className={serialStatus.isConnected ? "animate-pulse" : ""} />
              <span className="text-[11px] font-bold uppercase tracking-tight">
                {serialStatus.isConnected ? "LoRa: Online" : "LoRa: Offline"}
              </span>
            </div>
            <button className="relative w-8 h-8 flex items-center justify-center rounded-lg hover:bg-slate-100 transition-colors">
              <Bell size={16} className="text-slate-500" />
              {priorityCount > 0 && (
                <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full border border-white" />
              )}
            </button>
            <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center text-white text-xs font-semibold">
              RO
            </div>
          </div>
        </div>
      </header>

      {/* Stats bar */}
      <div className="bg-white border-b border-slate-100">
        <div className="max-w-[1600px] mx-auto px-5 py-3 flex items-center gap-6">
          <StatBadge label="Total Signals" value={totalSignalsCount} color="slate" />
          <div className="w-px h-4 bg-slate-200" />
          <StatBadge label="Active" value={activeCount} color="red" />
          <div className="w-px h-4 bg-slate-200" />
          <StatBadge label="Responding" value={respondingCount} color="yellow" />
          <div className="w-px h-4 bg-slate-200" />
          <StatBadge label="Resolved" value={dbAlerts.filter((a) => a.status === "Resolved").length} color="green" />

          <div className="ml-auto text-[11px] text-slate-400 min-w-0">
            <div className="flex flex-col items-end gap-0.5">
              <span className="whitespace-nowrap">Data updated: {formatDateTime(lastDataUpdate)}</span>
              <span className="inline-flex items-center gap-1 whitespace-nowrap">
                <span className="w-1.5 h-1.5 rounded-full bg-green-500 inline-block animate-pulse" />
                Live: {formatDateTime(currentTime)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Main content */}
      <main className="max-w-[1600px] mx-auto px-5 py-5 flex gap-5 h-[calc(100vh-105px)]">
        {activeView === "dashboard" ? (
          <>
            {/* Left Column - Alerts */}
            <div className="w-[380px] shrink-0 flex flex-col gap-3 h-full">
              {/* Header */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <AlertTriangle size={15} className="text-blue-500" />
                  <h1 className="font-semibold text-[#1F2937] text-[15px]">Active Alerts</h1>
                  <span className="text-xs bg-blue-100 text-blue-700 font-semibold px-2 py-0.5 rounded-full">
                    {filteredAlerts.length}
                  </span>
                </div>
                <button className="flex items-center gap-1 text-xs text-slate-500 hover:text-slate-700 transition-colors">
                  <SlidersHorizontal size={12} />
                  Filters
                  <ChevronDown size={11} />
                </button>
              </div>

              {/* Search */}
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search by name, location, or ID..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl pl-9 pr-3 py-2.5 text-[13px] text-[#1F2937] placeholder-slate-400 outline-none focus:border-blue-300 focus:ring-2 focus:ring-blue-100 transition-all"
                />
              </div>

              {/* Filter pills */}
              <div className="flex gap-2 flex-wrap">
                <div className="flex gap-1">
                  {(["All", "Priority", "Standard"] as FilterStatus[]).map((s) => (
                    <button
                      key={s}
                      onClick={() => setFilterStatus(s)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all ${
                        filterStatus === s
                          ? "bg-blue-500 text-white"
                          : "bg-white text-slate-500 border border-slate-200 hover:border-blue-300"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              {/* Alert list */}
              <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 scrollbar-thin">
                {filteredAlerts.length === 0 ? (
                  <div className="text-center py-12 text-slate-400">
                    <Search size={24} className="mx-auto mb-3 opacity-50" />
                    <p className="text-sm">No alerts match your filters</p>
                  </div>
                ) : (
                  filteredAlerts.map((alert) => (
                    <AlertCard
                      key={alert.uid || alert.id}
                      alert={alert}
                      currentTime={currentTime}
                      isSelected={selectedAlert?.uid === alert.uid}
                      onClick={() => setSelectedAlert(alert)}
                      onViewDetails={() => setDetailAlert(alert)}
                    />
                  ))
                )}
              </div>
            </div>

            {/* Right Column - Map */}
            <div className="flex-1 flex flex-col gap-3 h-full min-w-0">
              {/* Map header */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Map size={15} className="text-blue-500" />
                  <h1 className="font-semibold text-[#1F2937] text-[15px]">Emergency Map</h1>
                  {selectedAlert && (
                    <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
                      Viewing: {getFullName(selectedAlert)}
                    </span>
                  )}
                </div>
              </div>

              {/* Map container */}
              <div className="flex-1 bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden relative">
                <EmergencyMap
                  alerts={filteredAlerts}
                  selectedAlertUid={selectedAlert?.uid ?? null}
                  onMarkerClick={(alert) => {
                    setSelectedAlert(alert);
                    setDetailAlert(alert);
                  }}
                />

                {/* Map overlay hint */}
                {!selectedAlert && (
                  <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-white/90 backdrop-blur-sm border border-slate-100 rounded-full px-4 py-2 shadow-sm pointer-events-none">
                    <p className="text-[12px] text-slate-500">
                      Click a marker or alert card to focus on location
                    </p>
                  </div>
                )}
              </div>
            </div>
          </>
        ) : activeView === "datalog" ? (
          <DataLog alerts={dbAlerts} history={history} />
        ) : (
          <LiveDbStudio alerts={dbAlerts} onRefresh={fetchAlerts} />
        )}
      </main>

      {/* Detail Modal */}
      {detailAlert && (
        <AlertDetailModal
          alert={detailAlert}
          onClose={() => setDetailAlert(null)}
        />
      )}
    </div>
  );
}

function StatBadge({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: "slate" | "blue" | "red" | "amber" | "green" | "yellow";
}) {
  const colorClasses = {
    slate: "text-slate-700",
    blue: "text-blue-600",
    red: "text-red-600",
    amber: "text-amber-600",
    green: "text-green-600",
    yellow: "text-yellow-600",
  };

  return (
    <div className="flex items-center gap-2">
      <span className={`text-[18px] font-bold leading-none ${colorClasses[color]}`}>
        {value}
      </span>
      <span className="text-[12px] text-slate-500">{label}</span>
    </div>
  );
}
