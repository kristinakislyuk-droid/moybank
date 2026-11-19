import {
  Bus,
  Coffee,
  Gift,
  HeartPulse,
  Home,
  type LucideIcon,
  Laptop,
  MoreHorizontal,
  PiggyBank,
  Popcorn,
  Shirt,
  ShoppingBasket,
  Smartphone,
  Wallet,
} from "lucide-react";
import type { TxnKind } from "./finance";

export const CATEGORIES: Record<TxnKind, string[]> = {
  expense: [
    "Продукты",
    "Кафе",
    "Транспорт",
    "Жильё",
    "Связь",
    "Здоровье",
    "Одежда",
    "Развлечения",
    "Подарки",
    "Другое",
  ],
  income: ["Зарплата", "Подработка", "Подарки", "Накопления", "Другое"],
};

const ICONS: Record<string, LucideIcon> = {
  Продукты: ShoppingBasket,
  Кафе: Coffee,
  Транспорт: Bus,
  Жильё: Home,
  Связь: Smartphone,
  Здоровье: HeartPulse,
  Одежда: Shirt,
  Развлечения: Popcorn,
  Подарки: Gift,
  Зарплата: Wallet,
  Подработка: Laptop,
  Накопления: PiggyBank,
};

export function categoryIcon(category: string): LucideIcon {
  return ICONS[category] ?? MoreHorizontal;
}
