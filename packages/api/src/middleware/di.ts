import { createMiddleware } from 'hono/factory';
import { eq, and, desc, gt, inArray, count, ne, sql, isNull } from 'drizzle-orm';
import { db, schema } from '../db/index.js';
import { LocalStorage } from '../storage/local.js';
import { GCSStorage } from '../storage/gcs.js';
import { UploadService } from '../services/upload.js';
import { broadcastToRoom } from '../routes/ws.js';
import type { StorageAdapter } from '../storage/interface.js';
import { normalizeAllowedEmails } from '../lib/permissions.js';
import { unlimitedQuotaChecker } from '../quotas/checker.js';

function createStorage(): StorageAdapter {
  if (process.env.STORAGE_TYPE === 'gcs' && process.env.GCS_BUCKET) {
    return new GCSStorage(process.env.GCS_BUCKET);
  }
  return new LocalStorage(process.env.STORAGE_PATH || './.undraft-storage');
}

export function createDIMiddleware() {
  const storage = createStorage();
  const uploadService = new UploadService(storage);

  return createMiddleware(async (c, next) => {
    // ── Quota checker: defaults to unlimited (OSS behavior). Cloud plugin overrides to enforce commercial tiers. ──
    c.set('quotaChecker' as any, unlimitedQuotaChecker);

    // ── Auth ──
    c.set('authConfig' as any, {
      googleClientId: process.env.GOOGLE_CLIENT_ID || '',
      googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
      redirectUri: process.env.REDIRECT_URI || 'http://localhost:3001/api/auth/google/callback',
      baseUrl: process.env.BASE_URL || 'http://localhost:5173',
    });

    c.set('getSession' as any, async (tokenHash: string) => {
      const result = await db.select({
        id: schema.users.id,
        email: schema.users.email,
        name: schema.users.name,
        avatarUrl: schema.users.avatarUrl,
        plan: schema.users.plan,
      })
        .from(schema.sessions)
        .innerJoin(schema.users, eq(schema.sessions.userId, schema.users.id))
        .where(and(
          eq(schema.sessions.tokenHash, tokenHash),
          gt(schema.sessions.expiresAt, new Date()),
        ))
        .limit(1);
      if (!result[0]) return null;
      return { ...result[0], plan: result[0].plan ?? 'free' };
    });

    c.set('createOrUpdateUser' as any, async (profile: {
      email: string; name: string; avatarUrl?: string; googleId: string;
    }) => {
      const existing = await db.select().from(schema.users)
        .where(eq(schema.users.googleId, profile.googleId)).limit(1);
      if (existing[0]) {
        const [updated] = await db.update(schema.users)
          .set({ name: profile.name, avatarUrl: profile.avatarUrl, updatedAt: new Date() })
          .where(eq(schema.users.id, existing[0].id))
          .returning();
        return { id: updated.id, email: updated.email, name: updated.name, avatarUrl: updated.avatarUrl, plan: updated.plan ?? 'free' };
      }
      const [newUser] = await db.insert(schema.users).values({
        email: profile.email, name: profile.name,
        avatarUrl: profile.avatarUrl, googleId: profile.googleId,
      }).returning();
      return { id: newUser.id, email: newUser.email, name: newUser.name, avatarUrl: newUser.avatarUrl, plan: newUser.plan ?? 'free' };
    });

    c.set('createSession' as any, async (userId: string, tokenHash: string, expiresAt: Date) => {
      await db.insert(schema.sessions).values({ userId, tokenHash, expiresAt });
    });

    c.set('deleteSession' as any, async (tokenHash: string) => {
      await db.delete(schema.sessions).where(eq(schema.sessions.tokenHash, tokenHash));
    });

    // ── Projects ──
    c.set('createProject' as any, async (data: { ownerId: string; name: string; slug: string; description?: string }) => {
      const [project] = await db.insert(schema.projects).values(data).returning();
      return { ...project, allowedEmails: project.allowedEmails ?? [], settings: project.settings ?? {} };
    });

    c.set('listProjects' as any, async (ownerId: string) => {
      return db.select().from(schema.projects)
        .where(eq(schema.projects.ownerId, ownerId))
        .orderBy(desc(schema.projects.createdAt));
    });

    c.set('getProjectBySlug' as any, async (slug: string) => {
      const result = await db.select().from(schema.projects)
        .where(eq(schema.projects.slug, slug)).limit(1);
      const project = result[0] ?? null;
      if (project) {
        project.allowedEmails = normalizeAllowedEmails(project.allowedEmails);
      }
      return project;
    });

    c.set('getOwnerById' as any, async (id: string) => {
      const result = await db.select({ plan: schema.users.plan }).from(schema.users)
        .where(eq(schema.users.id, id)).limit(1);
      return result[0] ?? null;
    });

    c.set('updateProject' as any, async (id: string, data: any) => {
      const clean = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined));
      const [updated] = await db.update(schema.projects)
        .set({ ...clean, updatedAt: new Date() })
        .where(eq(schema.projects.id, id))
        .returning();
      return updated;
    });

    c.set('deleteProject' as any, async (id: string) => {
      // Cascade delete all related records

      // 1. Delete analytics events (via view sessions)
      const sessionRows = await db.select({ id: schema.viewSessions.id })
        .from(schema.viewSessions)
        .where(eq(schema.viewSessions.projectId, id));
      const sIds = sessionRows.map(s => s.id);
      if (sIds.length > 0) {
        await db.delete(schema.analyticsEvents)
          .where(inArray(schema.analyticsEvents.sessionId, sIds));
      }

      // 2. Delete view sessions
      await db.delete(schema.viewSessions)
        .where(eq(schema.viewSessions.projectId, id));

      // 3. Clear comment self-refs, then delete comments
      await db.update(schema.comments)
        .set({ parentId: null })
        .where(eq(schema.comments.projectId, id));
      await db.delete(schema.comments)
        .where(eq(schema.comments.projectId, id));

      // 4. Delete version files
      const versionRows = await db.select({ id: schema.versions.id })
        .from(schema.versions)
        .where(eq(schema.versions.projectId, id));
      const vIds = versionRows.map(v => v.id);
      if (vIds.length > 0) {
        await db.delete(schema.versionFiles)
          .where(inArray(schema.versionFiles.versionId, vIds));
      }

      // 5. Clear version self-refs, then delete versions
      await db.update(schema.versions)
        .set({ parentId: null })
        .where(eq(schema.versions.projectId, id));
      await db.delete(schema.versions)
        .where(eq(schema.versions.projectId, id));

      // 6. Delete project
      await db.delete(schema.projects).where(eq(schema.projects.id, id));
    });

    c.set('isSlugAvailable' as any, async (slug: string) => {
      const result = await db.select({ id: schema.projects.id }).from(schema.projects)
        .where(eq(schema.projects.slug, slug)).limit(1);
      return result.length === 0;
    });

    c.set('isSlugAvailableExcluding' as any, async (slug: string, excludeProjectId: string) => {
      const result = await db.select({ id: schema.projects.id }).from(schema.projects)
        .where(and(eq(schema.projects.slug, slug), ne(schema.projects.id, excludeProjectId)))
        .limit(1);
      return result.length === 0;
    });

    c.set('countUserProjects' as any, async (ownerId: string) => {
      const result = await db.select({ id: schema.projects.id }).from(schema.projects)
        .where(eq(schema.projects.ownerId, ownerId));
      return result.length;
    });

    // ── Versions ──
    c.set('createVersion' as any, async (data: {
      projectId: string; number: number; title?: string;
      source: 'upload' | 'ai_edit' | 'rollback';
      parentId?: string; createdById: string;
      files: Array<{ path: string; contentHash: string; sizeBytes: number; mimeType: string }>;
      entryPoint: string;
    }) => {
      const [version] = await db.insert(schema.versions).values({
        projectId: data.projectId, number: data.number,
        title: data.title, source: data.source,
        parentId: data.parentId, createdById: data.createdById,
      }).returning();

      if (data.files.length > 0) {
        await db.insert(schema.versionFiles).values(
          data.files.map(f => ({
            versionId: version.id, filePath: f.path,
            contentHash: f.contentHash, sizeBytes: f.sizeBytes, mimeType: f.mimeType,
          }))
        );
        for (const f of data.files) {
          try {
            await db.insert(schema.fileBlobs).values({
              contentHash: f.contentHash, storageKey: f.contentHash,
              sizeBytes: f.sizeBytes, mimeType: f.mimeType,
            }).onConflictDoNothing();
          } catch { /* dedup conflict */ }
        }
      }
      return { ...version, files: data.files };
    });

    c.set('listVersions' as any, async (projectId: string) => {
      return db.select().from(schema.versions)
        .where(eq(schema.versions.projectId, projectId))
        .orderBy(desc(schema.versions.number));
    });

    c.set('getVersion' as any, async (projectId: string, number: number) => {
      const [version] = await db.select().from(schema.versions)
        .where(and(eq(schema.versions.projectId, projectId), eq(schema.versions.number, number)))
        .limit(1);
      if (!version) return null;
      const files = await db.select().from(schema.versionFiles)
        .where(eq(schema.versionFiles.versionId, version.id));
      return { ...version, files: files.map(f => ({ path: f.filePath, contentHash: f.contentHash, sizeBytes: f.sizeBytes, mimeType: f.mimeType })) };
    });

    c.set('getVersionManifest' as any, async (projectId: string, number: number) => {
      const [version] = await db.select().from(schema.versions)
        .where(and(eq(schema.versions.projectId, projectId), eq(schema.versions.number, number)))
        .limit(1);
      if (!version) return [];
      return db.select({ path: schema.versionFiles.filePath, contentHash: schema.versionFiles.contentHash })
        .from(schema.versionFiles)
        .where(eq(schema.versionFiles.versionId, version.id));
    });

    c.set('setLiveVersion' as any, async (projectId: string, versionId: string) => {
      await db.update(schema.projects)
        .set({ liveVersionId: versionId, updatedAt: new Date() })
        .where(eq(schema.projects.id, projectId));
    });

    c.set('getLatestVersionNumber' as any, async (projectId: string) => {
      const [result] = await db.select({ number: schema.versions.number })
        .from(schema.versions)
        .where(eq(schema.versions.projectId, projectId))
        .orderBy(desc(schema.versions.number))
        .limit(1);
      return result?.number ?? 0;
    });

    c.set('uploadService' as any, uploadService);

    // ── Serve ──
    c.set('getVersionFiles' as any, async (versionId: string) => {
      return db.select({
        filePath: schema.versionFiles.filePath,
        contentHash: schema.versionFiles.contentHash,
        mimeType: schema.versionFiles.mimeType,
      }).from(schema.versionFiles)
        .where(eq(schema.versionFiles.versionId, versionId));
    });

    c.set('getVersionByNumber' as any, async (projectId: string, number: number) => {
      const [v] = await db.select({ id: schema.versions.id, number: schema.versions.number })
        .from(schema.versions)
        .where(and(eq(schema.versions.projectId, projectId), eq(schema.versions.number, number)))
        .limit(1);
      return v ?? null;
    });

    c.set('getVersionById' as any, async (id: string) => {
      const [v] = await db.select({ id: schema.versions.id, number: schema.versions.number })
        .from(schema.versions)
        .where(eq(schema.versions.id, id))
        .limit(1);
      return v ?? null;
    });

    c.set('storage' as any, storage);
    c.set('overlayUrl' as any, process.env.OVERLAY_URL || '/overlay.js');
    c.set('apiUrl' as any, process.env.API_URL || '/api');

    // ── Comments ──
    c.set('createComment' as any, async (data: {
      projectId: string; authorId: string; body: string;
      anchor?: any; parentId?: string; versionId?: string;
    }) => {
      const [comment] = await db.insert(schema.comments).values(data).returning();
      const [author] = await db.select({ name: schema.users.name, avatarUrl: schema.users.avatarUrl })
        .from(schema.users).where(eq(schema.users.id, data.authorId));
      return { ...comment, authorName: author?.name ?? 'Unknown', authorAvatar: author?.avatarUrl ?? null };
    });

    c.set('listComments' as any, async (projectId: string, versionId?: string) => {
      const conditions = [eq(schema.comments.projectId, projectId)];
      if (versionId) conditions.push(eq(schema.comments.versionId, versionId));

      const rows = await db.select({
        id: schema.comments.id,
        projectId: schema.comments.projectId,
        versionId: schema.comments.versionId,
        authorId: schema.comments.authorId,
        body: schema.comments.body,
        parentId: schema.comments.parentId,
        resolved: schema.comments.resolved,
        anchor: schema.comments.anchor,
        createdAt: schema.comments.createdAt,
        updatedAt: schema.comments.updatedAt,
        authorName: schema.users.name,
        authorAvatar: schema.users.avatarUrl,
      })
        .from(schema.comments)
        .innerJoin(schema.users, eq(schema.comments.authorId, schema.users.id))
        .where(and(...conditions))
        .orderBy(schema.comments.createdAt);
      return rows;
    });

    c.set('updateComment' as any, async (id: string, data: { body?: string; resolved?: boolean }) => {
      const [updated] = await db.update(schema.comments)
        .set({ ...data, updatedAt: new Date() })
        .where(eq(schema.comments.id, id))
        .returning();
      return updated;
    });

    c.set('deleteComment' as any, async (id: string) => {
      await db.delete(schema.comments).where(eq(schema.comments.id, id));
    });

    c.set('getComment' as any, async (id: string) => {
      const rows = await db.select({
        id: schema.comments.id,
        projectId: schema.comments.projectId,
        authorId: schema.comments.authorId,
        body: schema.comments.body,
        parentId: schema.comments.parentId,
        resolved: schema.comments.resolved,
        createdAt: schema.comments.createdAt,
        authorName: schema.users.name,
        authorAvatar: schema.users.avatarUrl,
      })
        .from(schema.comments)
        .innerJoin(schema.users, eq(schema.comments.authorId, schema.users.id))
        .where(eq(schema.comments.id, id))
        .limit(1);
      return rows[0] ?? null;
    });

    c.set('broadcastToRoom' as any, broadcastToRoom);

    // ── Analytics ──
    c.set('ingestEvents' as any, async (projectId: string, events: any[]) => {
      for (const event of events) {
        if (event.type === 'session_start') {
          await db.insert(schema.viewSessions).values({
            projectId,
            visitorId: event.visitorId || 'unknown',
            startedAt: new Date(event.timestamp),
            viewerName: event.data?.viewerName,
          });
        } else if (event.type === 'interaction' && event.data) {
          // Store as analytics event linked to latest session for this visitor
          const [session] = await db.select({ id: schema.viewSessions.id })
            .from(schema.viewSessions)
            .where(and(
              eq(schema.viewSessions.projectId, projectId),
              eq(schema.viewSessions.visitorId, event.visitorId || 'unknown'),
            ))
            .orderBy(desc(schema.viewSessions.startedAt))
            .limit(1);
          if (session) {
            await db.insert(schema.analyticsEvents).values({
              sessionId: session.id,
              type: event.data.eventType || event.type,
              targetSelector: event.data.targetSelector,
              coordinates: event.data.coordinates,
              timestamp: new Date(event.timestamp),
            });
          }
        } else if (event.type === 'session_end' && event.data) {
          // Update session with duration and scroll depth
          const [session] = await db.select({ id: schema.viewSessions.id })
            .from(schema.viewSessions)
            .where(and(
              eq(schema.viewSessions.projectId, projectId),
              eq(schema.viewSessions.visitorId, event.visitorId || 'unknown'),
            ))
            .orderBy(desc(schema.viewSessions.startedAt))
            .limit(1);
          if (session) {
            // Accept both durationMs and totalFocusMs (overlay sends totalFocusMs via getStats())
            const duration = event.data.durationMs ?? event.data.totalFocusMs;
            await db.update(schema.viewSessions).set({
              endedAt: new Date(event.timestamp),
              durationMs: duration,
              maxScrollDepth: event.data.maxScrollDepth,
              interactionCount: event.data.interactionCount,
            }).where(eq(schema.viewSessions.id, session.id));
          }
        } else if (event.type === 'heartbeat' && event.data) {
          // Heartbeats update session duration progressively (fallback for unreliable beforeunload)
          const [session] = await db.select({ id: schema.viewSessions.id })
            .from(schema.viewSessions)
            .where(and(
              eq(schema.viewSessions.projectId, projectId),
              eq(schema.viewSessions.visitorId, event.visitorId || 'unknown'),
            ))
            .orderBy(desc(schema.viewSessions.startedAt))
            .limit(1);
          if (session) {
            const updateFields: Record<string, any> = {
              endedAt: new Date(event.timestamp),
            };
            if (event.data.focusTimeMs != null) {
              updateFields.durationMs = event.data.focusTimeMs;
            }
            if (event.data.scrollDepth != null) {
              updateFields.maxScrollDepth = event.data.scrollDepth;
            }
            await db.update(schema.viewSessions).set(updateFields)
              .where(eq(schema.viewSessions.id, session.id));
          }
        }
      }
    });

    c.set('getViewSessions' as any, async (projectId: string) => {
      return db.select().from(schema.viewSessions)
        .where(eq(schema.viewSessions.projectId, projectId))
        .orderBy(desc(schema.viewSessions.startedAt));
    });

    c.set('getAnalyticsEvents' as any, async (projectId: string) => {
      const rows = await db.select({
        id: schema.analyticsEvents.id,
        type: schema.analyticsEvents.type,
        targetSelector: schema.analyticsEvents.targetSelector,
        coordinates: schema.analyticsEvents.coordinates,
        scrollDepth: schema.analyticsEvents.scrollDepth,
        timestamp: schema.analyticsEvents.timestamp,
      })
        .from(schema.analyticsEvents)
        .innerJoin(schema.viewSessions, eq(schema.analyticsEvents.sessionId, schema.viewSessions.id))
        .where(eq(schema.viewSessions.projectId, projectId));
      return rows;
    });

    // ── Usage counters (generic DB queries; the QuotaChecker decides what to do with them) ──
    c.set('getUserTotalStorageBytes' as any, async (userId: string) => {
      const sumResult = await db.execute(
        sql`SELECT COALESCE(SUM(vf.size_bytes), 0) as total
            FROM version_files vf
            JOIN versions v ON vf.version_id = v.id
            JOIN projects p ON v.project_id = p.id
            WHERE p.owner_id = ${userId}`
      );
      return Number((sumResult as any)[0]?.total ?? 0);
    });

    c.set('countProjectVersions' as any, async (projectId: string) => {
      const result = await db.select({ id: schema.versions.id })
        .from(schema.versions)
        .where(eq(schema.versions.projectId, projectId));
      return result.length;
    });

    c.set('countMonthlyAiEdits' as any, async (ownerId: string) => {
      const now = new Date();
      const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      const result = await db.select({ cnt: count() })
        .from(schema.versions)
        .innerJoin(schema.projects, eq(schema.versions.projectId, schema.projects.id))
        .where(and(
          eq(schema.projects.ownerId, ownerId),
          eq(schema.versions.source, 'ai_edit'),
          gt(schema.versions.createdAt, firstOfMonth),
        ));
      return Number(result[0]?.cnt ?? 0);
    });

    c.set('getVersionFilesWithSize' as any, async (versionId: string) => {
      return db.select({
        filePath: schema.versionFiles.filePath,
        contentHash: schema.versionFiles.contentHash,
        sizeBytes: schema.versionFiles.sizeBytes,
        mimeType: schema.versionFiles.mimeType,
      }).from(schema.versionFiles)
        .where(eq(schema.versionFiles.versionId, versionId));
    });

    // ── API keys ──
    c.set('getApiKeyByHash' as any, async (hash: string) => {
      const rows = await db.select({
        id: schema.apiKeys.id,
        userId: schema.apiKeys.userId,
        revokedAt: schema.apiKeys.revokedAt,
        userIdOut: schema.users.id,
        email: schema.users.email,
        name: schema.users.name,
        avatarUrl: schema.users.avatarUrl,
        plan: schema.users.plan,
      })
        .from(schema.apiKeys)
        .innerJoin(schema.users, eq(schema.apiKeys.userId, schema.users.id))
        .where(and(eq(schema.apiKeys.keyHash, hash), isNull(schema.apiKeys.revokedAt)))
        .limit(1);
      const r = rows[0];
      if (!r) return null;
      return {
        id: r.id,
        userId: r.userId,
        revokedAt: r.revokedAt,
        user: {
          id: r.userIdOut,
          email: r.email,
          name: r.name,
          avatarUrl: r.avatarUrl,
          plan: r.plan ?? 'free',
        },
      };
    });

    c.set('createApiKey' as any, async (data: { userId: string; name: string; keyHash: string; keyPrefix: string }) => {
      const [row] = await db.insert(schema.apiKeys).values(data).returning();
      return {
        id: row.id,
        name: row.name,
        keyPrefix: row.keyPrefix,
        lastUsedAt: row.lastUsedAt,
        createdAt: row.createdAt,
      };
    });

    c.set('listApiKeys' as any, async (userId: string) => {
      const rows = await db.select({
        id: schema.apiKeys.id,
        name: schema.apiKeys.name,
        keyPrefix: schema.apiKeys.keyPrefix,
        lastUsedAt: schema.apiKeys.lastUsedAt,
        createdAt: schema.apiKeys.createdAt,
      })
        .from(schema.apiKeys)
        .where(and(eq(schema.apiKeys.userId, userId), isNull(schema.apiKeys.revokedAt)))
        .orderBy(desc(schema.apiKeys.createdAt));
      return rows;
    });

    c.set('revokeApiKey' as any, async (id: string, userId: string) => {
      const result = await db.update(schema.apiKeys)
        .set({ revokedAt: new Date() })
        .where(and(
          eq(schema.apiKeys.id, id),
          eq(schema.apiKeys.userId, userId),
          isNull(schema.apiKeys.revokedAt),
        ))
        .returning({ id: schema.apiKeys.id });
      return result.length > 0;
    });

    c.set('updateApiKeyLastUsed' as any, async (id: string) => {
      await db.update(schema.apiKeys)
        .set({ lastUsedAt: new Date() })
        .where(eq(schema.apiKeys.id, id));
    });

    // ── Device-code auth ──
    c.set('createDeviceCode' as any, async (data: {
      deviceCode: string; userCode: string; expiresAt: Date;
    }) => {
      const [row] = await db.insert(schema.deviceCodes).values(data).returning();
      return row;
    });

    c.set('getDeviceCodeByDevice' as any, async (deviceCode: string) => {
      const [row] = await db.select().from(schema.deviceCodes)
        .where(eq(schema.deviceCodes.deviceCode, deviceCode))
        .limit(1);
      return row ?? null;
    });

    c.set('getDeviceCodeByUser' as any, async (userCode: string) => {
      const [row] = await db.select().from(schema.deviceCodes)
        .where(eq(schema.deviceCodes.userCode, userCode))
        .limit(1);
      return row ?? null;
    });

    c.set('approveDeviceCode' as any, async (
      deviceCodeRowId: string,
      userId: string,
      apiKeyId: string,
    ) => {
      const [row] = await db.update(schema.deviceCodes)
        .set({ userId, apiKeyId, approvedAt: new Date() })
        .where(eq(schema.deviceCodes.id, deviceCodeRowId))
        .returning();
      return row;
    });

    c.set('touchDeviceCodePoll' as any, async (id: string) => {
      await db.update(schema.deviceCodes)
        .set({ lastPolledAt: new Date() })
        .where(eq(schema.deviceCodes.id, id));
    });

    // ── Idempotency ──
    c.set('getIdempotencyRecord' as any, async (apiKeyId: string, key: string) => {
      const [row] = await db.select().from(schema.idempotencyKeys)
        .where(and(
          eq(schema.idempotencyKeys.apiKeyId, apiKeyId),
          eq(schema.idempotencyKeys.key, key),
          gt(schema.idempotencyKeys.expiresAt, new Date()),
        ))
        .limit(1);
      return row ?? null;
    });

    c.set('saveIdempotencyRecord' as any, async (data: {
      apiKeyId: string; key: string; method: string; path: string;
      status: number; responseBody: unknown; expiresAt: Date;
    }) => {
      await db.insert(schema.idempotencyKeys).values(data as any).onConflictDoNothing();
    });

    await next();
  });
}
