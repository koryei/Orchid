/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly string[] | null | undefined;

/** Metadata bags are free-form JSON objects keyed by tag-like names. */
export type Metadata = Record<string, unknown>;

/** Resource reference embedded in created/error payloads. */
export interface ResourceRef {
  readonly id: string;
  readonly entity: string;
  readonly href: string;
}

/** Error envelope returned by the API (400/403/404/410 and `default`). */
export interface DefaultError {
  readonly code: number;
  readonly message: string;
}

/** Access + refresh token pair returned by `/auth/*`. */
export interface AuthTokens {
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly accessTokenExpires: string;
  readonly refreshTokenExpires: string;
}

/** Login payload for `POST /auth/login`. */
export interface AuthLogin {
  readonly login: string;
  readonly password: string;
  readonly appId: string;
  readonly ttl?: number;
}

/** Refresh payload for `POST /auth/refresh`. */
export interface AuthRefresh {
  readonly refreshToken: string;
  readonly appId: string;
}

/** Password reset payload for `POST /auth/reset-password`. */
export interface AuthResetPassword {
  readonly appId: string;
  readonly email?: string;
  readonly login?: string;
}

/** Password change payload for `POST /account/change-password`. */
export interface AuthChangePassword {
  readonly oldPassword: string;
  readonly newPassword: string;
}

/** A Place summary. */
export interface PlaceItem {
  readonly id: string;
  readonly name: string;
}

/** A Place resource. */
export interface Place {
  readonly account?: string;
  readonly country?: string;
  readonly metadata?: Metadata;
  readonly name?: string;
  readonly timeZone?: string;
  readonly zipCode?: string;
}

/** Creation payload for a Place. */
export interface PlaceNew {
  readonly name: string;
  readonly zipCode: string;
  readonly country: string;
  readonly timeZone: string;
  readonly metadata?: Metadata;
}

/** Patch payload for a Place. */
export interface PlacePatch {
  readonly country?: string;
  readonly name?: string;
  readonly timeZone?: string;
  readonly zipCode?: string;
}

/** A User summary. */
export interface UserItem {
  readonly id: string;
  readonly email: string;
  readonly name: string;
  readonly locale: string;
  readonly canLogin?: boolean;
  readonly metadata?: Metadata;
  readonly phoneNumber?: string;
}

/** A User resource. */
export interface User {
  readonly account?: string;
  readonly canLogin?: boolean;
  readonly email?: string;
  readonly locale?: string;
  readonly metadata?: Metadata;
  readonly name?: string;
  readonly phoneNumber?: string;
}

/** The authenticated user. */
export interface UserMe {
  readonly id: string;
  readonly email: string;
  readonly name: string;
  readonly locale: string;
  readonly login?: string;
  readonly metadata?: Metadata;
  readonly phoneNumber?: string;
}

/** Creation payload for a User. */
export interface UserNew {
  readonly email: string;
  readonly name: string;
  readonly locale: string;
  readonly metadata?: Metadata;
  readonly phoneNumber?: string;
}

/** Patch payload for a User. */
export interface UserPatch {
  readonly email?: string;
  readonly locale?: string;
  readonly name?: string;
  readonly phoneNumber?: string;
}

/** Patch payload for the authenticated user. */
export interface UserMePatch {
  readonly locale?: string;
}

/** A token usable against the API. */
export interface UserTokenItem {
  readonly id: string;
  readonly appName: string;
  readonly user: UserItem;
  readonly lastUse?: string;
  readonly places?: readonly PlaceItem[];
  readonly refreshTokenExpires?: string;
  readonly self?: boolean;
}

/** Metadata patch operations. */
export interface MetadataPatch {
  readonly add?: Metadata;
  readonly remove?: readonly string[];
}

/** Tags patch operations. */
export interface TagsPatch {
  readonly add?: readonly string[];
  readonly remove?: readonly string[];
}

/** Parameters accepted by the request engine. */
export interface RequestParams {
  readonly path?: Record<string, string>;
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

/** Constructor options for the client. */
export interface ClientOptions {
  baseUrl?: string;
  accessToken?: string;
  tokenInQuery?: boolean;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}
