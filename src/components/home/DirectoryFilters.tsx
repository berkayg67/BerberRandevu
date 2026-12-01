"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import styles from "./directory.module.css";

type Tree = { city: string; districts: { district: string; neighborhoods: string[] }[] }[];
type Value = { city: string; district: string; neighborhood: string; q: string };

/** İl, ilçe ve mahalle seçimi ile ad arama. Seçim adres çubuğuna yazılır; liste sunucuda süzülür. */
export function DirectoryFilters({ tree, value }: { tree: Tree; value: Value }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [q, setQ] = useState(value.q);

  const districts = tree.find((c) => c.city === value.city)?.districts ?? [];
  const hoods = districts.find((d) => d.district === value.district)?.neighborhoods ?? [];

  function go(next: Partial<Value>) {
    const merged = { ...value, q, ...next };
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(merged)) if (v) params.set(k, v);
    start(() => router.replace(params.size ? `/?${params}` : "/", { scroll: false }));
  }

  return (
    <form
      className={styles.filters}
      data-pending={pending || undefined}
      onSubmit={(e) => {
        e.preventDefault();
        go({});
      }}
      role="search"
    >
      <label className={styles.field}>
        <span>İl</span>
        <select value={value.city} onChange={(e) => go({ city: e.target.value, district: "", neighborhood: "" })}>
          <option value="">Tümü</option>
          {tree.map((c) => (
            <option key={c.city}>{c.city}</option>
          ))}
        </select>
      </label>
      <label className={styles.field}>
        <span>İlçe</span>
        <select
          value={value.district}
          disabled={!value.city}
          onChange={(e) => go({ district: e.target.value, neighborhood: "" })}
        >
          <option value="">Tümü</option>
          {districts.map((d) => (
            <option key={d.district}>{d.district}</option>
          ))}
        </select>
      </label>
      <label className={styles.field}>
        <span>Mahalle</span>
        <select
          value={value.neighborhood}
          disabled={!value.district || hoods.length === 0}
          onChange={(e) => go({ neighborhood: e.target.value })}
        >
          <option value="">Tümü</option>
          {hoods.map((h) => (
            <option key={h}>{h}</option>
          ))}
        </select>
      </label>
      <label className={`${styles.field} ${styles.search}`}>
        <span>Ara</span>
        <input
          type="search"
          enterKeyHint="search"
          placeholder="Berber adı"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onBlur={() => q !== value.q && go({})}
        />
      </label>
    </form>
  );
}
