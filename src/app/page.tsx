import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Logo } from "@/components/brand/Logo";
import { DirectoryFilters } from "@/components/home/DirectoryFilters";
import { DirectoryList } from "@/components/home/DirectoryList";
import { HomeMine } from "@/components/home/HomeMine";
import styles from "@/components/home/home.module.css";
import dir from "@/components/home/directory.module.css";
import { LegalLinks } from "@/components/legal/LegalLinks";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { getDb } from "@/server/db/client";
import { getDirectoryFilters, listDirectory } from "@/server/directory/service";

export const metadata: Metadata = {
  title: { absolute: "Tıraş Vakti: berberini seç, randevunu al" },
  description:
    "Üsküdar ve çevresindeki berberleri puanlarıyla gör, boş saati seç, randevunu online al. Hatırlatma WhatsApp'tan gelir.",
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.slice(0, 80) ?? "";

export default function HomePage({ searchParams }: PageProps<"/">) {
  return (
    <div className={styles.page}>
      <header className={`${styles.head} material`}>
        <Link href="/" aria-label="Tıraş Vakti ana sayfa">
          <Logo size={30} />
        </Link>
        <div className={styles.headRight}>
          <ThemeToggle />
          {/* Geniş ekranda girişler açık; telefonda tek "Giriş" düğmesinin altında. */}
          <Link href="/admin/giris" className={styles.headQuiet}>
            Yönetici girişi
          </Link>
          <Link href="/panel/giris" className={styles.headLink}>
            Berber girişi
          </Link>
          <details className={styles.menu}>
            <summary>Giriş</summary>
            <div className={styles.menuList}>
              <Link href="/panel/giris">Berber girişi</Link>
              <Link href="/admin/giris">Yönetici girişi</Link>
            </div>
          </details>
        </div>
      </header>

      <main>
        <div className={dir.wrap}>
          <h1 className={dir.title}>Berberini seç, randevunu al</h1>
          <p className={dir.sub}>Berberleri puanlarıyla karşılaştır, boş saati gör, birkaç dokunuşla randevunu al.</p>
          <Suspense fallback={<p style={{ marginTop: 24, color: "var(--muted)" }}>Yükleniyor…</p>}>
            <Directory searchParams={searchParams} />
          </Suspense>
        </div>

        <section className={dir.barber} aria-label="Berberler için">
          <div className={dir.barberInner}>
            <h2>Berbersen dükkânını ekle</h2>
            <p>
              Müşterilerin boş saati görüp randevusunu kendisi alsın. Onay ve hatırlatma mesajı kendiliğinden gitsin, sen
              günü tek ekrandan yönet.
            </p>
            <div className={dir.barberActions}>
              <Link href="/panel/kayit" className="btn btn-primary">
                Dükkânını kaydet
              </Link>
              <Link href="/panel/giris" className="btn btn-quiet">
                Berber girişi
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className={styles.foot}>
        <div className={styles.footTop}>
          <Logo size={24} />
          <div className={styles.footLinks}>
            <Link href="/panel/giris">Berber girişi</Link>
            <Link href="/panel/kayit">Kayıt ol</Link>
            <Link href="/admin/giris">Yönetici girişi</Link>
          </div>
        </div>
        <LegalLinks />
      </footer>
    </div>
  );
}

async function Directory({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  await connection();
  const sp = await searchParams;
  const mine = one(sp.sekme) === "randevularim";
  const tabs = (
    <nav className={dir.tabs} aria-label="Bölümler">
      <Link href="/" className={dir.tab} aria-current={mine ? undefined : "page"}>
        Hemen randevu al
      </Link>
      <Link href="/?sekme=randevularim" className={dir.tab} aria-current={mine ? "page" : undefined}>
        Randevularım
      </Link>
    </nav>
  );
  if (mine) {
    return (
      <>
        {tabs}
        <HomeMine />
      </>
    );
  }

  const value = { city: one(sp.city), district: one(sp.district), neighborhood: one(sp.neighborhood), q: one(sp.q) };
  const db = getDb();
  const [tree, cards] = await Promise.all([getDirectoryFilters(db), listDirectory(db, value)]);
  return (
    <>
      {tabs}
      <DirectoryFilters tree={tree} value={value} />
      <DirectoryList cards={cards} filtered={Boolean(value.city || value.district || value.neighborhood || value.q)} />
    </>
  );
}
