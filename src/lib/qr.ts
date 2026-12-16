import crypto from "crypto";

export function generateQrToken(): string {
  return crypto.randomBytes(12).toString("base64url");
}

export function extractTokenFromScannedValue(rawValue: string): string {
  const trimmed = rawValue.trim();
  if (!trimmed) return "";

  try {
    const url = new URL(trimmed);
    const match = /\/giris\/([^/?#]+)/i.exec(url.pathname);
    if (match?.[1]) {
      return decodeURIComponent(match[1]).trim();
    }
    const segments = url.pathname.split("/").filter(Boolean);
    if (segments.length > 0) {
      return decodeURIComponent(segments[segments.length - 1]).trim();
    }
  } catch {
    // Not a full URL; check path pattern or treat as bare token
    const match = /\/giris\/([^/?#]+)/i.exec(trimmed);
    if (match?.[1]) {
      return decodeURIComponent(match[1]).trim();
    }
  }

  return trimmed;
}
