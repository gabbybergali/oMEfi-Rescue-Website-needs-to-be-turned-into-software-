import React, { useEffect, useState } from "react";
import { Alert } from "../data/alerts";
import { Database, RefreshCw, Terminal, Search, Shield, Clock, MapPin, CheckCircle2 } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface LiveDbStudioProps {
  alerts: Alert[];
  onRefresh: () => Promise<void>;
}

export const LiveDbStudio: React.FC<LiveDbStudioProps> = ({ alerts, onRefresh }) => {
  const [lastUid, setLastUid] = useState<number | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isManualRefreshing, setIsManualRefreshing] = useState(false);

  const handleManualRefresh = async () => {
    setIsManualRefreshing(true);
    await onRefresh();
    setTimeout(() => setIsManualRefreshing(false), 800);
  };

  // Detect when a new record is added to highlight it
  useEffect(() => {
    if (alerts.length > 0) {
      const currentLastUid = alerts[0].uid || null;
      if (lastUid !== null && currentLastUid !== lastUid) {
        setIsRefreshing(true);
        setTimeout(() => setIsRefreshing(false), 2000);
      }
      setLastUid(currentLastUid);
    }
  }, [alerts]);

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="flex-1 flex flex-col gap-4 h-full min-w-0"
    >
      {/* DB Status Banner */}
      <div className="bg-[#1E293B] rounded-2xl p-4 border border-slate-700 shadow-xl overflow-hidden relative">
        <div className="absolute top-0 right-0 p-4 flex gap-2">
          <button 
            onClick={handleManualRefresh}
            className="flex items-center gap-2 px-3 py-1 bg-slate-700 hover:bg-slate-600 border border-slate-600 rounded-lg text-white text-[10px] font-bold uppercase transition-all"
          >
            <RefreshCw size={12} className={isManualRefreshing ? "animate-spin" : ""} />
            Force Refresh
          </button>
          <div className="flex items-center gap-2 px-3 py-1 bg-green-500/20 border border-green-500/30 rounded-full">
            <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
            <span className="text-[10px] font-bold text-green-400 uppercase tracking-widest">Live Sync Active</span>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-500 flex items-center justify-center shadow-lg shadow-blue-500/20">
            <Database size={24} className="text-white" />
          </div>
          <div>
            <h1 className="text-white font-bold text-lg leading-tight flex items-center gap-2">
              oMEfi Live DB Studio
              {isRefreshing && (
                <motion.span 
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="text-[10px] bg-blue-500 text-white px-2 py-0.5 rounded-md uppercase font-black"
                >
                  New Record Incoming
                </motion.span>
              )}
            </h1>
            <div className="flex items-center gap-3 mt-1">
              <span className="text-slate-400 text-xs font-mono">Channel: victim_updates</span>
              <span className="text-slate-400 text-xs font-mono">•</span>
              <span className="text-slate-400 text-xs font-mono">Protocol: 10-Field Shorthand</span>
            </div>
          </div>
        </div>
      </div>

      {/* Grid Table Container */}
      <div className="flex-1 bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden flex flex-col font-mono">
        {/* Table Header */}
        <div className="grid grid-cols-[80px_100px_200px_80px_120px_180px_1fr] bg-slate-50 border-b border-slate-200 text-[10px] font-bold text-slate-500 uppercase tracking-tighter">
          <div className="px-4 py-3 border-r border-slate-200">UID</div>
          <div className="px-4 py-3 border-r border-slate-200">Device ID</div>
          <div className="px-4 py-3 border-r border-slate-200">Full Name</div>
          <div className="px-4 py-3 border-r border-slate-200">Profile</div>
          <div className="px-4 py-3 border-r border-slate-200">Medical</div>
          <div className="px-4 py-3 border-r border-slate-200">Coordinates</div>
          <div className="px-4 py-3">Timestamp</div>
        </div>

        {/* Live Data Rows */}
        <div className="flex-1 overflow-y-auto bg-slate-50/30">
          <AnimatePresence initial={false}>
            {alerts.map((alert) => (
              <motion.div
                key={alert.uid}
                initial={{ backgroundColor: "rgba(59, 130, 246, 0.2)", height: 0 }}
                animate={{ backgroundColor: "rgba(255, 255, 255, 1)", height: "auto" }}
                transition={{ duration: 0.5 }}
                className="grid grid-cols-[80px_100px_200px_80px_120px_180px_1fr] border-b border-slate-100 hover:bg-blue-50/50 transition-colors text-[12px] group"
              >
                <div className="px-4 py-2.5 border-r border-slate-100 font-bold text-blue-600">
                  {alert.uid || "--"}
                </div>
                <div className="px-4 py-2.5 border-r border-slate-100 text-slate-500 font-bold">
                  {alert.id}
                </div>
                <div className="px-4 py-2.5 border-r border-slate-100 font-semibold text-slate-800">
                  {alert.firstName} {alert.lastName}
                </div>
                <div className="px-4 py-2.5 border-r border-slate-100 text-slate-500 uppercase">
                  {alert.age}y / {alert.sex}
                </div>
                <div className="px-4 py-2.5 border-r border-slate-100">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    alert.medicalStatus === "None" ? "bg-slate-100 text-slate-400" : "bg-amber-100 text-amber-700"
                  }`}>
                    {alert.medicalStatus}
                  </span>
                </div>
                <div className="px-4 py-2.5 border-r border-slate-100 text-[11px] text-slate-400">
                  {alert.latitude.toFixed(6)}, {alert.longitude.toFixed(6)}
                </div>
                <div className="px-4 py-2.5 flex items-center justify-between group">
                  <span className="text-slate-500">{alert.timestamp.toLocaleString()}</span>
                  <div className="opacity-0 group-hover:opacity-100 flex items-center gap-2">
                    <button className="p-1 hover:bg-blue-100 rounded text-blue-600 transition-colors">
                      <Search size={12} />
                    </button>
                    <button className="p-1 hover:bg-green-100 rounded text-green-600 transition-colors">
                      <CheckCircle2 size={12} />
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>

          {alerts.length === 0 && (
            <div className="flex flex-col items-center justify-center py-20 text-slate-400">
              <Terminal size={32} className="mb-4 opacity-20" />
              <p className="text-sm font-mono">Listening for PostgreSQL NOTIFY signals...</p>
            </div>
          )}
        </div>
      </div>

      {/* Terminal Footer */}
      <div className="bg-[#0F172A] rounded-xl p-3 border border-slate-800 shadow-lg font-mono">
        <div className="flex items-center gap-2 mb-2">
          <Terminal size={14} className="text-blue-400" />
          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Live System Logs</span>
        </div>
        <div className="space-y-1">
          <div className="flex gap-3 text-[11px]">
            <span className="text-green-500 font-bold">[READY]</span>
            <span className="text-slate-300">Serial port COM4 established at 9600 baud.</span>
          </div>
          <div className="flex gap-3 text-[11px]">
            <span className="text-blue-500 font-bold">[SYNC]</span>
            <span className="text-slate-300">WebSocket connection active on port 3000.</span>
          </div>
          {alerts.length > 0 && (
            <div className="flex gap-3 text-[11px]">
              <span className="text-amber-500 font-bold">[EVENT]</span>
              <span className="text-slate-300">Last record processed: UID {alerts[0].uid} at {alerts[0].timestamp.toLocaleTimeString()}</span>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
};
