import { db } from './index';
import { victims, users } from './schema';
import 'dotenv/config';

// Helper to split full name into first, middle, last
const splitName = (fullName: string) => {
  const parts = fullName.trim().split(' ');
  const firstName = parts[0] || '';
  const middleName = parts.length > 2 ? parts.slice(1, -1).join(' ') : '';
  const lastName = parts.length > 1 ? parts[parts.length - 1] : '';
  return { firstName, middleName, lastName };
};

const alerts = [
  {
    id: "T-001",
    name: "Christyan Prims",
    age: 67,
    gender: "Male",
    timestamp: new Date(Date.now() - 2 * 60 * 1000),
    location: "San Roque, Poblacion",
    isPriority: true,
    lat: 13.405967,
    lng: 123.373144,
    status: "Active",
    contactNumber: "+63 912 345 6789",
    respondingUnit: "Rescue Team Alpha",
  },
  {
    id: "T-002",
    name: "Marvine Mandaragit",
    age: 22,
    gender: "Male",
    timestamp: new Date(Date.now() - 8 * 60 * 1000),
    location: "Bolivar St.",
    isPriority: true,
    lat: 13.404436,
    lng: 123.370193,
    status: "Resolved",
    contactNumber: "+63 917 234 5678",
    respondingUnit: "Rescue Team Bravo",
  },
  {
    id: "T-003",
    name: "Harlen Tiangki",
    age: 19,
    gender: "Female",
    timestamp: new Date(Date.now() - 15 * 60 * 1000),
    location: "Food Court, San Francisco",
    isPriority: false,
    lat: 13.408222,
    lng: 123.374389,
    status: "Active",
    contactNumber: "+63 999 876 5432",
  },
  {
    id: "T-004",
    name: "Joenne Febris",
    age: 35,
    gender: "Female",
    timestamp: new Date(Date.now() - 22 * 60 * 1000),
    location: "Santa Lucia Baras",
    isPriority: false,
    lat: 13.415841,
    lng: 123.369719,
    status: "Responding",
    contactNumber: "+63 918 765 4321",
  },
  {
    id: "T-005",
    name: "Earl Cotes",
    age: 23,
    gender: "Male",
    timestamp: new Date(Date.now() - 38 * 60 * 1000),
    location: "Green Building, C94G+CJF",
    isPriority: false,
    lat: 13.405998,
    lng: 123.376546,
    status: "Active",
    contactNumber: "+63 927 654 3210",
  },
  {
    id: "T-006",
    name: "Vicente Halvar",
    age: 27,
    gender: "Male",
    timestamp: new Date(Date.now() - 52 * 60 * 1000),
    location: "ASOG Technology Business Incubator, San Miguel",
    isPriority: false,
    lat: 13.405599,
    lng: 123.376142,
    status: "Active",
    contactNumber: "+63 905 432 1098",
  },
];

async function seed() {
  console.log('🌱 Seeding database...');

  // Seed Users (Example)
  console.log('Inserting users...');
  await db.insert(users).values([
    { name: 'Admin User', email: 'admin@rescueops.com' },
    { name: 'Marvin', email: 'marvin@rescueops.com' },
  ]).onConflictDoNothing();

  // Seed Victims (Alerts)
  console.log('Inserting victims...');
  // Truncate first to ensure clean data
  await db.delete(victims); 
  
  for (const alert of alerts) {
    const { firstName, middleName, lastName } = splitName(alert.name);
    await db.insert(victims).values({
      id: alert.id,
      firstName,
      middleName,
      lastName,
      age: alert.age,
      sex: alert.gender === 'Male' ? 'M' : alert.gender === 'Female' ? 'F' : 'U',
      medicalStatus: alert.isPriority ? 'Senior' : 'None',
      latitude: alert.lat,
      longitude: alert.lng,
      status: alert.status as "Active" | "Responding" | "Resolved",
      timestamp: alert.timestamp,
    }).onConflictDoNothing();
  }

  console.log('✅ Seeding complete!');
  process.exit(0);
}

seed().catch((err) => {
  console.error('❌ Seeding failed:', err);
  process.exit(1);
});
