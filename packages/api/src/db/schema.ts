import { pgTable, uuid, text, timestamp, integer, boolean, jsonb, pgEnum, real } from 'drizzle-orm/pg-core';

export const planEnum = pgEnum('plan', ['free', 'pro', 'team']);
export const versionSourceEnum = pgEnum('version_source', ['upload', 'ai_edit', 'rollback']);

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  avatarUrl: text('avatar_url'),
  googleId: text('google_id').unique(),
  plan: planEnum('plan').default('free'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const projects = pgTable('projects', {
  id: uuid('id').primaryKey().defaultRandom(),
  ownerId: uuid('owner_id').references(() => users.id).notNull(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  description: text('description'),
  liveVersionId: uuid('live_version_id'),
  visibility: text('visibility').default('public'),
  allowedEmails: jsonb('allowed_emails').default([]),
  settings: jsonb('settings').default({}),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const versions = pgTable('versions', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').references(() => projects.id).notNull(),
  number: integer('number').notNull(),
  title: text('title'),
  description: text('description'),
  source: versionSourceEnum('source').notNull(),
  parentId: uuid('parent_id').references((): any => versions.id),
  createdById: uuid('created_by_id').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow(),
});

export const versionFiles = pgTable('version_files', {
  id: uuid('id').primaryKey().defaultRandom(),
  versionId: uuid('version_id').references(() => versions.id).notNull(),
  filePath: text('file_path').notNull(),
  contentHash: text('content_hash').notNull(),
  sizeBytes: integer('size_bytes').notNull(),
  mimeType: text('mime_type').notNull(),
});

export const fileBlobs = pgTable('file_blobs', {
  contentHash: text('content_hash').primaryKey(),
  storageKey: text('storage_key').notNull(),
  sizeBytes: integer('size_bytes').notNull(),
  mimeType: text('mime_type').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const comments = pgTable('comments', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').references(() => projects.id).notNull(),
  versionId: uuid('version_id').references(() => versions.id),
  authorId: uuid('author_id').references(() => users.id).notNull(),
  body: text('body').notNull(),
  parentId: uuid('parent_id').references((): any => comments.id),
  resolved: boolean('resolved').default(false),
  anchor: jsonb('anchor'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const sessions = pgTable('sessions', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id).notNull(),
  tokenHash: text('token_hash').notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const apiKeys = pgTable('api_keys', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id).notNull(),
  name: text('name').notNull(),
  keyHash: text('key_hash').notNull().unique(),
  keyPrefix: text('key_prefix').notNull(),
  lastUsedAt: timestamp('last_used_at'),
  revokedAt: timestamp('revoked_at'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const deviceCodes = pgTable('device_codes', {
  id: uuid('id').primaryKey().defaultRandom(),
  deviceCode: text('device_code').notNull().unique(),
  userCode: text('user_code').notNull().unique(),
  apiKeyId: uuid('api_key_id').references(() => apiKeys.id),
  userId: uuid('user_id').references(() => users.id),
  expiresAt: timestamp('expires_at').notNull(),
  approvedAt: timestamp('approved_at'),
  lastPolledAt: timestamp('last_polled_at'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const idempotencyKeys = pgTable('idempotency_keys', {
  id: uuid('id').primaryKey().defaultRandom(),
  apiKeyId: uuid('api_key_id').references(() => apiKeys.id).notNull(),
  key: text('key').notNull(),
  method: text('method').notNull(),
  path: text('path').notNull(),
  status: integer('status').notNull(),
  responseBody: jsonb('response_body').notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const viewSessions = pgTable('view_sessions', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').references(() => projects.id).notNull(),
  versionId: uuid('version_id').references(() => versions.id),
  visitorId: text('visitor_id').notNull(),
  viewerName: text('viewer_name'),
  viewerEmail: text('viewer_email'),
  startedAt: timestamp('started_at').notNull(),
  endedAt: timestamp('ended_at'),
  durationMs: integer('duration_ms'),
  maxScrollDepth: real('max_scroll_depth'),
  interactionCount: integer('interaction_count').default(0),
  userAgent: text('user_agent'),
  referrer: text('referrer'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const analyticsEvents = pgTable('analytics_events', {
  id: uuid('id').primaryKey().defaultRandom(),
  sessionId: uuid('session_id').references(() => viewSessions.id).notNull(),
  type: text('type').notNull(),
  targetSelector: text('target_selector'),
  coordinates: jsonb('coordinates'),
  scrollDepth: real('scroll_depth'),
  timestamp: timestamp('timestamp').notNull(),
});

// Commercial billing tables (subscriptions, paymentEvents, subscriptionStatusEnum)
// live in packages/cloud/src/db/cloud-schema.ts — not part of the OSS core schema.
