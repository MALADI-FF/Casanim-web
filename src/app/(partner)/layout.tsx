import type { ReactNode } from "react";
import "@/modules/partner/styles/partner.css";

export default function PartnerRootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body className="cp-body">{children}</body></html>;
}
