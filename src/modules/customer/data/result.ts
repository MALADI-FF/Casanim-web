export type ErrorCode =
  | "NOT_CONNECTED"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "PHONE_NOT_VERIFIED"
  | "BOOKING_RESTRICTED"
  | "VALIDATION"
  | "SLOT_UNAVAILABLE"
  | "NOT_FOUND"
  | "CONFLICT"
  | "TERMS_NOT_ACCEPTED"
  | "INVALID_OTP"
  | "NOT_ELIGIBLE"
  | "RATE_LIMITED"
  | "INVALID_CREDENTIALS"
  | "CONFIGURATION"
  | "UNKNOWN";

export interface AppError {
  code: ErrorCode;
  /** Developer-facing detail. Never shown verbatim to customers. */
  detail?: string;
}

export type Result<T> = { ok: true; data: T } | { ok: false; error: AppError };

export const ok = <T>(data: T): Result<T> => ({ ok: true, data });
export const err = (code: ErrorCode, detail?: string): Result<never> => ({
  ok: false,
  error: { code, detail },
});

/** Result of a server action consumed by `useActionState` forms. */
export type ActionState =
  | { status: "idle" }
  | { status: "success"; messageKey?: string; data?: Record<string, string | number | boolean | null> }
  | { status: "error"; code: ErrorCode; fieldErrors?: Record<string, string> };

export const IDLE: ActionState = { status: "idle" };
