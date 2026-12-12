/**
 * Public types of the Firebase App Check (`v1beta`) SDK and MCP server.
 *
 * Every interface here mirrors a schema of the OpenAPI document; keeping them
 * in one file lets the transport, the MCP surface and the package entry point
 * share a single vocabulary without duplicating declarations.
 */

/** One OpenAPI operation exposed by the SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. Arrays are repeated (form/explode). */
export type QueryValue = string | number | boolean | readonly string[] | null | undefined;

/** A decoded JSON object payload. */
export type JsonObject = Record<string, unknown>;

/** Supplies a bearer token, potentially after an asynchronous refresh. */
export type TokenProvider = () => Promise<string>;

/** Constructor options for the App Check client. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /**
   * Asynchronous bearer-token source. Concurrent calls share a single
   * in-flight refresh so a token race can never issue duplicate refreshes.
   */
  tokenProvider?: TokenProvider;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  /** Extra query parameters (e.g. `alt`, `fields`, `prettyPrint`, `quotaUser`). */
  readonly query?: Readonly<Record<string, QueryValue>>;
}

/** Pagination parameters shared by every list operation. */
export interface PageParams {
  readonly pageSize?: number;
  readonly pageToken?: string;
}

/** Enforcement mode shared by services and resource policies. */
export type EnforcementMode = "OFF" | "UNENFORCED" | "ENFORCED";

/** Encapsulates an App Check token. */
export interface AppCheckToken {
  readonly token?: string;
  readonly attestationToken?: string;
  readonly ttl?: string;
}

/** Deprecated App Check token envelope. */
export interface AttestationTokenResponse {
  readonly attestationToken?: string;
  readonly ttl?: string;
}

/** An app's App Attest configuration object. */
export interface AppAttestConfig {
  readonly name?: string;
  readonly tokenTtl?: string;
}

/** An app's DeviceCheck configuration object. */
export interface DeviceCheckConfig {
  readonly keyId?: string;
  readonly name?: string;
  readonly privateKey?: string;
  readonly privateKeySet?: boolean;
  readonly tokenTtl?: string;
}

/** An app's Play Integrity configuration object. */
export interface PlayIntegrityConfig {
  readonly name?: string;
  readonly tokenTtl?: string;
}

/** An app's reCAPTCHA configuration object (deprecated). */
export interface RecaptchaConfig {
  readonly name?: string;
  readonly siteSecret?: string;
  readonly siteSecretSet?: boolean;
  readonly tokenTtl?: string;
}

/** An app's reCAPTCHA Enterprise configuration object. */
export interface RecaptchaEnterpriseConfig {
  readonly name?: string;
  readonly siteKey?: string;
  readonly tokenTtl?: string;
}

/** An app's reCAPTCHA v3 configuration object. */
export interface RecaptchaV3Config {
  readonly name?: string;
  readonly siteSecret?: string;
  readonly siteSecretSet?: boolean;
  readonly tokenTtl?: string;
}

/** An app's SafetyNet configuration object (deprecated). */
export interface SafetyNetConfig {
  readonly name?: string;
  readonly tokenTtl?: string;
}

/** A debug token used during development or integration testing. */
export interface DebugToken {
  readonly displayName?: string;
  readonly name?: string;
  readonly token?: string;
}

/** App Check enforcement policy for one resource of a Firebase service. */
export interface ResourcePolicy {
  readonly enforcementMode?: EnforcementMode;
  readonly etag?: string;
  readonly name?: string;
  readonly targetResource?: string;
  readonly updateTime?: string;
}

/** Enforcement configuration for a Firebase service supported by App Check. */
export interface ServiceConfig {
  readonly enforcementMode?: EnforcementMode;
  readonly etag?: string;
  readonly name?: string;
  readonly updateTime?: string;
}

/** A JWK as specified by RFC 7517 / RFC 7518. */
export interface PublicJwk {
  readonly alg?: string;
  readonly e?: string;
  readonly kid?: string;
  readonly kty?: string;
  readonly n?: string;
  readonly use?: string;
}

/** The currently active set of public keys used to verify App Check tokens. */
export interface PublicJwkSet {
  readonly keys?: readonly PublicJwk[];
}

/** Request body for `exchangeAppAttestAssertion`. */
export interface ExchangeAppAttestAssertionRequest {
  readonly artifact?: string;
  readonly assertion?: string;
  readonly challenge?: string;
  readonly limitedUse?: boolean;
}

/** Request body for `exchangeAppAttestAttestation`. */
export interface ExchangeAppAttestAttestationRequest {
  readonly attestationStatement?: string;
  readonly challenge?: string;
  readonly keyId?: string;
  readonly limitedUse?: boolean;
}

/** Response body for `exchangeAppAttestAttestation`. */
export interface ExchangeAppAttestAttestationResponse {
  readonly appCheckToken?: AppCheckToken;
  readonly artifact?: string;
  readonly attestationToken?: AttestationTokenResponse;
}

/** Request body for `exchangeCustomToken`. */
export interface ExchangeCustomTokenRequest {
  readonly customToken?: string;
  readonly limitedUse?: boolean;
}

/** Request body for `exchangeDebugToken`. */
export interface ExchangeDebugTokenRequest {
  readonly debugToken?: string;
  readonly limitedUse?: boolean;
}

/** Request body for `exchangeDeviceCheckToken`. */
export interface ExchangeDeviceCheckTokenRequest {
  readonly deviceToken?: string;
  readonly limitedUse?: boolean;
}

/** Request body for `exchangePlayIntegrityToken`. */
export interface ExchangePlayIntegrityTokenRequest {
  readonly limitedUse?: boolean;
  readonly playIntegrityToken?: string;
}

/** Request body for `exchangeRecaptchaEnterpriseToken`. */
export interface ExchangeRecaptchaEnterpriseTokenRequest {
  readonly limitedUse?: boolean;
  readonly recaptchaEnterpriseToken?: string;
}

/** Request body for `exchangeRecaptchaToken`. */
export interface ExchangeRecaptchaTokenRequest {
  readonly recaptchaToken?: string;
}

/** Request body for `exchangeRecaptchaV3Token`. */
export interface ExchangeRecaptchaV3TokenRequest {
  readonly limitedUse?: boolean;
  readonly recaptchaV3Token?: string;
}

/** Request body for `exchangeSafetyNetToken`. */
export interface ExchangeSafetyNetTokenRequest {
  readonly safetyNetToken?: string;
}

/** Response body for `generateAppAttestChallenge`. */
export interface GenerateAppAttestChallengeResponse {
  readonly challenge?: string;
  readonly ttl?: string;
}

/** Response body for `generatePlayIntegrityChallenge`. */
export interface GeneratePlayIntegrityChallengeResponse {
  readonly challenge?: string;
  readonly ttl?: string;
}

/** Generic batch-get envelope keyed by `configs`. */
export interface ConfigBatch<T> {
  readonly configs?: readonly T[];
}

/** Response body for `debugTokens.list`. */
export interface ListDebugTokensResponse {
  readonly debugTokens?: readonly DebugToken[];
  readonly nextPageToken?: string;
}

/** Response body for `resourcePolicies.list`. */
export interface ListResourcePoliciesResponse {
  readonly nextPageToken?: string;
  readonly resourcePolicies?: readonly ResourcePolicy[];
}

/** Response body for `services.list`. */
export interface ListServicesResponse {
  readonly nextPageToken?: string;
  readonly services?: readonly ServiceConfig[];
}

/** One resource-policy update inside a batch request. */
export interface UpdateResourcePolicyRequest {
  readonly resourcePolicy?: ResourcePolicy;
  readonly updateMask?: string;
}

/** One service update inside a batch request. */
export interface UpdateServiceRequest {
  readonly service?: ServiceConfig;
  readonly updateMask?: string;
}

/** Request body for `resourcePolicies.batchUpdate`. */
export interface BatchUpdateResourcePoliciesRequest {
  readonly requests?: readonly UpdateResourcePolicyRequest[];
  readonly updateMask?: string;
}

/** Response body for `resourcePolicies.batchUpdate`. */
export interface BatchUpdateResourcePoliciesResponse {
  readonly resourcePolicies?: readonly ResourcePolicy[];
}

/** Request body for `services.batchUpdate`. */
export interface BatchUpdateServicesRequest {
  readonly requests?: readonly UpdateServiceRequest[];
  readonly updateMask?: string;
}

/** Response body for `services.batchUpdate`. */
export interface BatchUpdateServicesResponse {
  readonly services?: readonly ServiceConfig[];
}

/** Request body for `verifyAppCheckToken`. */
export interface VerifyAppCheckTokenRequest {
  readonly appCheckToken?: string;
}

/** Response body for `verifyAppCheckToken`. */
export interface VerifyAppCheckTokenResponse {
  readonly alreadyConsumed?: boolean;
}

/** Options bag forwarded to the HTTP layer by the client `call` method. */
export interface CallOptions extends RequestOptions {
  readonly pathParams?: Readonly<Record<string, string>>;
  readonly body?: unknown;
}
