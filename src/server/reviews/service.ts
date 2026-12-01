import { and, desc, eq, gt, isNull, lte, sql } from "drizzle-orm";
import { normalizePhone } from "@/lib/domain/phone";
import { averageRating, shortAuthorName } from "@/lib/domain/rating";
import { appointments, customers, reviews, staff } from "@/server/db/schema";
import type { Db } from "@/server/db/types";
import { BookingError } from "@/server/booking/errors";

export type RatingSummary = { average: number | null; count: number; sum: number };

/** Bir dükkânın görünür yorumlarının toplamı ve adedi. */
export async function getShopRating(db: Db, shopId: string): Promise<RatingSummary> {
  const [row] = await db
    .select({
      sum: sql<number>`coalesce(sum(${reviews.rating}), 0)::int`,
      count: sql<number>`count(*)::int`,
    })
    .from(reviews)
    .where(and(eq(reviews.shopId, shopId), eq(reviews.hidden, false)));
  const sum = row?.sum ?? 0;
  const count = row?.count ?? 0;
  return { sum, count, average: averageRating(sum, count) };
}

/** Ustaların kendi puanları (yorumda usta işaretliyse). */
export async function getStaffRatings(db: Db, shopId: string): Promise<Map<string, RatingSummary>> {
  const rows = await db
    .select({
      staffId: reviews.staffId,
      sum: sql<number>`sum(${reviews.rating})::int`,
      count: sql<number>`count(*)::int`,
    })
    .from(reviews)
    .where(and(eq(reviews.shopId, shopId), eq(reviews.hidden, false), sql`${reviews.staffId} is not null`))
    .groupBy(reviews.staffId);
  const map = new Map<string, RatingSummary>();
  for (const r of rows) {
    if (r.staffId) map.set(r.staffId, { sum: r.sum, count: r.count, average: averageRating(r.sum, r.count) });
  }
  return map;
}

/** Berber sayfasında gösterilen son yorumlar. */
export async function listShopReviews(db: Db, shopId: string, limit = 6) {
  const rows = await db
    .select({
      id: reviews.id,
      rating: reviews.rating,
      comment: reviews.comment,
      authorName: reviews.authorName,
      createdAt: reviews.createdAt,
    })
    .from(reviews)
    .where(and(eq(reviews.shopId, shopId), eq(reviews.hidden, false)))
    .orderBy(desc(reviews.createdAt))
    .limit(limit);
  return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
}

/** Telefon numarasının henüz puanlamadığı, tamamlanmış (gelinmiş) randevular. */
export async function listReviewableByPhone(
  db: Db,
  params: { shopId?: string; phone: string },
  now: Date = new Date(),
) {
  const phone = normalizePhone(params.phone);
  if (!phone) {
    throw new BookingError("INVALID_PHONE", "Cep telefonu 05 ile başlamalı ve 11 haneli olmalı.");
  }
  const since = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  return db
    .select({
      id: appointments.id,
      shopId: appointments.shopId,
      startsAt: appointments.startsAt,
      serviceName: appointments.serviceName,
      staffId: appointments.staffId,
      staffName: staff.name,
    })
    .from(appointments)
    .innerJoin(customers, eq(customers.id, appointments.customerId))
    .innerJoin(staff, eq(staff.id, appointments.staffId))
    .leftJoin(reviews, eq(reviews.appointmentId, appointments.id))
    .where(
      and(
        params.shopId ? eq(appointments.shopId, params.shopId) : undefined,
        eq(customers.phone, phone),
        eq(appointments.status, "active"),
        eq(appointments.noShow, false),
        lte(appointments.endsAt, now),
        gt(appointments.endsAt, since),
        isNull(reviews.id),
      ),
    )
    .orderBy(desc(appointments.startsAt))
    .limit(10);
}

export type SubmitReviewInput = {
  shopId: string;
  appointmentId: string;
  phone: string;
  rating: number;
  comment: string;
};

/**
 * Yalnızca randevusu bitmiş müşteri, randevu başına bir kez puan verir.
 * Müşteri telefon numarasıyla doğrulanır; yorumda yalnızca kısaltılmış ad görünür.
 */
export async function submitReview(db: Db, input: SubmitReviewInput, now: Date = new Date()) {
  const phone = normalizePhone(input.phone);
  if (!phone) {
    throw new BookingError("INVALID_PHONE", "Cep telefonu 05 ile başlamalı ve 11 haneli olmalı.");
  }
  if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) {
    throw new BookingError("INVALID_INPUT", "Puan 1 ile 5 arasında olmalı.");
  }
  const comment = input.comment.trim();
  if (comment.length > 500) {
    throw new BookingError("INVALID_INPUT", "Yorum en fazla 500 karakter olabilir.");
  }

  const [appt] = await db
    .select({
      id: appointments.id,
      staffId: appointments.staffId,
      status: appointments.status,
      noShow: appointments.noShow,
      endsAt: appointments.endsAt,
      customerName: customers.name,
    })
    .from(appointments)
    .innerJoin(customers, eq(customers.id, appointments.customerId))
    .where(
      and(
        eq(appointments.id, input.appointmentId),
        eq(appointments.shopId, input.shopId),
        eq(customers.phone, phone),
      ),
    );
  if (!appt) throw new BookingError("NOT_FOUND", "Randevu bulunamadı.");
  if (appt.status !== "active" || appt.noShow || appt.endsAt > now) {
    throw new BookingError("INVALID_INPUT", "Yalnızca gittiğiniz randevuyu puanlayabilirsiniz.");
  }

  const inserted = await db
    .insert(reviews)
    .values({
      shopId: input.shopId,
      appointmentId: appt.id,
      staffId: appt.staffId,
      rating: input.rating,
      comment,
      authorName: shortAuthorName(appt.customerName),
    })
    .onConflictDoNothing({ target: reviews.appointmentId })
    .returning({ id: reviews.id });
  if (inserted.length === 0) {
    throw new BookingError("ALREADY_REVIEWED", "Bu randevuyu zaten puanladınız.");
  }
  return { id: inserted[0].id };
}

/** Yönetici uygunsuz yorumu gizler ya da yeniden gösterir. */
export async function setReviewHidden(db: Db, reviewId: string, hidden: boolean) {
  const rows = await db
    .update(reviews)
    .set({ hidden })
    .where(eq(reviews.id, reviewId))
    .returning({ id: reviews.id });
  if (rows.length === 0) throw new BookingError("NOT_FOUND", "Yorum bulunamadı.");
}

/** Yönetici panelinde bir dükkânın tüm yorumları (gizlenenler dahil). */
export async function listReviewsForAdmin(db: Db, shopId: string) {
  return db
    .select({
      id: reviews.id,
      rating: reviews.rating,
      comment: reviews.comment,
      authorName: reviews.authorName,
      hidden: reviews.hidden,
      createdAt: reviews.createdAt,
    })
    .from(reviews)
    .where(eq(reviews.shopId, shopId))
    .orderBy(desc(reviews.createdAt))
    .limit(50);
}
