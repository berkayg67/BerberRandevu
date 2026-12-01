import { describe, expect, it } from "vitest";
import { checkLocation, normalizeNeighborhood, titleCaseTr } from "@/lib/domain/location";

describe("konum", () => {
  it("Türkçe büyük harf", () => {
    expect(titleCaseTr("üsküdar")).toBe("Üsküdar");
    expect(titleCaseTr("ÇENGELKÖY  mah")).toBe("Çengelköy Mah");
    expect(titleCaseTr("ısparta")).toBe("Isparta");
  });
  it("mahalle son ekini atar", () => {
    expect(normalizeNeighborhood("altunizade mahallesi")).toBe("Altunizade");
    expect(normalizeNeighborhood("Bulgurlu Mah.")).toBe("Bulgurlu");
    expect(normalizeNeighborhood("")).toBe("");
  });
  it("il listeden, ilçe zorunlu", () => {
    expect(checkLocation({ district: "üsküdar" })).toEqual({
      ok: true,
      value: { city: "İstanbul", district: "Üsküdar", neighborhood: "" },
    });
    expect(checkLocation({ city: "Atlantis", district: "X1" }).ok).toBe(false);
    expect(checkLocation({ city: "İzmir", district: "a" }).ok).toBe(false);
  });
});
