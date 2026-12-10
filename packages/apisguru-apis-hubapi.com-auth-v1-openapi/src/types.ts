/**
 * TypeScript types for the HubSpot OAuth v1 API.
 *
 * Derived from the OpenAPI 3.0.1 document at
 * https://api.hubapi.com (specs/valid/apisguru-apis-hubapi.com-auth-v1-openapi.json).
 */

/** Generic JSON object used where the specification keeps a free-form object. */
export type JsonObject = Record<string, unknown>;

/** Access-token introspection payload returned by `GET /oauth/v1/access-tokens/{token}`. */
export interface AccessTokenInfoResponse {
  /** Identifier of the app the token was issued for. */
  app_id: number;
  /** Remaining lifetime of the token in seconds. */
  expires_in: number;
  /** Domain of the hub the token belongs to. */
  hub_domain?: string;
  /** Identifier of the hub the token belongs to. */
  hub_id: number;
  /** OAuth scopes granted to the token. */
  scopes: string[];
  /** The access token itself. */
  token: string;
  /** Token type, typically `access`. */
  token_type: string;
  /** Email of the installing user. */
  user?: string;
  /** Identifier of the installing user. */
  user_id: number;
}

/** Refresh-token introspection payload returned by `GET /oauth/v1/refresh-tokens/{token}`. */
export interface RefreshTokenInfoResponse {
  /** Client identifier of the OAuth app. */
  client_id: string;
  /** Domain of the hub the token belongs to. */
  hub_domain?: string;
  /** Identifier of the hub the token belongs to. */
  hub_id: number;
  /** OAuth scopes granted to the token. */
  scopes: string[];
  /** The refresh token itself. */
  token: string;
  /** Token type, typically `refresh`. */
  token_type: string;
  /** Email of the installing user. */
  user?: string;
  /** Identifier of the installing user. */
  user_id: number;
}

/** Token payload returned by `POST /oauth/v1/token`. */
export interface TokenResponseIF {
  /** The newly minted access token. */
  access_token: string;
  /** Lifetime of the access token in seconds. */
  expires_in: number;
  /** Optional OpenID Connect identity token. */
  id_token?: string;
  /** The refresh token issued alongside the access token. */
  refresh_token: string;
  /** Token type, typically `bearer`. */
  token_type: string;
}

/** OAuth grant types accepted by `POST /oauth/v1/token`. */
export type GrantType = "authorization_code" | "refresh_token";

/** Form body for `POST /oauth/v1/token`. */
export interface TokenRequest {
  /** Client identifier of the OAuth app. */
  client_id?: string;
  /** Client secret of the OAuth app. */
  client_secret?: string;
  /** Authorization code, required for the `authorization_code` grant. */
  code?: string;
  /** Grant type being exercised. */
  grant_type?: GrantType;
  /** Redirect URI registered on the OAuth app. */
  redirect_uri?: string;
  /** Refresh token, required for the `refresh_token` grant. */
  refresh_token?: string;
}

/** Error detail entry returned inside an {@link ApiErrorBody}. */
export interface ErrorDetail {
  /** Status code associated with the error detail. */
  code?: string;
  /** Context about the error condition. */
  context?: Record<string, string[]>;
  /** Name of the field or parameter in which the error was found. */
  in?: string;
  /** Human readable message describing the error. */
  message: string;
  /** More specific error sub-category. */
  subCategory?: string;
}

/** Error envelope returned by the HubSpot API for failing requests. */
export interface ApiErrorBody {
  /** The error category. */
  category: string;
  /** Context about the error condition. */
  context?: Record<string, string[]>;
  /** Correlation identifier to quote when reporting the error. */
  correlationId: string;
  /** Further information about the error. */
  errors?: ErrorDetail[];
  /** Documentation links keyed by link name. */
  links?: Record<string, string>;
  /** Human readable message describing the error. */
  message: string;
  /** More specific error sub-category. */
  subCategory?: string;
}
