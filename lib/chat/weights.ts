const POUNDS_PER_KG = 2.20462262

export type WeightUnit = "lb" | "kg"

export function toPounds(weight: number, unit: WeightUnit) {
  const pounds = unit === "kg" ? weight * POUNDS_PER_KG : weight
  return Math.round(pounds * 100) / 100
}
