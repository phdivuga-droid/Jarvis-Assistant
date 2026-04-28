import { eq } from "drizzle-orm";
import { db, jarvisSettings, type JarvisSettingsRow } from "@workspace/db";

export async function getOrInitSettings(): Promise<JarvisSettingsRow> {
  const [existing] = await db
    .select()
    .from(jarvisSettings)
    .where(eq(jarvisSettings.id, 1));
  if (existing) return existing;
  const [created] = await db
    .insert(jarvisSettings)
    .values({ id: 1 })
    .returning();
  return created;
}
