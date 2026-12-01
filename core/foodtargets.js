// 🍱 Food target presets (FOOD-R4, WGT-R2): Lean Cut / Balanced / Muscle, worked out from your latest weight.
// Shared by 🍱 Food → Goals and ⚖️ Weight → "Auto-Sync Food Targets" (spaces never import each other).
import { list, getSettings, saveSettings } from './storage.js';

const DEFAULT_TARGETS = { kcal: 2000, proteinG: 60, carbsG: 250, fatG: 65, fibreG: 30 };
export const PRESETS = {
  cut: { label: '🔥 Lean Cut', kcalPerKg: 25, proteinPerKg: 1.6, fallback: 1700 },
  balanced: { label: '⚖️ Balanced', kcalPerKg: 30, proteinPerKg: 1.2, fallback: 2000 },
  muscle: { label: '💪 Muscle', kcalPerKg: 35, proteinPerKg: 1.8, fallback: 2500 },
};

/** The targets a preset gives for your latest weight: { kcal, proteinG, carbsG, fatG, fibreG, kg }. */
export async function presetFor(key) {
  const p = PRESETS[key] || PRESETS.balanced;
  const latest = (await list('weight').catch(() => [])).sort((a, b) => b.date.localeCompare(a.date))[0];
  const kg = Number(latest?.weightKg) || 0;
  const kcal = kg ? Math.round((kg * p.kcalPerKg) / 50) * 50 : p.fallback;
  const proteinG = kg ? Math.round(kg * p.proteinPerKg) : Math.round((kcal * 0.2) / 4);
  const fatG = Math.round((kcal * 0.27) / 9);
  const carbsG = Math.max(0, Math.round((kcal - proteinG * 4 - fatG * 9) / 4));
  return { kcal, proteinG, carbsG, fatG, fibreG: 30, kg };
}

/** Save a preset as your Food targets (other targets you set, like vitamins, stay). */
export async function applyPreset(key) {
  const s = await getSettings('food', { targets: DEFAULT_TARGETS });
  const { kg, ...macros } = await presetFor(key);
  await saveSettings('food', { targets: { ...(s.targets || {}), ...macros }, preset: key });
  return { ...macros, kg };
}
