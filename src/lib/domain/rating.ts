/**
 * Puan hesabı. Listede sıralama ham ortalamaya değil, yorum sayısını da hesaba katan
 * ağırlıklı puana göre yapılır: tek bir 5 yıldızlı yorum, yüzlerce 4,8'lik yorumu geçemesin.
 */
export const PRIOR_MEAN = 4;
export const PRIOR_WEIGHT = 5;

/** Ağırlıklı puan: (toplam + ağırlık × ön ortalama) / (adet + ağırlık). Yorumsuz dükkân 4'ten başlar. */
export function rankingScore(sum: number, count: number): number {
  return (sum + PRIOR_WEIGHT * PRIOR_MEAN) / (count + PRIOR_WEIGHT);
}

/** Gösterilecek ortalama, bir ondalıkla. Yorum yoksa null. */
export function averageRating(sum: number, count: number): number | null {
  if (count <= 0) return null;
  return Math.round((sum / count) * 10) / 10;
}

/** "Ali Veli Yılmaz" → "Ali Y."; tek isim olduğu gibi kalır. Tam ad herkese açık gösterilmez. */
export function shortAuthorName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Müşteri";
  const first = parts[0];
  if (parts.length === 1) return first;
  const last = parts[parts.length - 1];
  return `${first} ${last.charAt(0).toLocaleUpperCase("tr-TR")}.`;
}
