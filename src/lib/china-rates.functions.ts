import { createServerFn } from "@tanstack/react-start";

/** Public official yuan quote; no account data or external user-controlled URL. */
export const getChinaYuanRate = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const response = await fetch("https://api.nbrb.by/exrates/rates?periodicity=0", { headers: { accept: "application/json" } });
    if (!response.ok) throw new Error("Курс недоступен");
    const list: unknown = await response.json();
    if (!Array.isArray(list)) throw new Error("Курс недоступен");
    const row: unknown = list.find((r: unknown) => r != null && typeof r === "object" && "Cur_Abbreviation" in r && r.Cur_Abbreviation === "CNY");
    if (row == null || typeof row !== "object" || !("Cur_OfficialRate" in row) || !("Cur_Scale" in row)) throw new Error("Курс недоступен");
    const rate = Number(row.Cur_OfficialRate) / Number(row.Cur_Scale);
    if (!Number.isFinite(rate) || rate <= 0) throw new Error("Курс недоступен");
    return { rate };
  } catch { return { rate: null }; }
});