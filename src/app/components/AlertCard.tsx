import { MapPin, Clock, User, ChevronRight, ShieldAlert } from "lucide-react";
import { Alert, getFullName, isPriorityAlert, getPriorityLabel } from "../data/alerts";

interface AlertCardProps {
  alert: Alert;
  isSelected: boolean;
  currentTime: Date;
  onClick: () => void;
  onViewDetails: () => void;
}

function formatTimeAgo(date: Date, now: Date): string {
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  
  // If the difference is negative or less than 1 min, it's "Just now"
  if (diffMins < 1) return "Just now";
  
  if (diffMins < 60) return `${diffMins} min${diffMins > 1 ? "s" : ""} ago`;
  const diffHours = Math.floor(diffMins / 60);
  return `${diffHours} hr${diffHours > 1 ? "s" : ""} ago`;
}

function getSexLabel(sex: string): string {
  return sex === "M" ? "Male" : sex === "F" ? "Female" : sex;
}

export function AlertCard({ alert, isSelected, currentTime, onClick, onViewDetails }: AlertCardProps) {
  const isPriority = isPriorityAlert(alert.medicalStatus);
  const priorityLabel = getPriorityLabel(alert.medicalStatus);
  const fullName = getFullName(alert);
  const isActive = alert.status === "Active";

  return (
    <div
      onClick={onClick}
      className={`
        relative rounded-xl p-4 cursor-pointer transition-all duration-200
        ${isActive
          ? "bg-white border-2 border-red-500 hover:shadow-[0_4px_20px_rgba(239,68,68,0.2)]"
          : "bg-slate-50 border border-slate-200 opacity-70 hover:opacity-100 hover:bg-white"
        }
        ${isSelected && !isActive
          ? "border-blue-400 shadow-[0_4px_20px_rgba(59,130,246,0.14)]"
          : !isActive ? "shadow-sm" : "shadow-md"
        }
      `}
    >
      {/* Priority tag */}
      {isPriority && (
        <div className="absolute top-3 right-3">
          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border
            ${isActive ? "bg-red-50 text-red-600 border-red-200" : "bg-slate-100 text-slate-500 border-slate-200"}
          `}>
            <ShieldAlert size={10} />
            {priorityLabel}
          </span>
        </div>
      )}

      <div className="flex items-start gap-3">
        {/* Dot indicator */}
        <div className="mt-1 flex-shrink-0 relative">
          <div
            className={`w-2.5 h-2.5 rounded-full ${
              isActive ? "bg-red-500 animate-pulse shadow-[0_0_8px_rgba(239,68,68,0.8)]" : "bg-slate-400"
            }`}
          />
        </div>

        <div className="flex-1 min-w-0 pr-16">
          {/* Name + ID */}
          <div className="flex items-center gap-2 mb-0.5">
            <span className="font-semibold text-[#1F2937] text-[15px] truncate">
              {fullName}
            </span>
            <span className="text-xs text-slate-400 font-mono shrink-0">{alert.id}</span>
          </div>

          {/* Age / sex + Medical Status */}
          <div className="flex items-center gap-1 text-slate-500 text-[13px] mb-2">
            <User size={11} />
            <span>
              {alert.age} yrs, {getSexLabel(alert.sex)}
            </span>
            {alert.medicalStatus !== "None" && (
              <>
                <span className="mx-1 text-slate-200">|</span>
                <span className="text-[11px] font-medium px-1.5 py-0.5 rounded-full bg-amber-50 text-amber-700">
                  {getPriorityLabel(alert.medicalStatus)}
                </span>
              </>
            )}
          </div>

          {/* Location (Address and coordinates) */}
          <div className="flex items-start gap-1 text-slate-500 text-[13px] mb-1.5">
            <MapPin size={11} className="mt-0.5 shrink-0 text-slate-400" />
            <div className="flex flex-col gap-0.5">
              <span className="text-[12px] font-bold text-slate-700 leading-tight">
                {alert.address || "Fetching location..."}
              </span>
              <span className="text-[10px] font-mono text-slate-400 tracking-tighter">
                {alert.latitude.toFixed(6)}, {alert.longitude.toFixed(6)}
              </span>
            </div>
          </div>

          {/* Time */}
          <div className="flex items-center gap-1 text-slate-400 text-[12px]">
            <Clock size={11} />
            <span>{formatTimeAgo(alert.timestamp, currentTime)}</span>
          </div>
        </div>

        {/* Chevron */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onViewDetails();
          }}
          className="absolute right-3 bottom-3 text-slate-300 hover:text-slate-500 transition-colors p-1 rounded-lg hover:bg-slate-50"
        >
          <ChevronRight size={18} />
        </button>
      </div>
    </div>
  );
}
