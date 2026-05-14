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
  uid: serial('uid').primaryKey(),
  id: text('id').notNull().unique(), // Device ID is now UNIQUE for UPSERT logic
  firstName: text('first_name').notNull(),
  middleName: text('middle_name').notNull(),
  lastName: text('last_name').notNull(),
  age: integer('age').notNull(),
  sex: text('sex').notNull(),
  medicalStatus: text('medical_status').notNull(),
  latitude: doublePrecision('latitude').notNull(),
  longitude: doublePrecision('longitude').notNull(),
  address: text('address'),
  status: text('status').notNull().default('Active'),
  timestamp: timestamp('timestamp').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const victimHistory = pgTable('victim_history', {
  id: serial('id').primaryKey(),
  victimId: text('victim_id').notNull(), // Links to Device ID
  latitude: doublePrecision('latitude').notNull(),
  longitude: doublePrecision('longitude').notNull(),
  address: text('address'),
  timestamp: timestamp('timestamp').notNull(),
});

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;

export type Victim = typeof victims.$inferSelect;
export type NewVictim = typeof victims.$inferInsert;

export type VictimHistory = typeof victimHistory.$inferSelect;
export type NewVictimHistory = typeof victimHistory.$inferInsert;
