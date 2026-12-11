import { format } from "date-fns";

/**
 * Formats integer paise in Indian rupee format: Rs 1,23,456.00
 */
export function formatRs(paise: number): string {
  const rupees = paise / 100;
  const formatted = rupees.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `Rs ${formatted}`;
}

/**
 * Compact Indian rupee format without trailing .00 for tight cells when desired.
 */
export function formatRsWhole(paise: number): string {
  const rupees = Math.round(paise / 100);
  return `Rs ${rupees.toLocaleString("en-IN")}`;
}

/**
 * Formats date strictly as `14 Jan 2026`
 */
export function formatAdminDate(input: string | Date): string {
  const d = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) return "—";
  return format(d, "dd MMM yyyy");
}

/**
 * Formats date & time as `14 Jan 2026, 14:30`
 */
export function formatAdminDateTime(input: string | Date): string {
  const d = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) return "—";
  return format(d, "dd MMM yyyy, HH:mm");
}

/**
 * Formats an Indian mobile number as `+91 98450 22110`
 */
export function formatIndianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  const ten = digits.length >= 10 ? digits.slice(-10) : digits;
  if (ten.length === 10) {
    return `+91 ${ten.slice(0, 5)} ${ten.slice(5)}`;
  }
  return raw;
}
