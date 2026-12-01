import Link from "next/link";
import { Avatar } from "@/components/shop/Avatar";
import { RatingBadge } from "@/components/shop/Stars";
import type { DirectoryCard } from "@/server/directory/service";
import styles from "./directory.module.css";

export function DirectoryList({ cards, filtered }: { cards: DirectoryCard[]; filtered: boolean }) {
  if (cards.length === 0) {
    return (
      <div className="empty">
        {filtered ? (
          <>
            Bu bölgede kayıtlı berber yok.{" "}
            <Link href="/" style={{ color: "var(--accent-text)", fontWeight: 600 }}>
              Tüm berberleri göster
            </Link>
          </>
        ) : (
          "Henüz kayıtlı berber yok."
        )}
      </div>
    );
  }
  return (
    <ul className={styles.grid}>
      {cards.map((c) => (
        <li key={c.slug}>
          <Link href={`/${c.slug}`} className={styles.card}>
            <div className={styles.cardTop}>
              <Avatar name={c.name} photoId={c.logoId} size={52} />
              <div className={styles.cardName}>
                <b>{c.name}</b>
                <span>
                  {c.neighborhood ? `${c.neighborhood} Mah., ` : ""}
                  {c.district}
                </span>
              </div>
              <RatingBadge average={c.average} count={c.reviewCount} />
            </div>
            <div className={styles.cardBottom}>
              <span className={styles.stack} aria-label={`${c.staff.length} usta`}>
                {c.staff.map((m) => (
                  <Avatar key={m.id} name={m.name} photoId={m.photoId} size={28} ring />
                ))}
              </span>
              {c.nextFree ? (
                <span className={`${styles.free} ${c.nextFree.dayLabel === "Yarın" ? styles.freeLater : ""}`}>
                  {c.nextFree.dayLabel} {c.nextFree.time} boş
                </span>
              ) : (
                <span className={`${styles.free} ${styles.freeNone}`}>Yakında boş yer yok</span>
              )}
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
