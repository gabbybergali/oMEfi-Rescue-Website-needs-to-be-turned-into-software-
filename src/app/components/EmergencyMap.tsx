import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Alert, getFullName, isPriorityAlert, getPriorityLabel } from "../data/alerts";

interface EmergencyMapProps {
  alerts: Alert[];
  selectedAlertUid: number | null;
  onMarkerClick: (alert: Alert) => void;
}

function getSexLabel(sex: string): string {
  return sex === "M" ? "Male" : sex === "F" ? "Female" : sex;
}

// Convert decimal coordinates to DMS format (e.g., 13°24'21.3"N 123°22'33.0"E)
function convertToDMS(lat: number, lng: number): string {
  const convertCoord = (decimal: number, isLatitude: boolean) => {
    const d = Math.abs(decimal);
    const degrees = Math.floor(d);
    const minutes = Math.floor((d - degrees) * 60);
    const seconds = ((d - degrees - minutes / 60) * 3600).toFixed(1);
    const direction = isLatitude ? (decimal >= 0 ? "N" : "S") : (decimal >= 0 ? "E" : "W");
    return `${degrees}°${minutes}'${seconds}"${direction}`;
  };

  const latDMS = convertCoord(lat, true);
  const lngDMS = convertCoord(lng, false);
  return `${latDMS} ${lngDMS}`;
}

export function EmergencyMap({ alerts, selectedAlertUid, onMarkerClick }: EmergencyMapProps) {
  const mapRef = useRef<L.Map | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const markersRef = useRef<Map<number, L.Marker>>(new Map());

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    // Extended Philippines bounds to show full country
    const philippinesBounds = L.latLngBounds(
      L.latLng(5, 119),    // Southwest corner (Mindanao)
      L.latLng(19, 129)    // Northeast corner (Luzon)
    );

    const map = L.map(containerRef.current, {
      center: [12, 122],
      zoom: 6,
      zoomControl: false,
      maxBounds: philippinesBounds,
      maxBoundsViscosity: 0.8,
      minZoom: 6,
      maxZoom: 19, // Allow street-level zoom with buildings
    });

    L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>',
      subdomains: "abcd",
      maxZoom: 19,
    }).addTo(map);

    L.control.zoom({ position: "bottomright" }).addTo(map);

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // Track which markers are still valid
    const currentUids = new Set(alerts.map(a => a.uid).filter((uid): uid is number => uid !== undefined));
    
    // Remove markers for alerts that no longer exist
    markersRef.current.forEach((_, uid) => {
      if (!currentUids.has(uid)) {
        markersRef.current.get(uid)?.remove();
        markersRef.current.delete(uid);
      }
    });

    alerts.forEach((alert, index) => {
      if (!alert.uid) return;

      const isPriority = isPriorityAlert(alert.medicalStatus);
      const isSelected = alert.uid === selectedAlertUid;
      const isActive = alert.status === "Active";
      const fullName = getFullName(alert);
      const priorityLabel = getPriorityLabel(alert.medicalStatus);
      const sexLabel = getSexLabel(alert.sex);

      const markerColor = isActive ? "#EF4444" : "#94A3B8";
      const shadowColor = isActive ? "rgba(239,68,68,0.5)" : "rgba(148,163,184,0.3)";
      const bgGlow = isActive ? "rgba(239,68,68,0.2)" : "transparent";

      const markerHtml = `
        <div style="position: relative; display: flex; align-items: center; justify-content: center; opacity: ${isActive ? "1" : "0.7"};">
          <div style="width: ${isSelected || isActive ? "20px" : "14px"}; height: ${isSelected || isActive ? "20px" : "14px"}; border-radius: 50%; background: ${markerColor}; border: ${isSelected || isActive ? "3px" : "2px"} solid white; box-shadow: 0 2px 8px ${shadowColor}; transition: all 0.2s ease;"></div>
          ${isSelected || isActive ? `<div style="position: absolute; width: 30px; height: 30px; border-radius: 50%; background: ${bgGlow}; ${isActive ? 'animation: ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite;' : ''}"></div>` : ""}
        </div>
      `;

      const icon = L.divIcon({
        html: markerHtml,
        className: "",
        iconSize: [isSelected || isActive ? 30 : 18, isSelected || isActive ? 30 : 18],
        iconAnchor: [isSelected || isActive ? 15 : 9, isSelected || isActive ? 15 : 9],
      });

      const zIndex = (isActive ? 1000 : 0) + (alerts.length - index);
      const latlng = L.latLng(alert.latitude, alert.longitude);

      let marker = markersRef.current.get(alert.uid);

      const tooltipContent = `<div style="font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif; padding: 10px 12px; font-size: 11px;">
            <div style="font-weight: 600; color: #1F2937; font-size: 12px; margin-bottom: 6px; display: flex; align-items: center; gap: 8px;">
              <span>${fullName}</span>
              ${isPriority ? `<span style="background-color: #FEF2F2; color: #DC2626; font-size: 10px; font-weight: 500; padding: 3px 8px; border-radius: 20px; border: 1px solid #FECACA; display: inline-flex; align-items: center; gap: 3px; white-space: nowrap;">
                <svg style="width: 11px; height: 11px; flex-shrink: 0;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
                  <line x1="12" y1="9" x2="12" y2="13"></line>
                  <line x1="12" y1="17" x2="12.01" y2="17"></line>
                </svg>
                ${priorityLabel}
              </span>` : ""}
            </div>
            <div style="color: #6B7280; line-height: 1.6;">
              <div>${alert.age}, ${sexLabel}</div>
              <div style="color: #1F2937; font-weight: 700; margin-top: 4px; font-size: 11px;">${alert.address || "Nabua Area"}</div>
              <div style="color: #6B7280; font-family: monospace; font-size: 10px;">${alert.latitude.toFixed(6)}, ${alert.longitude.toFixed(6)}</div>
            </div>
          </div>`;

      if (marker) {
        // Update existing marker position and icon
        marker.setLatLng(latlng);
        marker.setIcon(icon);
        marker.setZIndexOffset(zIndex);
        marker.setTooltipContent(tooltipContent);
      } else {
        // Create new marker
        marker = L.marker(latlng, { 
          icon,
          zIndexOffset: zIndex
        })
        .addTo(map)
        .bindTooltip(tooltipContent, {
          direction: "top",
          offset: [0, -10],
          className: "leaflet-custom-tooltip",
        });

        marker.on("click", () => onMarkerClick(alert));
        markersRef.current.set(alert.uid, marker);
      }
    });
  }, [alerts, selectedAlertUid, onMarkerClick]);

  // Pan to selected alert
  useEffect(() => {
    if (!selectedAlertUid || !mapRef.current) return;
    const alert = alerts.find((a) => a.uid === selectedAlertUid);
    if (alert) {
      mapRef.current.setView([alert.latitude, alert.longitude], 15, { animate: true });
    }
  }, [selectedAlertUid, alerts]);

  return (
    <div className="relative w-full h-full">
      <div ref={containerRef} className="w-full h-full rounded-xl overflow-hidden" />

      {/* Custom CSS for tooltip */}
      <style>{`
        .leaflet-custom-tooltip {
          background: white !important;
          border: 1px solid #E5E7EB !important;
          border-radius: 10px !important;
          box-shadow: 0 4px 16px rgba(0,0,0,0.08) !important;
          padding: 8px 12px !important;
          font-family: Inter, sans-serif !important;
        }
        .leaflet-custom-tooltip::before {
          border-top-color: #E5E7EB !important;
        }
        .leaflet-tooltip-top.leaflet-custom-tooltip::before {
          border-top-color: #E5E7EB !important;
        }
        @keyframes ping {
          0% { transform: scale(0.5); opacity: 0.8; }
          100% { transform: scale(2); opacity: 0; }
        }
      `}</style>
    </div>
  );
}
