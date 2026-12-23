import "server-only";
import QRCode from "qrcode";

/**
 * QR payload convention (assumption, documented in docs/BACKEND_INTERFACES.md):
 * the QR encodes `casanim:booking:<reservation code>`. Partner check-in tooling should resolve the
 * code server-side; the QR carries no personal data.
 */
export function bookingQrPayload(code: string): string {
  return `casanim:booking:${code}`;
}

/** Server-generated SVG (no client library, works without JavaScript). */
export async function bookingQrSvg(code: string): Promise<string> {
  return QRCode.toString(bookingQrPayload(code), {
    type: "svg",
    margin: 0,
    errorCorrectionLevel: "M",
    color: { dark: "#1b4721", light: "#ffffff" },
  });
}
