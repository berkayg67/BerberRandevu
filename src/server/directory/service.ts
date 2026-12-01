import { and, asc, eq, ilike, inArray, sql } from "drizzle-orm";
import { rankingScore, averageRating } from "@/lib/domain/rating";
import { addDays, todayIn } from "@/lib/domain/time";
import { reviews, services, shopPhotos, shops, staff } from "@/server/db/schema";
import type { Db } from "@/server/db/types";
import { getDaySlots } from "@/server/booking/service";

export type DirectoryQuery = {
  city?: string;
  district?: string;
  neighborhood?: string;
  q?: string;
};

export type DirectoryCard = {
  slug: string;
  name: string;
  city: string;
  district: string;
  neighborhood: string;
  logoId: string | null;
  average: number | null;
  reviewCount: number;
  staff: { id: string; name: string; photoId: string | null }[];
  /** "Bugün 15:30" gibi; yakın zamanda boş yer yoksa null. */
  nextFree: { dayLabel: "Bugün" | "Yarın"; time: string } | null;
};

const LIMIT = 24;

/** Açık dükkânların il > ilçe > mahalle ağacı; filtre kutuları buradan dolar. */
export async function getDirectoryFilters(db: Db) {
  const rows = await db
    .select({ city: shops.city, district: shops.district, neighborhood: shops.neighborhood })
    .from(shops)
    .where(eq(shops.active, true))
    .groupBy(shops.city, shops.district, shops.neighborhood)
    .orderBy(asc(shops.city), asc(shops.district), asc(shops.neighborhood));

  const tree = new Map<string, Map<string, Set<string>>>();
  for (const r of rows) {
    const districts = tree.get(r.city) ?? new Map<string, Set<string>>();
    const hoods = districts.get(r.district) ?? new Set<string>();
    if (r.neighborhood) hoods.add(r.neighborhood);
    districts.set(r.district, hoods);
    tree.set(r.city, districts);
  }
  return [...tree].map(([city, districts]) => ({
    city,
    districts: [...districts].map(([district, hoods]) => ({ district, neighborhoods: [...hoods] })),
  }));
}

/** Kartlardaki "ilk boş saat": bugün, yoksa yarın; ilk hizmetin süresine göre. */
async function firstFreeSlot(db: Db, shopId: string, timezone: string, now: Date) {
  const [service] = await db
    .select({ id: services.id })
    .from(services)
    .where(and(eq(services.shopId, shopId), eq(services.active, true)))
    .orderBy(asc(services.sort), asc(services.createdAt))
    .limit(1);
  if (!service) return null;
  const today = todayIn(timezone, now);
  for (const [offset, dayLabel] of [
    [0, "Bugün"],
    [1, "Yarın"],
  ] as const) {
    const slots = await getDaySlots(
      db,
      { shopId, serviceId: service.id, date: addDays(today, offset), source: "online" },
      now,
    );
    const free = slots.find((s) => s.freeStaffIds.length > 0);
    if (free) return { dayLabel, time: free.time };
  }
  return null;
}

/**
 * Ana sayfadaki berber listesi. Ağırlıklı puana göre sıralı: yorum sayısı da hesaba katılır,
 * yorumsuz yeni dükkânlar listenin sonuna düşmez (4,0 ile başlar).
 */
export async function listDirectory(
  db: Db,
  query: DirectoryQuery,
  now: Date = new Date(),
): Promise<DirectoryCard[]> {
  const q = query.q?.trim();
  const shopRows = await db
    .select({
      id: shops.id,
      slug: shops.slug,
      name: shops.name,
      city: shops.city,
      district: shops.district,
      neighborhood: shops.neighborhood,
      timezone: shops.timezone,
    })
    .from(shops)
    .where(
      and(
        eq(shops.active, true),
        query.city ? eq(shops.city, query.city) : undefined,
        query.district ? eq(shops.district, query.district) : undefined,
        query.neighborhood ? eq(shops.neighborhood, query.neighborhood) : undefined,
        q ? ilike(shops.name, `%${q.replace(/[%_\\]/g, "")}%`) : undefined,
      ),
    );
  if (shopRows.length === 0) return [];

  const ids = shopRows.map((s) => s.id);
  const [ratingRows, photoRows, staffRows] = await Promise.all([
    db
      .select({
        shopId: reviews.shopId,
        sum: sql<number>`sum(${reviews.rating})::int`,
        count: sql<number>`count(*)::int`,
      })
      .from(reviews)
      .where(and(inArray(reviews.shopId, ids), eq(reviews.hidden, false)))
      .groupBy(reviews.shopId),
    db
      .select({ id: shopPhotos.id, shopId: shopPhotos.shopId, kind: shopPhotos.kind, staffId: shopPhotos.staffId })
      .from(shopPhotos)
      .where(and(inArray(shopPhotos.shopId, ids), inArray(shopPhotos.kind, ["logo", "staff"]))),
    db
      .select({ id: staff.id, shopId: staff.shopId, name: staff.name })
      .from(staff)
      .where(and(inArray(staff.shopId, ids), eq(staff.active, true)))
      .orderBy(asc(staff.sort), asc(staff.createdAt)),
  ]);

  const ranked = shopRows
    .map((s) => {
      const r = ratingRows.find((x) => x.shopId === s.id);
      const sum = r?.sum ?? 0;
      const count = r?.count ?? 0;
      return { shop: s, sum, count, score: rankingScore(sum, count) };
    })
    .sort((a, b) => b.score - a.score || b.count - a.count || a.shop.name.localeCompare(b.shop.name, "tr"))
    .slice(0, LIMIT);

  return Promise.all(
    ranked.map(async ({ shop, sum, count }) => {
      let nextFree: DirectoryCard["nextFree"] = null;
      try {
        nextFree = await firstFreeSlot(db, shop.id, shop.timezone, now);
      } catch {
        nextFree = null;
      }
      return {
        slug: shop.slug,
        name: shop.name,
        city: shop.city,
        district: shop.district,
        neighborhood: shop.neighborhood,
        logoId: photoRows.find((p) => p.shopId === shop.id && p.kind === "logo")?.id ?? null,
        average: averageRating(sum, count),
        reviewCount: count,
        staff: staffRows
          .filter((m) => m.shopId === shop.id)
          .slice(0, 4)
          .map((m) => ({
            id: m.id,
            name: m.name,
            photoId: photoRows.find((p) => p.kind === "staff" && p.staffId === m.id)?.id ?? null,
          })),
        nextFree,
      };
    }),
  );
}
