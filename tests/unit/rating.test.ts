import { describe, expect, it } from "vitest";
import { averageRating, rankingScore, shortAuthorName } from "@/lib/domain/rating";

describe("puan hesabı", () => {
  it("tek 5 yıldızlı yorum, çok sayıda 4,8'lik yorumu geçemez", () => {
    const tek = rankingScore(5, 1);
    const cok = rankingScore(4.8 * 100, 100);
    expect(cok).toBeGreaterThan(tek);
  });
  it("yorumsuz dükkân 4,0'dan başlar ve düşük puanlı yorumlu dükkânın üstünde kalır", () => {
    expect(rankingScore(0, 0)).toBe(4);
    expect(rankingScore(0, 0)).toBeGreaterThan(rankingScore(3 * 10, 10));
  });
  it("ortalama bir ondalıkla; yorum yoksa null", () => {
    expect(averageRating(0, 0)).toBeNull();
    expect(averageRating(29, 6)).toBe(4.8);
  });
  it("yazar adı kısaltılır", () => {
    expect(shortAuthorName("Ali Veli Yılmaz")).toBe("Ali Y.");
    expect(shortAuthorName("ayşe")).toBe("ayşe");
    expect(shortAuthorName("  ")).toBe("Müşteri");
  });
});
