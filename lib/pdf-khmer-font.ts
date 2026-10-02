import { BATTAMBANG_REGULAR_BASE64, BATTAMBANG_BOLD_BASE64 } from "@/lib/khmer-font-base64"

let registered = false

/**
 * Registers Khmer TrueType fonts (Battambang Regular & Bold)
 * into @react-pdf/renderer's Font registry.
 * Uses embedded font data-URIs to guarantee 100% offline, cross-origin,
 * and reliable PDF rendering for Khmer characters and English text.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function registerKhmerPdfFont(Font: any): string {
  if (!registered) {
    try {
      Font.register({
        family: "Battambang",
        fonts: [
          {
            src: BATTAMBANG_REGULAR_BASE64,
            fontWeight: "normal",
          },
          {
            src: BATTAMBANG_BOLD_BASE64,
            fontWeight: "bold",
          },
        ],
      })
      registered = true
    } catch (err) {
      console.warn("Could not register Khmer PDF font:", err)
    }
  }

  return "Battambang"
}

export const KHMER_PDF_FONT = "Battambang"
