import { and, asc, desc, eq, gt, isNull, lte } from "drizzle-orm";
import { normalizePhone } from "@/lib/domain/phone";
import { formatTimeTr, utcToZoned } from "@/lib/domain/time";
import { appointments, customers, reviews, shops, staff } from "@/server/db/schema";
import type { Db } from "@/server/db/types";
import { BookingError } from "./errors";

/**
 * Ana sayfadaki "Randevularım": telefon numarasının tüm dükkânlardaki gelecek randevuları
 * ve puanlanmayı bekleyen geçmiş randevuları.
 */
export async function listMyAppointments(db: Db, rawPhone: string, now: Date = new Date()) {
  const phone = normalizePhone(rawPhone);
  if (!phone) {
    throw new BookingError("INVALID_PHONE", "Cep telefonu 05 ile başlamalı ve 11 haneli olmalı.");
  }
  const since = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const base = {
    id: appointments.id,
    startsAt: appointments.startsAt,
    endsAt: appointments.endsAt,
    serviceName: appointments.serviceName,
    priceKurus: appointments.priceKurus,
    staffName: staff.name,
    shopSlug: shops.slug,
    shopName: shops.name,
    timezone: shops.timezone,
  };

  const [upcoming, past] = await Promise.all([
    db
      .select(base)
      .from(appointments)
      .innerJoin(customers, eq(customers.id, appointments.customerId))
      .innerJoin(staff, eq(staff.id, appointments.staffId))
      .innerJoin(shops, eq(shops.id, appointments.shopId))
      .where(and(eq(customers.phone, phone), eq(appointments.status, "active"), gt(appointments.endsAt, now)))
      .orderBy(asc(appointments.startsAt)),
    db
      .select(base)
      .from(appointments)
      .innerJoin(customers, eq(customers.id, appointments.customerId))
      .innerJoin(staff, eq(staff.id, appointments.staffId))
      .innerJoin(shops, eq(shops.id, appointments.shopId))
      .leftJoin(reviews, eq(reviews.appointmentId, appointments.id))
      .where(
        and(
          eq(customers.phone, phone),
          eq(appointments.status, "active"),
          eq(appointments.noShow, false),
          lte(appointments.endsAt, now),
          gt(appointments.endsAt, since),
          isNull(reviews.id),
        ),
      )
      .orderBy(desc(appointments.startsAt))
      .limit(10),
  ]);

  const present = (a: (typeof upcoming)[number]) => ({
    id: a.id,
    shopSlug: a.shopSlug,
    shopName: a.shopName,
    date: utcToZoned(a.startsAt, a.timezone).date,
    time: formatTimeTr(a.startsAt, a.timezone),
    serviceName: a.serviceName,
    staffName: a.staffName,
    priceKurus: a.priceKurus,
  });

  return { upcoming: upcoming.map(present), reviewable: past.map(present) };
}
