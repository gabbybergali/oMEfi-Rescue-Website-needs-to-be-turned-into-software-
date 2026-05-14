import { Alert, HistoryRecord, getFullName, isPriorityAlert } from "../data/alerts";
import { FileText, Search, Download, Filter, ArrowUpDown, MapPin, Clock, User, Activity } from "lucide-react";
import React from "react";

interface DataLogProps {
  alerts: Alert[];
  history: HistoryRecord[];
}

export const DataLog: React.FC<DataLogProps> = ({ alerts = [], history = [] }) => {
  const [searchTerm, setSearchTerm] = React.useState("");

  // Map history to display format
  const logEntries = (Array.isArray(history) ? history : []).map(h => {
    const victim = (Array.isArray(alerts) ? alerts : []).find(a => a.id === h.victimId);
    return {
      ...h,
      victimInfo: victim ? {
        fullName: getFullName(victim),
        age: victim.age,
        sex: victim.sex,
        medicalStatus: victim.medicalStatus
      } : {
        fullName: "Unknown Victim",
        age: 0,
        sex: "U",
        medicalStatus: "None"
      }
    };
  });

  const filteredLogs = logEntries.filter((log) => {
    return (
      log.victimInfo.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.victimId.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (log.address || "").toLowerCase().includes(searchTerm.toLowerCase())
    );
  });

  const formatDate = (date: Date) => {
    return date.toLocaleString("en-PH", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    });
  };

  const handleExport = () => {
    const headers = ["Timestamp", "Device ID", "Name", "Age", "Sex", "Medical Status", "Address", "Latitude", "Longitude"];
    const rows = filteredLogs.map(log => [
      formatDate(log.timestamp),
      log.victimId,
      log.victimInfo.fullName,
      log.victimInfo.age,
      log.victimInfo.sex,
      log.victimInfo.medicalStatus,
      log.address || "Unknown",
      log.latitude,
      log.longitude
    ]);

    const csvContent = [headers, ...rows].map(e => e.join(",")).join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `oMEfi_Mission_Log_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div 
      className="flex-1 flex flex-col gap-4 h-full min-w-0"
    >
      {/* Header section */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center">
            <FileText size={20} className="text-blue-600" />
          </div>
          <div>
            <h1 className="font-bold text-[#1F2937] text-xl leading-tight">Distress Signal Data Log</h1>
            <p className="text-xs text-slate-500">Historical records of all emergency signals received</p>
          </div>
          <span className="ml-2 text-[11px] bg-blue-100 text-blue-700 font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
            {history.length} Records
          </span>
        </div>
        
        <div className="flex items-center gap-2">
          <button 
            onClick={handleExport}
            className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl text-slate-600 text-sm font-semibold hover:bg-slate-50 hover:border-slate-300 transition-all shadow-sm active:scale-95"
          >
            <Download size={14} />
            Export CSV
          </button>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 flex flex-wrap gap-4 items-center">
        <div className="relative flex-1 min-w-[300px]">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search logs by name, device ID, or status..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-sm text-[#1F2937] outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all"
          />
        </div>
        
        <div className="flex items-center gap-2">
          <button className="flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-slate-600 text-sm font-medium hover:border-blue-300 transition-all">
            <Filter size={14} />
            Filter
          </button>
          <button className="flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-slate-600 text-sm font-medium hover:border-blue-300 transition-all">
            <ArrowUpDown size={14} />
            Sort
          </button>
        </div>
      </div>

      {/* Data Table */}
      <div className="flex-1 bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden flex flex-col">
        <div className="overflow-x-auto flex-1">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-10">
              <tr className="bg-slate-50/80 backdrop-blur-md border-b border-slate-100">
                <th className="px-6 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-widest">Timestamp</th>
                <th className="px-6 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-widest">Device ID</th>
                <th className="px-6 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-widest">Victim Information</th>
                <th className="px-6 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-widest">Medical Status</th>
                <th className="px-6 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-widest">Location</th>
                <th className="px-6 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-widest">Response Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {filteredLogs.length > 0 ? (
                filteredLogs.map((log, index) => (
                  <tr 
                    key={log.id} 
                    className="hover:bg-blue-50/30 transition-colors group cursor-default"
                  >
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2 text-slate-600 text-[13px]">
                        <Clock size={14} className="text-slate-400" />
                        {formatDate(log.timestamp)}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="px-2 py-1 rounded-md bg-slate-100 text-slate-600 text-[11px] font-bold font-mono border border-slate-200 group-hover:bg-blue-100 group-hover:text-blue-700 group-hover:border-blue-200 transition-colors">
                        {log.victimId}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex flex-col">
                        <span className="font-bold text-slate-800 text-[14px]">{log.victimInfo.fullName}</span>
                        <span className="text-[12px] text-slate-500 font-medium">{log.victimInfo.age} yrs • {log.victimInfo.sex === "M" ? "Male" : "Female"}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {isPriorityAlert(log.victimInfo.medicalStatus) ? (
                        <span className={`px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wider shadow-sm ${
                          log.victimInfo.medicalStatus === "Senior" 
                            ? "bg-amber-50 text-amber-600 border border-amber-100" 
                            : "bg-purple-50 text-purple-600 border border-purple-100"
                        }`}>
                          {log.victimInfo.medicalStatus === "Senior" ? "Senior Citizen" : "PWD"}
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-lg bg-slate-50 text-slate-400 text-[11px] font-bold uppercase tracking-wider border border-slate-100">
                          Standard
                        </span>
                       )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex flex-col gap-0.5">
                        <div className="flex items-center gap-1.5 text-slate-700">
                          <MapPin size={14} className="text-blue-500 shrink-0" />
                          <span className="text-[13px] font-semibold leading-tight">{log.address || "Resolving Location..."}</span>
                        </div>
                        <span className="font-mono text-[11px] text-slate-400 ml-5">{log.latitude.toFixed(5)}, {log.longitude.toFixed(5)}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right">
                      <div className="flex justify-start">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-blue-50 text-blue-600 border border-blue-100">
                          Logged
                        </span>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="px-6 py-20 text-center text-slate-400">
                    <div className="bg-slate-50 w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-slate-100">
                      <Activity size={32} className="opacity-20" />
                    </div>
                    <p className="text-lg font-bold text-slate-600">No signals found</p>
                    <p className="text-sm font-medium">Try adjusting your search or filter</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
