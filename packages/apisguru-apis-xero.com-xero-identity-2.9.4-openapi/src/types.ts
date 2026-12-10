/**
 * Domain types for the Xero OAuth 2 Identity Service API (2.9.4).
 */

/** A tenant connection authorised by the user for this application. */
export interface Connection {
  /** Identifier shared across connections authorised at the same time. */
  authEventId?: string;
  /** The date when the user connected this tenant to your app. */
  createdDateUtc?: string;
  /** Xero identifier. */
  id?: string;
  /** Xero identifier of organisation. */
  tenantId?: string;
  /** Xero tenant name. */
  tenantName?: string;
  /** Xero tenant type (i.e. ORGANISATION, PRACTICE). */
  tenantType?: string;
  /** The date when the user most recently connected this tenant to your app. */
  updatedDateUtc?: string;
}

/** An OAuth 2 access token response. */
export interface AccessToken {
  access_token?: string;
  expires_in?: number;
  id_token?: string;
  refresh_token?: string;
  token_type?: string;
}

/** A refresh token request payload. */
export interface RefreshToken {
  client_id?: string;
  client_secret?: string;
  grant_type?: string;
  refresh_token?: string;
}
