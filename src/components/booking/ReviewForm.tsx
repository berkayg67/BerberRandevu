"use client";

import { useState } from "react";
import { api } from "./api";
import styles from "./review.module.css";

/** Gidilen randevuya 1-5 yıldız ve isteğe bağlı kısa yorum. */
export function ReviewForm({
  slug,
  appointmentId,
  phone,
  onDone,
}: {
  slug: string;
  appointmentId: string;
  phone: string;
  onDone: () => void;
}) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    if (rating === 0) return setError("Önce yıldız verin.");
    setBusy(true);
    setError(null);
    try {
      await api.review(slug, { appointmentId, phone, rating, comment });
      onDone();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className={styles.form}>
      <div className={styles.stars} role="radiogroup" aria-label="Puan">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={rating === n}
            aria-label={`${n} yıldız`}
            className={`${styles.star} ${n <= rating ? styles.filled : ""}`}
            onClick={() => setRating(n)}
          >
            ★
          </button>
        ))}
      </div>
      <textarea
        className={styles.text}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        maxLength={500}
        rows={2}
        placeholder="Yorum (isteğe bağlı)"
        aria-label="Yorum"
      />
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <button type="button" className="btn btn-primary" onClick={send} disabled={busy}>
        {busy ? "Gönderiliyor…" : "Puanı gönder"}
      </button>
    </div>
  );
}
