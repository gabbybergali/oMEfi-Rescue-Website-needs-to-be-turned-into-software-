import landmarks from '../data/landmarks.json';

interface Landmark {
  name: string;
  lat: number;
  lon: number;
  category: string;
}

export class OfflineGeocoder {
  /**
   * Calculate distance between two coordinates in meters using Haversine formula
   */
  private static calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371e3; // Earth radius in meters
    const φ1 = (lat1 * Math.PI) / 180;
    const φ2 = (lat2 * Math.PI) / 180;
    const Δφ = ((lat2 - lat1) * Math.PI) / 180;
    const Δλ = ((lon2 - lon1) * Math.PI) / 180;

    const a =
      Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
      Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
  }

  /**
   * Find the nearest landmark to the given coordinates
   */

  /**
   * Calculate bearing between two coordinates
   */
  private static calculateBearing(lat1: number, lon1: number, lat2: number, lon2: number): string {
    const y = Math.sin((lon2 - lon1) * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180);
    const x = Math.cos(lat1 * Math.PI / 180) * Math.sin(lat2 * Math.PI / 180) -
              Math.sin(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.cos((lon2 - lon1) * Math.PI / 180);
    const bearing = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
    
    const directions = ["North", "North-East", "East", "South-East", "South", "South-West", "West", "North-West"];
    return directions[Math.round(bearing / 45) % 8];
  }

  /**
   * Find the nearest landmark with high precision
   */
  public static getNearestPlace(lat: number, lon: number): string {
    let nearestLandmark: Landmark | null = null;
    let minDistance = Infinity;

    for (const landmark of landmarks) {
      const distance = this.calculateDistance(lat, lon, landmark.lat, landmark.lon);
      if (distance < minDistance) {
        minDistance = distance;
        nearestLandmark = landmark;
      }
    }

    if (!nearestLandmark) return `${lat.toFixed(6)}, ${lon.toFixed(6)}`;

    // DYNAMIC BARANGAY DETECTION
    let brgyName = "Nabua Area";
    
    // Check specific high-priority zones first
    const isInSanIsidroInapatan = (lat > 13.370 && lat < 13.395 && lon > 123.320 && lon < 123.350);
    const isInSanIsidroPoblacion = (lat > 13.401 && lat < 13.414 && lon > 123.365 && lon < 123.385);
    const isInCSPC = (lat > 13.4045 && lat < 13.4075 && lon > 123.3745 && lon < 123.3785);
    
    if (isInCSPC) {
      return "CSPC Main Campus, Nabua, Camarines Sur";
    }

    if (isInSanIsidroInapatan || isInSanIsidroPoblacion) {
      brgyName = "San Isidro";
    } else if (nearestLandmark.name.toLowerCase().includes('barangay')) {
      // Extract "San Roque" from "San Roque Barangay Hall"
      brgyName = nearestLandmark.name.replace(/Barangay|Hall|Proper/gi, '').trim();
    } else if (nearestLandmark.name.includes('CSPC') || nearestLandmark.name.includes('Municipal Hall')) {
      brgyName = "San Isidro (Poblacion)";
    }

    const baseAddress = `Barangay ${brgyName}, Nabua, Camarines Sur`;
    return baseAddress;
  }
}
