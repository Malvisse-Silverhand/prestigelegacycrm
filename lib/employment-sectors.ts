// Employment sectors for the Stage 2 form and the lead editor. Stored as the
// plain label on leads.employment_sector; "Others" is special -- it reveals a
// free-text sector name, stored on leads.employment_sector_other.
//
// Kept as a list in code (not a table) so the public form and the CRM editor
// can never disagree about what is valid, same as RACES / MALAYSIAN_BANKS.

export const SECTOR_OTHERS = "Others";

export const EMPLOYMENT_SECTORS = [
  "Not working / Tidak bekerja",
  "Government / civil service",
  "Armed forces & police",
  "Education (teacher / lecturer)",
  "Healthcare",
  "Banking & finance",
  "Insurance / Takaful",
  "Information technology",
  "Telecommunications",
  "Manufacturing",
  "Construction & property",
  "Oil, gas & energy",
  "Retail & wholesale",
  "Food & beverage",
  "Hospitality & tourism",
  "Transport & logistics",
  "Agriculture & plantation",
  "Media & creative",
  "Professional services (legal, accounting, consulting)",
  "Security services",
  "Self-employed / business owner",
  "Student",
  SECTOR_OTHERS,
] as const;

/** "Others — Fishing" for a custom sector, the plain label otherwise. */
export function sectorLabel(sector: string | null | undefined, other: string | null | undefined): string | null {
  const s = (sector ?? "").trim();
  if (!s) return null;
  if (s !== SECTOR_OTHERS) return s;
  const o = (other ?? "").trim();
  return o ? `${SECTOR_OTHERS} — ${o}` : SECTOR_OTHERS;
}
