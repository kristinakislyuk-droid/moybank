import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export interface ReceiptResult {
  amount: number | null;
  currency: string | null;
  date: string | null;
  store: string | null;
  category: string | null;
  error: string | null;
}

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["amount", "currency", "date", "store", "category"],
  properties: {
    amount: { type: ["number", "null"], description: "Итоговая сумма к оплате по чеку" },
    currency: { type: ["string", "null"], enum: ["BYN", "RUB", "USD", "EUR", null] },
    date: { type: ["string", "null"], description: "Дата покупки в формате YYYY-MM-DD" },
    store: { type: ["string", "null"], description: "Название магазина или заведения" },
    category: { type: ["string", "null"], description: "Одна категория из списка" },
  },
} as const;

/** Reads a photo of a receipt and returns total, currency, date, store and a suggested category. */
export const scanReceipt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { image: string; categories: string[] }) => {
    if (typeof input?.image !== "string" || !input.image.startsWith("data:image/")) throw new Error("Нужна фотография");
    if (input.image.length > 4_000_000) throw new Error("Фото слишком большое");
    const categories = Array.isArray(input.categories) ? input.categories.filter((c) => typeof c === "string").slice(0, 60) : [];
    return { image: input.image, categories };
  })
  .handler(async ({ data }): Promise<ReceiptResult> => {
    const empty = { amount: null, currency: null, date: null, store: null, category: null };
    try {
      const { generateResponse } = await import("@lovable.dev/ai-gateway");
      const res = await generateResponse({
        model: "openai/gpt-6-astra",
        input: [
          {
            role: "user",
            content: [
              {
                type: "input_text",
                text:
                  "Это фото кассового чека (обычно Беларусь, валюта BYN, если не указано иное). " +
                  "Найди ИТОГОВУЮ сумму к оплате, валюту, дату покупки и название магазина. " +
                  `Выбери самую подходящую категорию расхода строго из списка: ${data.categories.join(", ")}. ` +
                  "Если что-то не видно — верни null.",
              },
              { type: "input_image", image_url: data.image, detail: "high" },
            ],
          },
        ],
        text: { format: { type: "json_schema", name: "receipt", schema: SCHEMA, strict: true } },
      });
      let text = "";
      for (const item of res.output ?? []) {
        if (item.type !== "message") continue;
        for (const c of item.content ?? []) if (c.type === "output_text") text += c.text;
      }
      if (!text) return { ...empty, error: "Не удалось прочитать чек" };
      const parsed = JSON.parse(text) as Omit<ReceiptResult, "error">;
      const amount = typeof parsed.amount === "number" && parsed.amount > 0 ? Math.round(parsed.amount * 100) / 100 : null;
      const date = typeof parsed.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(parsed.date) ? parsed.date : null;
      const category = parsed.category && data.categories.includes(parsed.category) ? parsed.category : null;
      return {
        amount,
        currency: parsed.currency ?? null,
        date,
        store: parsed.store ? String(parsed.store).slice(0, 80) : null,
        category,
        error: amount == null ? "Не нашла итоговую сумму — проверьте фото" : null,
      };
    } catch (e) {
      console.error("scanReceipt failed", e);
      const name = e instanceof Error ? e.constructor.name : "";
      if (name === "PaymentRequiredError") return { ...empty, error: "Распознавание временно недоступно: закончились кредиты" };
      if (name === "RateLimitError") return { ...empty, error: "Слишком много запросов — попробуйте через минуту" };
      return { ...empty, error: "Не удалось распознать чек. Попробуйте ещё раз" };
    }
  });
