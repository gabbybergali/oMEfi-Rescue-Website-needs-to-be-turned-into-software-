/**
 * NEW STRICTLY ORDERED PROTOCOL DATA
 * Maps directly to database schema:
 * ID|FN|MN|LN|Age|Sex|Med|Lat|Lon|Time
 */
export type MedicalStatus = "Senior" | "PWD" | "None";

export interface Alert {
  uid?: number;
  id: string;
  firstName: string;
  middleName: string;
  lastName: string;
  age: number;
  sex: "M" | "F";
  medicalStatus: MedicalStatus;
  latitude: number;
  longitude: number;
  address?: string;
  status: "Active" | "Responding" | "Resolved";
  timestamp: Date;
  createdAt?: Date;
}

export interface HistoryRecord {
  id: number;
  victimId: string;
  latitude: number;
  longitude: number;
  address?: string;
  timestamp: Date;
}

// Helper to generate display name
export function getFullName(alert: Alert): string {
  return `${alert.firstName} ${alert.middleName} ${alert.lastName}`.trim();
}

// Helper to check if priority
export function isPriorityAlert(medicalStatus: MedicalStatus): boolean {
  return medicalStatus !== "None";
}

// Helper to get priority type label
export function getPriorityLabel(medicalStatus: MedicalStatus): string | null {
  if (medicalStatus === "Senior") return "Senior Citizen";
  if (medicalStatus === "PWD") return "PWD";
  return null;
}

export const alerts: Alert[] = [
  {
    id: "T-001",
    firstName: "Christyan",
    middleName: "Marie",
    lastName: "Prims",
    age: 67,
    sex: "M",
    medicalStatus: "Senior",
    latitude: 13.405967,
    longitude: 123.373144,
    timestamp: new Date(Date.now() - 2 * 60 * 1000),
  },
  {
    id: "T-002",
    firstName: "Marvine",
    middleName: "Cruz",
    lastName: "Mandaragit",
    age: 22,
    sex: "M",
    medicalStatus: "PWD",
    latitude: 13.404436,
    longitude: 123.370193,
    timestamp: new Date(Date.now() - 8 * 60 * 1000),
  },
  {
    id: "T-003",
    firstName: "Harlen",
    middleName: "Santos",
    lastName: "Tiangki",
    age: 19,
    sex: "F",
    medicalStatus: "None",
    latitude: 13.408222,
    longitude: 123.374389,
    timestamp: new Date(Date.now() - 15 * 60 * 1000),
  },
  {
    id: "T-004",
    firstName: "Joenne",
    middleName: "Dela",
    lastName: "Febris",
    age: 35,
    sex: "F",
    medicalStatus: "None",
    latitude: 13.415841,
    longitude: 123.369719,
    timestamp: new Date(Date.now() - 22 * 60 * 1000),
  },
  {
    id: "T-005",
    firstName: "Earl",
    middleName: "Joven",
    lastName: "Cotes",
    age: 23,
    sex: "M",
    medicalStatus: "None",
    latitude: 13.405998,
    longitude: 123.376546,
    timestamp: new Date(Date.now() - 38 * 60 * 1000),
  },
  {
    id: "T-006",
    firstName: "Vicente",
    middleName: "Ramos",
    lastName: "Halvar",
    age: 27,
    sex: "M",
    medicalStatus: "None",
    latitude: 13.405599,
    longitude: 123.376142,
    timestamp: new Date(Date.now() - 52 * 60 * 1000),
  },
];
