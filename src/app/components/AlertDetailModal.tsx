import { X, MapPin, Clock, User, Shield } from "lucide-react";
import { Alert, getFullName, isPriorityAlert, getPriorityLabel } from "../data/alerts";

interface AlertDetailModalProps {
  alert: Alert;
  onClose: () => void;
}

function formatTimeAgo(date: Date): string {
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins} minute${diffMins > 1 ? "s" : ""} ago`;
  const diffHours = Math.floor(diffMins / 60);
  return `${diffHours} hour${diffHours > 1 ? "s" : ""} ago`;
}

function getSexLabel(sex: string): string {
  return sex === "M" ? "Male" : sex === "F" ? "Female" : sex;
}

export function AlertDetailModal({ alert, onClose }: AlertDetailModalProps) {
  const isPriority = isPriorityAlert(alert.medicalStatus);
  const priorityLabel = getPriorityLabel(alert.medicalStatus);
  const fullName = getFullName(alert);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-slate-900/30 backdrop-blur-sm" />

      {/* Modal */}
      <div
        className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className={`px-6 pt-5 pb-4 ${
            isPriority
              ? "bg-gradient-to-r from-red-50 to-rose-50 border-b border-red-100"
              : "bg-gradient-to-r from-blue-50 to-sky-50 border-b border-blue-100"
          }`}
        >
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span
                  className={`text-xs font-medium px-2 py-0.5 rounded-full border ${
                    isPriority
                      ? "bg-red-100 text-red-700 border-red-200"
                      : "bg-blue-100 text-blue-700 border-blue-200"
                  }`}
                >
                  {alert.id}
                </span>
                {isPriority && (
                  <span className="inline-flex items-center gap-1 text-xs text-red-600 font-medium">
                    <Shield size={12} />
                    {priorityLabel}
                  </span>
                )}
              </div>
              <h2 className="text-xl font-semibold text-[#1F2937]">{fullName}</h2>
              <p className="text-sm text-slate-500 mt-0.5">
                {alert.age}, {getSexLabel(alert.sex)}
              </p>
            </div>
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-slate-600 transition-colors p-1 rounded-lg hover:bg-white/60"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-4">
          {/* Medical Status */}
          {alert.medicalStatus !== "None" && (
            <>
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-500 font-medium">Medical Status</span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium border bg-amber-50 text-amber-700 border-amber-200">
                  <Shield size={13} />
                  {priorityLabel}
                </span>
              </div>
              <hr className="border-slate-100" />
            </>
          )}

          {/* Info grid */}
          <div className="space-y-3">
            {/* Age */}
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-slate-50 flex items-center justify-center shrink-0">
                <User size={15} className="text-slate-400" />
              </div>
              <div>
                <p className="text-xs text-slate-400 mb-0.5">Age</p>
                <p className="text-sm text-[#1F2937] font-medium">{alert.age} years</p>
              </div>
            </div>

            {/* Sex */}
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-slate-50 flex items-center justify-center shrink-0">
                <User size={15} className="text-slate-400" />
              </div>
              <div>
                <p className="text-xs text-slate-400 mb-0.5">Sex</p>
                <p className="text-sm text-[#1F2937] font-medium">{getSexLabel(alert.sex)}</p>
              </div>
            </div>

            {/* Location */}
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-slate-50 flex items-center justify-center shrink-0">
                <MapPin size={15} className="text-slate-400" />
              </div>
              <div className="flex-1">
                <p className="text-xs text-slate-400 mb-0.5">Location</p>
                <p className="text-sm text-[#1F2937] font-semibold leading-tight mb-0.5">
                  {alert.address || "Resolving location..."}
                </p>
                <p className="text-[11px] text-slate-400 font-mono">
                  {alert.latitude.toFixed(6)}, {alert.longitude.toFixed(6)}
                </p>
              </div>
            </div>

            {/* Timestamp */}
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-slate-50 flex items-center justify-center shrink-0">
                <Clock size={15} className="text-slate-400" />
              </div>
              <div>
                <p className="text-xs text-slate-400 mb-0.5">Reported</p>
                <p className="text-sm text-[#1F2937] font-medium">
                  {formatTimeAgo(alert.timestamp)} — {alert.timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </p>
              </div>
            </div>

            {/* Device ID */}
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-slate-50 flex items-center justify-center shrink-0">
                <Shield size={15} className="text-slate-400" />
              </div>
              <div>
                <p className="text-xs text-slate-400 mb-0.5">Device ID</p>
                <p className="text-sm text-[#1F2937] font-medium font-mono">{alert.id}</p>
              </div>
            </div>
          </div>

          {/* Divider */}
          <hr className="border-slate-100" />

          {/* Protocol Info */}
          <div>
            <p className="text-xs text-slate-400 mb-1.5 font-medium uppercase tracking-wide">Protocol Details</p>
            <p className="text-sm text-slate-600 leading-relaxed">
              Data received via LoRa packet in strictly ordered format: ID|FN|MN|LN|Age|Sex|Med|Lat|Lon|Time
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex gap-3">
          <button
            className={`flex-1 py-2.5 rounded-xl text-sm font-medium transition-all ${
              isPriority
                ? "bg-red-500 hover:bg-red-600 text-white"
                : "bg-blue-500 hover:bg-blue-600 text-white"
            }`}
          >
            Acknowledge Alert
          </button>
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl text-sm font-medium border border-slate-200 text-slate-600 hover:bg-white transition-all"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
