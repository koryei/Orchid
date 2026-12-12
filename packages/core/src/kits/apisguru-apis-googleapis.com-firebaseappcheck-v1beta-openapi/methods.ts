/**
 * Generated method surface of the Firebase App Check SDK.
 *
 * Every operation is one short row of {@link ROUTES}: a verb, a path template
 * and how its arguments are laid out. {@link installMethods} turns each row
 * into a typed prototype method, so no method repeats its own verb or path.
 */
import type {
  AppAttestConfig,
  AppCheckToken,
  BatchUpdateResourcePoliciesRequest,
  BatchUpdateResourcePoliciesResponse,
  BatchUpdateServicesRequest,
  BatchUpdateServicesResponse,
  ConfigBatch,
  DebugToken,
  DeviceCheckConfig,
  ExchangeAppAttestAssertionRequest,
  ExchangeAppAttestAttestationRequest,
  ExchangeAppAttestAttestationResponse,
  ExchangeCustomTokenRequest,
  ExchangeDebugTokenRequest,
  ExchangeDeviceCheckTokenRequest,
  ExchangePlayIntegrityTokenRequest,
  ExchangeRecaptchaEnterpriseTokenRequest,
  ExchangeRecaptchaTokenRequest,
  ExchangeRecaptchaV3TokenRequest,
  ExchangeSafetyNetTokenRequest,
  GenerateAppAttestChallengeResponse,
  GeneratePlayIntegrityChallengeResponse,
  JsonObject,
  ListDebugTokensResponse,
  ListResourcePoliciesResponse,
  ListServicesResponse,
  PageParams,
  PlayIntegrityConfig,
  QueryValue,
  RecaptchaConfig,
  RecaptchaEnterpriseConfig,
  RecaptchaV3Config,
  RequestOptions,
  ResourcePolicy,
  SafetyNetConfig,
  ServiceConfig,
  VerifyAppCheckTokenRequest,
  VerifyAppCheckTokenResponse,
} from "./types";
import { mergeRequestQuery, type Transport } from "./transport";

/** How the positional arguments of one generated method are laid out. */
export interface Route {
  /** Method name installed on the client. */
  readonly name: string;
  /** HTTP verb. */
  readonly method: string;
  /** Path template, `/v1beta/` included. */
  readonly template: string;
  /** `required` takes a body argument, `empty` sends `{}`. */
  readonly body?: "required" | "empty";
  /** Query keys read from an optional params object. */
  readonly params?: readonly string[];
  /** Query key read from one positional value (a repeated array). */
  readonly single?: string;
}

const V = "/v1beta/";

/** One row per OpenAPI operation of the Firebase App Check document. */
export const ROUTES: readonly Route[] = [
  { name: "exchangeAppAttestAssertion", method: "POST", template: `${V}{app}:exchangeAppAttestAssertion`, body: "required" },
  { name: "exchangeAppAttestAttestation", method: "POST", template: `${V}{app}:exchangeAppAttestAttestation`, body: "required" },
  { name: "exchangeCustomToken", method: "POST", template: `${V}{app}:exchangeCustomToken`, body: "required" },
  { name: "exchangeDebugToken", method: "POST", template: `${V}{app}:exchangeDebugToken`, body: "required" },
  { name: "exchangeDeviceCheckToken", method: "POST", template: `${V}{app}:exchangeDeviceCheckToken`, body: "required" },
  { name: "exchangePlayIntegrityToken", method: "POST", template: `${V}{app}:exchangePlayIntegrityToken`, body: "required" },
  { name: "exchangeRecaptchaEnterpriseToken", method: "POST", template: `${V}{app}:exchangeRecaptchaEnterpriseToken`, body: "required" },
  { name: "exchangeRecaptchaToken", method: "POST", template: `${V}{app}:exchangeRecaptchaToken`, body: "required" },
  { name: "exchangeRecaptchaV3Token", method: "POST", template: `${V}{app}:exchangeRecaptchaV3Token`, body: "required" },
  { name: "exchangeSafetyNetToken", method: "POST", template: `${V}{app}:exchangeSafetyNetToken`, body: "required" },
  { name: "generateAppAttestChallenge", method: "POST", template: `${V}{app}:generateAppAttestChallenge`, body: "empty" },
  { name: "generatePlayIntegrityChallenge", method: "POST", template: `${V}{app}:generatePlayIntegrityChallenge`, body: "empty" },
  { name: "deleteResourcePolicy", method: "DELETE", template: `${V}{name}`, params: ["etag"] },
  { name: "getResourcePolicy", method: "GET", template: `${V}{name}` },
  { name: "patchResourcePolicy", method: "PATCH", template: `${V}{name}`, body: "required", params: ["updateMask"] },
  { name: "batchGetAppAttestConfigs", method: "GET", template: `${V}{parent}/apps/-/appAttestConfig:batchGet`, single: "names" },
  { name: "batchGetDeviceCheckConfigs", method: "GET", template: `${V}{parent}/apps/-/deviceCheckConfig:batchGet`, single: "names" },
  { name: "batchGetPlayIntegrityConfigs", method: "GET", template: `${V}{parent}/apps/-/playIntegrityConfig:batchGet`, single: "names" },
  { name: "batchGetRecaptchaConfigs", method: "GET", template: `${V}{parent}/apps/-/recaptchaConfig:batchGet`, single: "names" },
  { name: "batchGetRecaptchaEnterpriseConfigs", method: "GET", template: `${V}{parent}/apps/-/recaptchaEnterpriseConfig:batchGet`, single: "names" },
  { name: "batchGetRecaptchaV3Configs", method: "GET", template: `${V}{parent}/apps/-/recaptchaV3Config:batchGet`, single: "names" },
  { name: "batchGetSafetyNetConfigs", method: "GET", template: `${V}{parent}/apps/-/safetyNetConfig:batchGet`, single: "names" },
  { name: "listDebugTokens", method: "GET", template: `${V}{parent}/debugTokens`, params: ["pageSize", "pageToken"] },
  { name: "createDebugToken", method: "POST", template: `${V}{parent}/debugTokens`, body: "required" },
  { name: "listResourcePolicies", method: "GET", template: `${V}{parent}/resourcePolicies`, params: ["filter", "pageSize", "pageToken"] },
  { name: "createResourcePolicy", method: "POST", template: `${V}{parent}/resourcePolicies`, body: "required" },
  { name: "batchUpdateResourcePolicies", method: "POST", template: `${V}{parent}/resourcePolicies:batchUpdate`, body: "required" },
  { name: "listServices", method: "GET", template: `${V}{parent}/services`, params: ["pageSize", "pageToken"] },
  { name: "batchUpdateServices", method: "POST", template: `${V}{parent}/services:batchUpdate`, body: "required" },
  { name: "verifyAppCheckToken", method: "POST", template: `${V}{project}:verifyAppCheckToken`, body: "required" },
];

/** Typed methods installed on every App Check client. */
export interface OrchidClientMethods {
  exchangeAppAttestAssertion(app: string, body: ExchangeAppAttestAssertionRequest, options?: RequestOptions): Promise<AppCheckToken>;
  exchangeAppAttestAttestation(app: string, body: ExchangeAppAttestAttestationRequest, options?: RequestOptions): Promise<ExchangeAppAttestAttestationResponse>;
  exchangeCustomToken(app: string, body: ExchangeCustomTokenRequest, options?: RequestOptions): Promise<AppCheckToken>;
  exchangeDebugToken(app: string, body: ExchangeDebugTokenRequest, options?: RequestOptions): Promise<AppCheckToken>;
  exchangeDeviceCheckToken(app: string, body: ExchangeDeviceCheckTokenRequest, options?: RequestOptions): Promise<AppCheckToken>;
  exchangePlayIntegrityToken(app: string, body: ExchangePlayIntegrityTokenRequest, options?: RequestOptions): Promise<AppCheckToken>;
  exchangeRecaptchaEnterpriseToken(app: string, body: ExchangeRecaptchaEnterpriseTokenRequest, options?: RequestOptions): Promise<AppCheckToken>;
  exchangeRecaptchaToken(app: string, body: ExchangeRecaptchaTokenRequest, options?: RequestOptions): Promise<AppCheckToken>;
  exchangeRecaptchaV3Token(app: string, body: ExchangeRecaptchaV3TokenRequest, options?: RequestOptions): Promise<AppCheckToken>;
  exchangeSafetyNetToken(app: string, body: ExchangeSafetyNetTokenRequest, options?: RequestOptions): Promise<AppCheckToken>;
  generateAppAttestChallenge(app: string, options?: RequestOptions): Promise<GenerateAppAttestChallengeResponse>;
  generatePlayIntegrityChallenge(app: string, options?: RequestOptions): Promise<GeneratePlayIntegrityChallengeResponse>;
  deleteResourcePolicy(name: string, params?: { etag?: string }, options?: RequestOptions): Promise<JsonObject>;
  getResourcePolicy(name: string, options?: RequestOptions): Promise<ResourcePolicy>;
  patchResourcePolicy(name: string, body: ResourcePolicy, params?: { updateMask?: string }, options?: RequestOptions): Promise<ResourcePolicy>;
  batchGetAppAttestConfigs(parent: string, names: readonly string[], options?: RequestOptions): Promise<ConfigBatch<AppAttestConfig>>;
  batchGetDeviceCheckConfigs(parent: string, names: readonly string[], options?: RequestOptions): Promise<ConfigBatch<DeviceCheckConfig>>;
  batchGetPlayIntegrityConfigs(parent: string, names: readonly string[], options?: RequestOptions): Promise<ConfigBatch<PlayIntegrityConfig>>;
  batchGetRecaptchaConfigs(parent: string, names: readonly string[], options?: RequestOptions): Promise<ConfigBatch<RecaptchaConfig>>;
  batchGetRecaptchaEnterpriseConfigs(parent: string, names: readonly string[], options?: RequestOptions): Promise<ConfigBatch<RecaptchaEnterpriseConfig>>;
  batchGetRecaptchaV3Configs(parent: string, names: readonly string[], options?: RequestOptions): Promise<ConfigBatch<RecaptchaV3Config>>;
  batchGetSafetyNetConfigs(parent: string, names: readonly string[], options?: RequestOptions): Promise<ConfigBatch<SafetyNetConfig>>;
  listDebugTokens(parent: string, params?: PageParams, options?: RequestOptions): Promise<ListDebugTokensResponse>;
  createDebugToken(parent: string, body: DebugToken, options?: RequestOptions): Promise<DebugToken>;
  listResourcePolicies(parent: string, params?: PageParams & { filter?: string }, options?: RequestOptions): Promise<ListResourcePoliciesResponse>;
  createResourcePolicy(parent: string, body: ResourcePolicy, options?: RequestOptions): Promise<ResourcePolicy>;
  batchUpdateResourcePolicies(parent: string, body: BatchUpdateResourcePoliciesRequest, options?: RequestOptions): Promise<BatchUpdateResourcePoliciesResponse>;
  listServices(parent: string, params?: PageParams, options?: RequestOptions): Promise<ListServicesResponse>;
  batchUpdateServices(parent: string, body: BatchUpdateServicesRequest, options?: RequestOptions): Promise<BatchUpdateServicesResponse>;
  verifyAppCheckToken(project: string, body: VerifyAppCheckTokenRequest, options?: RequestOptions): Promise<VerifyAppCheckTokenResponse>;
}

function isOptions(value: unknown): boolean {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  const keys = Object.keys(value);
  return keys.length > 0 && keys.every((key) => key === "signal" || key === "query");
}

function dispatch(self: Transport, row: Route, args: readonly unknown[]): Promise<unknown> {
  const pathParams: Record<string, string> = {};
  let index = 0;
  for (const match of row.template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      pathParams[name] = String(args[index]);
      index += 1;
    }
  }
  const body = row.body === "required" ? args[index++] : row.body === "empty" ? {} : undefined;
  const params: Record<string, QueryValue> = {};
  let options: RequestOptions = {};
  if (row.single !== undefined) {
    const value = args[index++];
    if (Array.isArray(value)) {
      params[row.single] = value.filter((entry): entry is string => typeof entry === "string");
    }
    const last = args[index];
    if (last !== undefined) {
      options = last as RequestOptions;
    }
  } else if (row.params !== undefined) {
    const first = args[index];
    if (first !== undefined && isOptions(first)) {
      options = first as RequestOptions;
    } else if (first !== undefined) {
      Object.assign(params, first);
      const second = args[index + 1];
      if (second !== undefined) {
        options = second as RequestOptions;
      }
    }
  } else {
    const first = args[index];
    if (first !== undefined) {
      options = first as RequestOptions;
    }
  }
  const query: Record<string, QueryValue> = {};
  for (const key of [...(row.params ?? []), ...(row.single !== undefined ? [row.single] : [])]) {
    if (params[key] !== undefined) {
      query[key] = params[key];
    }
  }
  return self.call(row.method, row.template, {
    pathParams,
    query: mergeRequestQuery(query, options.query),
    body,
    signal: options.signal,
  });
}

/** Installs one typed method per row on a client prototype. */
export function installMethods(target: object): void {
  const proto = target as Record<string, unknown>;
  for (const row of ROUTES) {
    proto[row.name] = function (this: Transport, ...args: unknown[]): Promise<unknown> {
      return dispatch(this, row, args);
    };
  }
}
