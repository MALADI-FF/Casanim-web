import type { ReactNode } from "react";
import "@/modules/admin/styles/admin.css";

export default function AdminRootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body className="ca-body">{children}</body></html>;
}
