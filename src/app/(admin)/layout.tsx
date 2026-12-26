import type { ReactNode } from "react";
import type { Metadata } from "next";
import "@/modules/admin/styles/admin.css";
import "@/modules/admin/styles/admin-ui.css";

export const metadata: Metadata = {
  title: { default: "CASANIM Admin", template: "%s · CASANIM Admin" },
  robots: { index: false, follow: false },
  icons: { icon: "/favicon.svg" },
};

export default function AdminRootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body className="ca-body">{children}</body></html>;
}
