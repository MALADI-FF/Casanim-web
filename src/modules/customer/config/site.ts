/** Public brand + contact configuration. Contact details come from env and are hidden when unset. */
export const SITE = {
  name: "CASANIM",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  contact: {
    email: process.env.NEXT_PUBLIC_CONTACT_EMAIL || null,
    phone: process.env.NEXT_PUBLIC_CONTACT_PHONE || null,
    whatsapp: process.env.NEXT_PUBLIC_CONTACT_WHATSAPP || null,
  },
  social: {
    instagram: process.env.NEXT_PUBLIC_SOCIAL_INSTAGRAM || null,
    tiktok: process.env.NEXT_PUBLIC_SOCIAL_TIKTOK || null,
  },
} as const;
