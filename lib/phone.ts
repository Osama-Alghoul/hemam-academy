/**
 * Converts a phone number as staff typed it into the international digits-only
 * form wa.me expects (no "+", no leading zeros).
 *
 * Numbers are usually entered locally (e.g. "0522993451"). Local mobiles get a
 * country code from their carrier prefix: 059/056 are Palestinian (Jawwal /
 * Ooredoo, +970), every other 05x is an Israeli carrier (+972). Numbers that
 * already carry a code ("+970...", "00972...", "970...") are kept as-is.
 */
export function toInternationalPhone(raw: string): string | null {
  // Arabic-Indic / Persian digits → ASCII, then drop everything but digits and a leading "+".
  const ascii = raw
    .trim()
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
  const hasPlus = ascii.startsWith("+");
  let digits = ascii.replace(/\D/g, "");
  if (!digits) {
    return null;
  }

  if (hasPlus) {
    return digits;
  }
  if (digits.startsWith("00")) {
    return digits.slice(2);
  }
  if (/^(970|972)\d{8,9}$/.test(digits)) {
    return digits;
  }

  // Local form: drop the trunk "0" (also accept "5xxxxxxxx" typed without it).
  if (digits.startsWith("0")) {
    digits = digits.slice(1);
  }
  if (/^5\d{8}$/.test(digits)) {
    return (/^5[69]/.test(digits) ? "970" : "972") + digits;
  }

  // Landline or anything else local: assume Palestine.
  return "970" + digits;
}

/** A wa.me chat link with a prefilled message, or null if the number is unusable. */
export function whatsappLink(phone: string, text?: string): string | null {
  const number = toInternationalPhone(phone);
  if (!number) {
    return null;
  }
  return `https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
