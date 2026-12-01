import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { myAppointments, postReview, shopInfo } from "@/server/api/handlers";
import { createAppointment } from "@/server/booking/service";
import { listDirectory, getDirectoryFilters } from "@/server/directory/service";
import { setReviewHidden } from "@/server/reviews/service";
import { shops } from "@/server/db/schema";
import type { Db } from "@/server/db/types";
import { createTestDb, seedShop } from "./test-db";

// Randevu Cuma 20 Kasım 10:00'da; "şimdi" Cuma öğleden sonra (randevu bitmiş).
const BEFORE = new Date("2026-11-19T12:00:00Z");
const AFTER = new Date("2026-11-20T12:00:00Z");

let db: Db;
let close: () => Promise<void>;
let ctx: Awaited<ReturnType<typeof seedShop>>;
let appointmentId: string;

beforeEach(async () => {
  const t = await createTestDb();
  db = t.db;
  close = () => t.client.close();
  ctx = await seedShop(db);
  const r = await createAppointment(
    db,
    {
      shopId: ctx.shop.id,
      serviceId: ctx.haircut.id,
      staffId: ctx.murat.id,
      date: "2026-11-20",
      time: "10:00",
      customerName: "Ahmet Yılmaz",
      customerPhone: "0532 123 45 67",
      source: "online",
      consent: true,
    },
    BEFORE,
  );
  appointmentId = r.appointment.id;
});
afterAll(async () => {
  await close?.();
});

const review = (over: Record<string, unknown> = {}, now = AFTER) =>
  postReview(db, "test-berber", { appointmentId, phone: "0532 123 45 67", rating: 5, comment: "Temiz iş", ...over }, now);

describe("puan ve yorum", () => {
  it("bitmiş randevuya bir kez puan verilir, sayfada kısaltılmış adla görünür", async () => {
    expect((await review()).status).toBe(201);
    const again = await review();
    expect(again.status).toBe(409);

    const info = (await shopInfo(db, "test-berber", AFTER)).body as {
      rating: { average: number; count: number };
      reviews: { authorName: string; comment: string }[];
      staff: { name: string; rating: number | null }[];
    };
    expect(info.rating).toEqual({ average: 5, count: 1 });
    expect(info.reviews[0]).toMatchObject({ authorName: "Ahmet Y.", comment: "Temiz iş" });
    expect(info.staff.find((m) => m.name === "Murat")?.rating).toBe(5);
  });

  it("randevu bitmeden, yanlış numarayla ya da geçersiz puanla olmaz", async () => {
    expect((await review({}, BEFORE)).status).toBe(400);
    expect((await review({ phone: "0533 999 99 99" })).status).toBe(404);
    expect((await review({ rating: 6 })).status).toBe(400);
    expect((await review({ comment: "a".repeat(501) })).status).toBe(400);
  });

  it("puanlanmayı bekleyen randevu 'Randevularım'da görünür, puanlanınca kaybolur", async () => {
    let mine = (await myAppointments(db, { phone: "0532 123 45 67" }, AFTER)).body as {
      reviewable: { id: string; shopName: string }[];
    };
    expect(mine.reviewable).toHaveLength(1);
    expect(mine.reviewable[0].shopName).toBe("Test Berber");
    await review();
    mine = (await myAppointments(db, { phone: "0532 123 45 67" }, AFTER)).body as typeof mine;
    expect(mine.reviewable).toHaveLength(0);
  });

  it("yönetici yorumu gizleyince puana ve listeye girmez", async () => {
    await review();
    const info = (await shopInfo(db, "test-berber", AFTER)).body as { reviews: { id: string }[] };
    await setReviewHidden(db, info.reviews[0].id, true);
    const after = (await shopInfo(db, "test-berber", AFTER)).body as { rating: { count: number } };
    expect(after.rating.count).toBe(0);
  });
});

describe("berber listesi", () => {
  it("filtreler, puana göre sıralama ve ilk boş saat", async () => {
    const [b] = await db
      .insert(shops)
      .values({
        slug: "ikinci",
        name: "İkinci Berber",
        city: "İstanbul",
        district: "Kadıköy",
        neighborhood: "Moda",
        address: "Moda Cd. 1",
        phone: "0532 000 00 01",
        notifyPhone: "5320000001",
      })
      .returning();
    expect(b.slug).toBe("ikinci");

    const all = await listDirectory(db, {}, BEFORE);
    expect(all.map((c) => c.slug).sort()).toEqual(["ikinci", "test-berber"]);

    const kadikoy = await listDirectory(db, { district: "Kadıköy" }, BEFORE);
    expect(kadikoy.map((c) => c.slug)).toEqual(["ikinci"]);
    expect(await listDirectory(db, { q: "test" }, BEFORE)).toHaveLength(1);

    // Test Berber'in yorumu olunca ikinciyi geçer.
    await review();
    const ranked = await listDirectory(db, {}, AFTER);
    expect(ranked[0].slug).toBe("test-berber");
    expect(ranked[0]).toMatchObject({ average: 5, reviewCount: 1 });
    expect(ranked[0].nextFree).not.toBeNull();
    // Çalışma saati olmayan dükkânın boş saati yok.
    expect(ranked[1].nextFree).toBeNull();
  });

  it("filtre ağacı il, ilçe ve mahalleyi verir", async () => {
    const tree = await getDirectoryFilters(db);
    expect(tree[0]).toMatchObject({ city: "İstanbul" });
    expect(tree[0].districts.map((d) => d.district)).toContain("Üsküdar");
  });
});
