export const CAMBODIA_CITIES = [
  "Phnom Penh",
  "Siem Reap",
  "Battambang",
  "Preah Sihanouk (Sihanoukville)",
  "Kandal",
  "Kampong Cham",
  "Kampot",
  "Takeo",
  "Banteay Meanchey",
  "Prey Veng",
  "Svay Rieng",
  "Kampong Speu",
  "Kampong Thom",
  "Kampong Chhnang",
  "Kratie",
  "Koh Kong",
  "Pursat",
  "Pailin",
  "Kep",
  "Tbong Khmum",
  "Ratanakiri",
  "Mondulkiri",
  "Stung Treng",
  "Preah Vihear",
  "Oddar Meanchey",
] as const;

export type CambodiaCity = (typeof CAMBODIA_CITIES)[number];

export function isPhnomPenh(city: string): boolean {
  return city.trim().toLowerCase() === "phnom penh";
}
