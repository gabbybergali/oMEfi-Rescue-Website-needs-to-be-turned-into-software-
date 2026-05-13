import { pgTable, serial, text, timestamp, integer, doublePrecision } from 'drizzle-orm/pg-core';

/**
 * New Strictly Ordered Protocol Schema (Optimized for LoRa Transmission)
 * Protocol Order: ID|FN|MN|LN|Age|Sex|Med|Lat|Lon|Time
 * Example: oMEfi01|Juan|Dela|Cruz|45|M|Senior|13.405967|123.373144|2024-05-04T14:30:25Z
 */

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const victims = pgTable('victims', {
  uid: serial('uid').primaryKey(), // Internal unique ID for every alert
  id: text('id').notNull(), // Device ID from protocol
  firstName: text('first_name').notNull(),
  middleName: text('middle_name').notNull(),
  lastName: text('last_name').notNull(),
  age: integer('age').notNull(),
  sex: text('sex').notNull(), // M or F
  medicalStatus: text('medical_status').notNull(), // Senior, PWD, or None
  latitude: doublePrecision('latitude').notNull(),
  longitude: doublePrecision('longitude').notNull(),
  address: text('address'), // Reverse geocoded location (e.g. Barangay Ubaliw, Polangui, Albay)
  status: text('status').notNull().default('Active'), // Active, Responding, or Resolved
  timestamp: timestamp('timestamp').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;

export type Victim = typeof victims.$inferSelect;
export type NewVictim = typeof victims.$inferInsert;
