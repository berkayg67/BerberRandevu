import styles from "./Stars.module.css";

/** 4.9 → "4,9" */
export function formatRating(value: number): string {
  return value.toFixed(1).replace(".", ",");
}

/** Puanı tek yıldız ve sayıyla gösterir: "★ 4,9". Puan yoksa "Yeni". */
export function RatingBadge({ average, count }: { average: number | null; count: number }) {
  if (average == null) return <span className={styles.new}>Yeni</span>;
  return (
    <span className={styles.badge} aria-label={`${formatRating(average)} puan, ${count} yorum`}>
      <span className={styles.star} aria-hidden="true">
        ★
      </span>
      <b>{formatRating(average)}</b>
      <span className={styles.count}>({count})</span>
    </span>
  );
}

/** Yorumda gösterilen beş yıldız (dolu / boş). */
export function StarRow({ value }: { value: number }) {
  return (
    <span className={styles.row} role="img" aria-label={`5 üzerinden ${value}`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={n <= value ? styles.on : styles.off} aria-hidden="true">
          ★
        </span>
      ))}
    </span>
  );
}
