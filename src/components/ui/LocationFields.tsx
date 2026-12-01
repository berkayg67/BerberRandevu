import { PROVINCES } from "@/lib/domain/location";

type Props = {
  /** Alan kimliklerinin öneki (aynı sayfada iki form olursa çakışmasın). */
  id: string;
  city?: string;
  district?: string;
  neighborhood?: string;
  /** Admin formunda ilçe alanının etiketi farklı olabilir. */
  required?: boolean;
};

/** İl (listeden), ilçe ve mahalle. Ana sayfadaki filtreler bu bilgilerden dolar. */
export function LocationFields({ id, city = "İstanbul", district = "", neighborhood = "", required = true }: Props) {
  return (
    <>
      <div className="field">
        <label htmlFor={`${id}-city`}>İl</label>
        <select id={`${id}-city`} name="city" className="select" defaultValue={city} required={required}>
          {PROVINCES.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor={`${id}-district`}>İlçe</label>
        <input
          id={`${id}-district`}
          name="district"
          className="input"
          defaultValue={district}
          autoCapitalize="words"
          required={required}
        />
      </div>
      <div className="field">
        <label htmlFor={`${id}-hood`}>
          Mahalle <span className="hint">müşteriler mahalleye göre arayabilir</span>
        </label>
        <input id={`${id}-hood`} name="neighborhood" className="input" defaultValue={neighborhood} autoCapitalize="words" />
      </div>
    </>
  );
}
