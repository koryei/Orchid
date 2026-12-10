/**
 * Data types for the COVID-19 Contact Tracing QRCode Signin Server API (1.1).
 *
 * Every interface mirrors a schema of
 * `specs/valid/apisguru-apis-c19qrserver.local-1.1-openapi.json`.
 */

/** Payload of a signin object. `name` and `phone` are required by the spec. */
export interface Signin {
  /** The record id. */
  id?: number;
  /** The person's name. */
  name: string;
  /** The person's phone number. */
  phone: string;
  /** The person's email. */
  email?: string;
  /** The original scan time in seconds since 1/1/1970 (GMT). */
  dt?: number;
}

/** Response when a signin record is created. */
export interface SigninResponse {
  result?: number;
}

/** A team member user record. */
export interface UserRecord {
  /** The id of the user's record. */
  id?: number;
  /** The user's name. */
  name?: string;
  /** The user's email address. */
  email?: string;
  /** True when the user has admin privileges. */
  admin?: boolean;
  /** Reserved for a future read-only mode. */
  read_only?: boolean;
}

/** Payload of a successful login. */
export interface LoginResponse {
  /** The API key used to authenticate the user. */
  token?: string;
  /** The login id for this user. */
  login_id?: number;
  /** This user's name. */
  name?: string;
  /** True when the user is an admin. */
  admin?: boolean;
  /** True when the user may only read. */
  read_only?: boolean;
}

/** The object returned when a user record is created. */
export interface CreateUserResponse {
  /** The user's email address. */
  email?: string;
  /** The user's password reset code. */
  guid?: string;
}

/** The object returned when a password reset is requested. */
export interface RequestPasswordResetResponse {
  /** The user's email address. */
  email?: string;
  /** The password reset code. */
  guid?: string;
}

/** Invalid token error body. */
export interface InvalidToken {
  message?: string;
}

/** Key failure error body. */
export interface KeyFailure {
  message?: string;
}

/** Login request body. */
export interface LoginPayload {
  email?: string;
  password?: string;
  source?: "iOS" | "android" | "web";
}

/** Change password request body. */
export interface ChangePasswordPayload {
  /** The old (current) password. */
  old_password?: string;
  /** The new password. */
  password?: string;
}

/** Create user request body. */
export interface CreateUserPayload {
  /** The name of the user record you want to create. */
  name?: string;
  /** The email address of the user record you want to create. */
  email?: string;
  /** If the user has admin privileges. */
  admin?: boolean;
  /** Reserved for a future read-only mode. */
  read_only?: boolean;
}

/** Password reset request body. */
export interface PasswordResetPayload {
  /** The password reset code. */
  guid?: string;
  /** The new password. */
  password?: string;
}

/** Request password reset body. */
export interface RequestPasswordResetPayload {
  /** The user whose password you want to reset. */
  email?: string;
}

/** Query parameters of `GET /signins`. */
export interface SigninsQuery {
  /** Return signins with IDs less than this value. */
  less_than?: number;
  /** Return this many objects (1-100, default 100). */
  return_count?: number;
}
