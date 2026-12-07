import { relations } from 'drizzle-orm';
import { pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

// Users table with Firebase Auth UID as unique identifier
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  photoUrl: text('photo_url'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// Created apps generated via App Builder
export const createdApps = pgTable('created_apps', {
  id: serial('id').primaryKey(),
  appId: text('app_id').notNull().unique(),
  userId: text('user_id').references(() => users.uid),
  name: text('name').notNull(),
  url: text('url').notNull(),
  packageName: text('package_name'),
  version: text('version'),
  customScheme: text('custom_scheme'),
  configJson: text('config_json'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// Saved chat sessions
export const chatSessions = pgTable('chat_sessions', {
  id: serial('id').primaryKey(),
  sessionId: text('session_id').notNull().unique(),
  userId: text('user_id').references(() => users.uid),
  title: text('title').notNull(),
  messagesJson: text('messages_json'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const usersRelations = relations(users, ({ many }) => ({
  apps: many(createdApps),
  chatSessions: many(chatSessions),
}));

export const createdAppsRelations = relations(createdApps, ({ one }) => ({
  user: one(users, {
    fields: [createdApps.userId],
    references: [users.uid],
  }),
}));

export const chatSessionsRelations = relations(chatSessions, ({ one }) => ({
  user: one(users, {
    fields: [chatSessions.userId],
    references: [users.uid],
  }),
}));
