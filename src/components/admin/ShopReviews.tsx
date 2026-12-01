"use client";

import { useTransition } from "react";
import { setReviewHiddenAction } from "@/app/admin/actions";
import { StarRow } from "@/components/shop/Stars";
import styles from "./admin.module.css";

type Review = { id: string; rating: number; comment: string; authorName: string; hidden: boolean; createdAt: string };

/** Dükkânın yorumları: uygunsuz olanı yönetici gizler, puana ve sayfaya girmez. */
export function ShopReviews({ reviews }: { reviews: Review[] }) {
  const [busy, start] = useTransition();
  if (reviews.length === 0) return <p className={styles.sub}>Henüz yorum yok.</p>;
  return (
    <ul className={styles.reviewList}>
      {reviews.map((r) => (
        <li key={r.id} data-hidden={r.hidden || undefined}>
          <div>
            <b>{r.authorName}</b> <StarRow value={r.rating} />
            {r.comment && <p>{r.comment}</p>}
          </div>
          <button type="button" disabled={busy} onClick={() => start(() => setReviewHiddenAction(r.id, !r.hidden))}>
            {r.hidden ? "Göster" : "Gizle"}
          </button>
        </li>
      ))}
    </ul>
  );
}
