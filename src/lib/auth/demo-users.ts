/**
 * DEVELOPMENT-ONLY demo identities. Used exclusively when CASANIM_DATA_MODE=demo outside production
 * (see lib/config/data-mode.ts). They let you exercise the customer module — and the role-based
 * redirects — without a connected Supabase schema.
 */
import type { AppRole } from "./types";

export const DEMO_COOKIE = "casanim_demo_user";
/** The only phone verification code accepted in demo mode. */
export const DEMO_OTP = "123456";

export interface DemoUser {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  phoneVerified: boolean;
  role: AppRole;
  description: string;
}

export const DEMO_USERS: DemoUser[] = [
  {
    id: "demo-customer",
    email: "yassine.demo@casanim.test",
    fullName: "Yassine Demo",
    phone: "+212600000001",
    phoneVerified: true,
    role: "customer",
    description: "Verified customer with bookings in every status, one active strike",
  },
  {
    id: "demo-unverified",
    email: "sara.demo@casanim.test",
    fullName: "Sara Demo",
    phone: null,
    phoneVerified: false,
    role: "customer",
    description: "New customer, phone not verified, empty account",
  },
  {
    id: "demo-restricted",
    email: "karim.demo@casanim.test",
    fullName: "Karim Demo",
    phone: "+212600000003",
    phoneVerified: true,
    role: "customer",
    description: "Customer with an unpaid penalty (new bookings restricted)",
  },
  {
    id: "demo-partner",
    email: "partner.demo@casanim.test",
    fullName: "Partner Demo",
    phone: "+212600000004",
    phoneVerified: true,
    role: "partner",
    description: "Approved partner (redirects to /partner)",
  },
  {
    id: "demo-admin",
    email: "admin.demo@casanim.test",
    fullName: "Admin Demo",
    phone: "+212600000005",
    phoneVerified: true,
    role: "admin",
    description: "Super admin (redirects to /admin)",
  },
];

type Overrides = Record<string, Partial<Pick<DemoUser, "fullName" | "phone" | "phoneVerified" | "email">>>;

const g = globalThis as unknown as { __casanimDemoUserOverrides?: Overrides };

/** Mutable in-memory changes made through the profile page in demo mode. */
export function demoOverrides(): Overrides {
  g.__casanimDemoUserOverrides ??= {};
  return g.__casanimDemoUserOverrides;
}

export function findDemoUser(id: string | undefined | null): DemoUser | null {
  const base = DEMO_USERS.find((u) => u.id === id);
  if (!base) return null;
  return { ...base, ...demoOverrides()[base.id] };
}
