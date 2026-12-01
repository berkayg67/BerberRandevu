/** Türkiye'nin 81 ili (plaka sırasıyla). Dükkân kaydında il listeden seçilir. */
export const PROVINCES = [
  "Adana", "Adıyaman", "Afyonkarahisar", "Ağrı", "Amasya", "Ankara", "Antalya", "Artvin", "Aydın", "Balıkesir",
  "Bilecik", "Bingöl", "Bitlis", "Bolu", "Burdur", "Bursa", "Çanakkale", "Çankırı", "Çorum", "Denizli",
  "Diyarbakır", "Edirne", "Elazığ", "Erzincan", "Erzurum", "Eskişehir", "Gaziantep", "Giresun", "Gümüşhane", "Hakkâri",
  "Hatay", "Isparta", "Mersin", "İstanbul", "İzmir", "Kars", "Kastamonu", "Kayseri", "Kırklareli", "Kırşehir",
  "Kocaeli", "Konya", "Kütahya", "Malatya", "Manisa", "Kahramanmaraş", "Mardin", "Muğla", "Muş", "Nevşehir",
  "Niğde", "Ordu", "Rize", "Sakarya", "Samsun", "Siirt", "Sinop", "Sivas", "Tekirdağ", "Tokat",
  "Trabzon", "Tunceli", "Şanlıurfa", "Uşak", "Van", "Yozgat", "Zonguldak", "Aksaray", "Bayburt", "Karaman",
  "Kırıkkale", "Batman", "Şırnak", "Bartın", "Ardahan", "Iğdır", "Yalova", "Karabük", "Kilis", "Osmaniye",
  "Düzce",
] as const;

/** "üsküdar" / "ÜSKÜDAR" → "Üsküdar". Listede aynı yer farklı yazılışlarla çoğalmasın diye. */
export function titleCaseTr(value: string): string {
  return value
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("tr-TR")
    .replace(/(^|[\s'’-])(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toLocaleUpperCase("tr-TR"));
}

/** "Altunizade Mahallesi" / "altunizade mah." → "Altunizade". Gösterirken "Mah." eklenir. */
export function normalizeNeighborhood(value: string): string {
  const cleaned = value.trim().replace(/\s+(mahallesi|mahalle|mah\.?)$/iu, "");
  return titleCaseTr(cleaned);
}

export type LocationInput = { city?: string; district: string; neighborhood?: string };

/** İl listede olmalı; ilçe zorunlu, mahalle isteğe bağlı. Hata varsa kullanıcıya gösterilecek metni verir. */
export function checkLocation(
  input: LocationInput,
): { ok: true; value: { city: string; district: string; neighborhood: string } } | { ok: false; error: string } {
  const city = (input.city ?? "İstanbul").trim();
  const district = titleCaseTr(input.district);
  const neighborhood = normalizeNeighborhood(input.neighborhood ?? "");
  if (!(PROVINCES as readonly string[]).includes(city)) return { ok: false, error: "İli listeden seçin." };
  if (district.length < 2 || district.length > 40) return { ok: false, error: "İlçeyi yazın." };
  if (neighborhood.length > 40) return { ok: false, error: "Mahalle adı en fazla 40 karakter olabilir." };
  return { ok: true, value: { city, district, neighborhood } };
}
