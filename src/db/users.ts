import { db } from './index.ts';
import { users, createdApps } from './schema.ts';
import { eq } from 'drizzle-orm';

export async function getOrCreateUser(uid: string, email: string, displayName?: string, photoUrl?: string) {
  try {
    const result = await db.insert(users)
      .values({
        uid,
        email,
        displayName: displayName || null,
        photoUrl: photoUrl || null,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          ...(displayName ? { displayName } : {}),
          ...(photoUrl ? { photoUrl } : {}),
          updatedAt: new Date(),
        },
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error("Database user upsert failed:", error);
    throw new Error("Database operation failed. Please try again later.", { cause: error });
  }
}

export async function getUserApps(userId: string) {
  try {
    return await db.select().from(createdApps).where(eq(createdApps.userId, userId));
  } catch (error) {
    console.error("Database query failed:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}

export async function saveUserApp(data: {
  appId: string;
  userId: string;
  name: string;
  url: string;
  packageName?: string;
  version?: string;
  customScheme?: string;
  configJson?: string;
}) {
  try {
    const result = await db.insert(createdApps)
      .values({
        appId: data.appId,
        userId: data.userId,
        name: data.name,
        url: data.url,
        packageName: data.packageName || null,
        version: data.version || null,
        customScheme: data.customScheme || null,
        configJson: data.configJson || null,
      })
      .onConflictDoUpdate({
        target: createdApps.appId,
        set: {
          name: data.name,
          url: data.url,
          packageName: data.packageName || null,
          version: data.version || null,
          customScheme: data.customScheme || null,
          configJson: data.configJson || null,
          updatedAt: new Date(),
        },
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error("Database app save failed:", error);
    throw new Error("Database operation failed. Please try again later.", { cause: error });
  }
}
