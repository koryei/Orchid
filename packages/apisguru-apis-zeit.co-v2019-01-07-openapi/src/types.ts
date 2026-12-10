/**
 * Typed request/response models for the ZEIT API (v2019-01-07), derived from
 * `specs/valid/apisguru-apis-zeit.co-v2019-01-07-openapi.json`.
 */

/** A webhook subscription with a URL where ZEIT will POST events. */
export interface Webhook {
  /** An id that corresponds to the configuration that generated the token used to create the webhook. */
  configurationId: string;
  /** Timestamp that tells when the webhook was created. */
  createdAt: number;
  /** The event identifiers the webhook can receive. */
  events: string[];
  /** Id of the webhook. */
  id: string;
  /** A name for the webhook that serves as a canonical description. */
  name: string;
  /** Id of the owner, which can be a user or a team. */
  ownerId: string;
  /** The URL where the POST request will be sent. */
  url: string;
}

/** Body of `POST /v1/integrations/webhooks`. */
export interface WebhookCreateRequest {
  /** A name to assign to the webhook. */
  name: string;
  /** The URL ZEIT will post to when events happen. */
  url: string;
}

/** DNS service currently backing a domain. */
export type DomainServiceType = "zeit.world" | "external" | "na";

/** A domain registered for the authenticating user. */
export interface DomainSummary {
  /** Timestamp telling when the domain was purchased, if purchased with ZEIT. */
  boughtAt: number | null;
  /** Whether the Cloudflare CDN is enabled for the domain. */
  cdnEnabled: boolean;
  /** Timestamp showing when the domain was created. */
  createdAt: number | null;
  /** Expiration date for the domain, if it lives in ZEIT. */
  expiresAt: number | null;
  /** The unique identifier of the domain. */
  id: string;
  /** The nameservers ZEIT requires the user to set to verify the domain. */
  intendedNameservers: string[];
  /** The domain name including the TLD. */
  name: string;
  /** The currently detected nameservers for the domain. */
  nameservers: string[];
  /** Timestamp of the last nameserver-based verification. */
  nsVerifiedAt: number | null;
  /** Timestamp indicating when the domain was ordered, if purchased with ZEIT. */
  orderedAt: number | null;
  /** The DNS service the domain currently uses. */
  serviceType: DomainServiceType;
  /** Timestamp for when a transfer to ZEIT was started. */
  transferredAt?: number | null;
  /** Timestamp of the last TXT-record-based verification. */
  txtVerifiedAt: number | null;
  /** The verification record to publish as a TXT record. */
  verificationRecord: string;
  /** Whether domain ownership was already verified. */
  verified: boolean;
}

/** Response of `GET /v4/domains`. */
export interface DomainsListResponse {
  domains: DomainSummary[];
}

/** An alias pointing at the domain. */
export interface DomainAlias {
  alias: string;
  created: number;
  id: string;
}

/** A certificate issued for the domain. */
export interface DomainCert {
  cns: string[];
  created: number;
  id: string;
}

/** Information about who added the domain. */
export interface DomainCreator {
  customerId?: string;
  email: string;
  id: string;
  isDomainReseller?: boolean;
  username: string;
}

/** Detailed domain information returned by `GET /v4/domains/{name}`. */
export interface Domain extends Omit<DomainSummary, "orderedAt"> {
  /** Aliases where the domain is used. */
  aliases: DomainAlias[];
  /** Certificates issued for the domain. */
  certs: DomainCert[];
  /** Information about who added the domain. */
  creator: DomainCreator;
  /** Whether the domain is used as a custom suffix for the user or team. */
  suffix: boolean;
}

/** Response of `GET /v4/domains/{name}`. */
export interface DomainResponse {
  domain: Domain;
}

/** Error payload returned by the domains endpoints. */
export interface DomainErrorResponse {
  error: {
    code: "not_found";
    message: string;
    name: string;
  };
}

/** Query parameters accepted by every ZEIT endpoint. */
export interface TeamQuery {
  /** A team id in case you want to act on behalf of a team. */
  teamId?: string;
}
