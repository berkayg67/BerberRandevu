"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ReviewForm } from "@/components/booking/ReviewForm";
import { api, loadCustomer, saveCustomer, type MineAppointment } from "@/components/booking/api";
import { formatPrice } from "@/lib/domain/money";
import { normalizePhone } from "@/lib/domain/phone";
import { formatDayTr, zonedToUtc, type LocalDate } from "@/lib/domain/time";
import styles from "./directory.module.css";

type Mine = { upcoming: MineAppointment[]; reviewable: MineAppointment[] };

function when(a: MineAppointment) {
  return `${formatDayTr(zonedToUtc(a.date as LocalDate, 12 * 60, "Europe/Istanbul"), "Europe/Istanbul")}, ${a.time}`;
}

/** Ana sayfadaki "Randevularım": numarayla tüm berberlerdeki randevular, iptal ve puan verme. */
export function HomeMine() {
  const [phone, setPhone] = useState("");
  const [data, setData] = useState<Mine | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [armed, setArmed] = useState<string | null>(null);
  const [rate, setRate] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function find(value: string) {
    setNotice(null);
    setArmed(null);
    if (!normalizePhone(value)) return setError("Numarayı 05XX XXX XX XX biçiminde yazın.");
    setError(null);
    setLoading(true);
    try {
      setData(await api.mine(value));
      saveCustomer({ name: loadCustomer().name, phone: value });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  // Bu cihazda daha önce kullanılan numara varsa randevuları kendiliğinden getir.
  useEffect(() => {
    const saved = loadCustomer().phone;
    if (!saved) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPhone(saved);
    if (normalizePhone(saved)) {
      api
        .mine(saved)
        .then(setData)
        .catch(() => {});
    }
  }, []);

  async function cancel(a: MineAppointment) {
    if (armed !== a.id) return setArmed(a.id);
    try {
      await api.cancel(a.shopSlug, a.id, phone);
      setData((d) => d && { ...d, upcoming: d.upcoming.filter((x) => x.id !== a.id) });
      setNotice(`${a.shopName}, ${when(a)} randevunuz iptal edildi. Dükkâna da haber verildi.`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setArmed(null);
    }
  }

  return (
    <section className={styles.mine} aria-label="Randevularım">
      <p className={styles.mineLead}>Randevu alırken yazdığınız telefon numarasıyla tüm berberlerdeki randevularınızı görün.</p>
      <form
        className={styles.lookup}
        onSubmit={(e) => {
          e.preventDefault();
          void find(phone);
        }}
        noValidate
      >
        <input
          className="input"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          enterKeyHint="search"
          placeholder="05XX XXX XX XX"
          aria-label="Cep telefonu"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? "Aranıyor…" : "Göster"}
        </button>
      </form>
      <p className="form-error" role="alert" style={{ marginTop: 8 }}>
        {error}
      </p>
      {notice && <p className={styles.notice}>{notice}</p>}

      {data && data.upcoming.length === 0 && data.reviewable.length === 0 && !notice && (
        <div className="empty">Bu numaraya ait randevu yok.</div>
      )}

      {data && data.upcoming.length > 0 && (
        <>
          <h2 className={styles.subhead}>Yaklaşan</h2>
          <div className="group">
            {data.upcoming.map((a) => (
              <div key={a.id} className={styles.mineRow}>
                <div className={styles.mineInfo}>
                  <Link href={`/${a.shopSlug}`} className={styles.mineShop}>
                    {a.shopName}
                  </Link>
                  <b>{when(a)}</b>
                  <span>
                    {a.serviceName}, usta {a.staffName}, {formatPrice(a.priceKurus)}
                  </span>
                </div>
                <button
                  type="button"
                  className={`btn btn-danger ${armed === a.id ? styles.armed : ""}`}
                  style={{ minHeight: 40, padding: "0 14px" }}
                  onClick={() => cancel(a)}
                >
                  {armed === a.id ? "Emin misiniz?" : "İptal et"}
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      {data && data.reviewable.length > 0 && (
        <>
          <h2 className={styles.subhead}>Nasıldı?</h2>
          <div className="group">
            {data.reviewable.map((a) => (
              <div key={a.id} className={`${styles.mineRow} ${styles.mineStack}`}>
                <div className={styles.mineInfo}>
                  <Link href={`/${a.shopSlug}`} className={styles.mineShop}>
                    {a.shopName}
                  </Link>
                  <b>{a.serviceName}</b>
                  <span>
                    {when(a)}, usta {a.staffName}
                  </span>
                </div>
                {rate === a.id ? (
                  <ReviewForm
                    slug={a.shopSlug}
                    appointmentId={a.id}
                    phone={phone}
                    onDone={() => {
                      setData((d) => d && { ...d, reviewable: d.reviewable.filter((x) => x.id !== a.id) });
                      setRate(null);
                      setNotice("Puanınız kaydedildi, teşekkürler.");
                    }}
                  />
                ) : (
                  <button type="button" className="btn btn-quiet" style={{ minHeight: 40 }} onClick={() => setRate(a.id)}>
                    Puan ver
                  </button>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
