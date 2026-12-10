/**
 * Zero-dependency TypeScript SDK for the AWS WAF Classic API (2015-08-24).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Every
 * operation in
 * `specs/valid/apisguru-apis-amazonaws.com-waf-2015-08-24-openapi.json` is a
 * JSON POST whose `X-Amz-Target` header selects the action; this SDK models
 * that exactly: one shared transport plus a typed `call` facade per action.
 */

/** Default service endpoint (global CloudFront scope). */
export const DEFAULT_BASE_URL = "https://waf.amazonaws.com";
/** Prefix of every `X-Amz-Target` header value for this API version. */
export const API_TARGET_PREFIX = "AWSWAF_20150824";
/** AWS JSON 1.1 content type used by the WAF Classic API. */
export const CONTENT_TYPE = "application/x-amz-json-1.1";

/** Free-form JSON object used for payloads the SDK does not narrow further. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Every operation exposed by the AWS WAF Classic API, in specification order. */
export const OPERATION_NAMES = [
  "CreateByteMatchSet",
  "CreateGeoMatchSet",
  "CreateIPSet",
  "CreateRateBasedRule",
  "CreateRegexMatchSet",
  "CreateRegexPatternSet",
  "CreateRule",
  "CreateRuleGroup",
  "CreateSizeConstraintSet",
  "CreateSqlInjectionMatchSet",
  "CreateWebACL",
  "CreateWebACLMigrationStack",
  "CreateXssMatchSet",
  "DeleteByteMatchSet",
  "DeleteGeoMatchSet",
  "DeleteIPSet",
  "DeleteLoggingConfiguration",
  "DeletePermissionPolicy",
  "DeleteRateBasedRule",
  "DeleteRegexMatchSet",
  "DeleteRegexPatternSet",
  "DeleteRule",
  "DeleteRuleGroup",
  "DeleteSizeConstraintSet",
  "DeleteSqlInjectionMatchSet",
  "DeleteWebACL",
  "DeleteXssMatchSet",
  "GetByteMatchSet",
  "GetChangeToken",
  "GetChangeTokenStatus",
  "GetGeoMatchSet",
  "GetIPSet",
  "GetLoggingConfiguration",
  "GetPermissionPolicy",
  "GetRateBasedRule",
  "GetRateBasedRuleManagedKeys",
  "GetRegexMatchSet",
  "GetRegexPatternSet",
  "GetRule",
  "GetRuleGroup",
  "GetSampledRequests",
  "GetSizeConstraintSet",
  "GetSqlInjectionMatchSet",
  "GetWebACL",
  "GetXssMatchSet",
  "ListActivatedRulesInRuleGroup",
  "ListByteMatchSets",
  "ListGeoMatchSets",
  "ListIPSets",
  "ListLoggingConfigurations",
  "ListRateBasedRules",
  "ListRegexMatchSets",
  "ListRegexPatternSets",
  "ListRuleGroups",
  "ListRules",
  "ListSizeConstraintSets",
  "ListSqlInjectionMatchSets",
  "ListSubscribedRuleGroups",
  "ListTagsForResource",
  "ListWebACLs",
  "ListXssMatchSets",
  "PutLoggingConfiguration",
  "PutPermissionPolicy",
  "TagResource",
  "UntagResource",
  "UpdateByteMatchSet",
  "UpdateGeoMatchSet",
  "UpdateIPSet",
  "UpdateRateBasedRule",
  "UpdateRegexMatchSet",
  "UpdateRegexPatternSet",
  "UpdateRule",
  "UpdateRuleGroup",
  "UpdateSizeConstraintSet",
  "UpdateSqlInjectionMatchSet",
  "UpdateWebACL",
  "UpdateXssMatchSet",
] as const;

/** Union of all operation ids supported by this SDK. */
export type OperationName = (typeof OPERATION_NAMES)[number];

/** Every (method, path) pair defined by the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATION_NAMES.map((operationId) => ({
  method: "POST",
  path: `/#X-Amz-Target=${API_TARGET_PREFIX}.${operationId}`,
  operationId,
}));

const ENDPOINT_BY_OPERATION: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

/** Looks up the endpoint descriptor for one operation. */
export function endpointFor(operationId: OperationName): EndpointSpec {
  const endpoint = ENDPOINT_BY_OPERATION.get(operationId);
  if (endpoint === undefined) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return endpoint;
}

/** The `X-Amz-Target` value sent for an endpoint. */
export function targetFor(endpoint: EndpointSpec): string {
  const hashAt = endpoint.path.indexOf("#");
  const fragment = hashAt < 0 ? "" : endpoint.path.slice(hashAt + 1);
  if (fragment.startsWith("X-Amz-Target=")) {
    return fragment.slice("X-Amz-Target=".length);
  }
  return `${API_TARGET_PREFIX}.${endpoint.operationId}`;
}

/** The concrete HTTP path sent on the wire for an endpoint. */
export function wirePath(endpoint: EndpointSpec): string {
  const hashAt = endpoint.path.indexOf("#");
  const path = hashAt < 0 ? endpoint.path : endpoint.path.slice(0, hashAt);
  return path.length === 0 ? "/" : path;
}

/** AWS WAF action applied to a matching request. */
export interface WafAction {
  Type: "ALLOW" | "BLOCK" | "COUNT";
}

/** Part of a web request inspected by AWS WAF. */
export interface FieldToMatch {
  Type: string;
  Data?: string;
}

/** One IP address range inside an {@link IPSet}. */
export interface IPSetDescriptor {
  Type: "IPV4" | "IPV6";
  Value: string;
}

/** Collection of IP address ranges. */
export interface IPSet {
  IPSetId: string;
  Name?: string;
  IPSetDescriptors: IPSetDescriptor[];
}

/** One country constraint inside a {@link GeoMatchSet}. */
export interface GeoMatchConstraint {
  Type: "Country";
  Value: string;
}

/** Collection of country constraints. */
export interface GeoMatchSet {
  GeoMatchSetId: string;
  Name?: string;
  GeoMatchConstraints: GeoMatchConstraint[];
}

/** One byte-match filter inside a {@link ByteMatchSet}. */
export interface ByteMatchTuple {
  FieldToMatch: FieldToMatch;
  TargetString: string;
  TextTransformation: string;
  PositionalConstraint: string;
}

/** Collection of byte-match filters. */
export interface ByteMatchSet {
  ByteMatchSetId: string;
  Name?: string;
  ByteMatchTuples: ByteMatchTuple[];
}

/** Reference to a predicate used by a rule. */
export interface Predicate {
  Negated: boolean;
  Type: string;
  DataId: string;
}

/** Rule combining one or more predicates. */
export interface Rule {
  RuleId: string;
  Name?: string;
  MetricName?: string;
  Predicates: Predicate[];
}

/** Short rule descriptor returned by list calls. */
export interface RuleSummary {
  RuleId: string;
  Name?: string;
}

/** Rule attached to a web ACL or rule group. */
export interface ActivatedRule {
  Priority: number;
  RuleId: string;
  Action?: WafAction;
  Type?: "REGULAR" | "RATE_BASED" | "GROUP";
  ExcludedRules?: Array<{ RuleId: string }>;
}

/** Rate based rule definition. */
export interface RateBasedRule {
  RuleId: string;
  Name?: string;
  MetricName?: string;
  RateKey: "IP";
  RateLimit: number;
  MatchPredicates: Predicate[];
}

/** Group of rules shareable across accounts. */
export interface RuleGroup {
  RuleGroupId: string;
  Name?: string;
  MetricName?: string;
}

/** Web ACL definition. */
export interface WebACL {
  WebACLId: string;
  Name?: string;
  MetricName?: string;
  DefaultAction: WafAction;
  Rules: ActivatedRule[];
}

/** Size constraint set descriptor. */
export interface SizeConstraintSet {
  SizeConstraintSetId: string;
  Name?: string;
  SizeConstraints: JsonObject[];
}

/** Regex match set descriptor. */
export interface RegexMatchSet {
  RegexMatchSetId: string;
  Name?: string;
  RegexMatchTuples: JsonObject[];
}

/** Regex pattern set descriptor. */
export interface RegexPatternSet {
  RegexPatternSetId: string;
  Name?: string;
  RegexPatternStrings: string[];
}

/** SQL injection match set descriptor. */
export interface SqlInjectionMatchSet {
  SqlInjectionMatchSetId: string;
  Name?: string;
  SqlInjectionMatchTuples: JsonObject[];
}

/** Cross-site scripting match set descriptor. */
export interface XssMatchSet {
  XssMatchSetId: string;
  Name?: string;
  XssMatchTuples: JsonObject[];
}

/** Time range used when sampling requests. */
export interface TimeWindow {
  StartTime: number;
  EndTime: number;
}

/** Status of a change token. */
export interface ChangeTokenStatusResponse {
  ChangeTokenStatus?: "PROVISIONED" | "PENDING" | "INSYNC";
}

/** Response carrying a refreshed change token. */
export interface ChangeTokenResponse {
  ChangeToken?: string;
}

/** Input/output types for the operations the SDK narrows. */
export interface OperationIO {
  GetChangeToken: { input: JsonObject; output: ChangeTokenResponse };
  GetChangeTokenStatus: {
    input: { ChangeToken: string };
    output: ChangeTokenStatusResponse;
  };
  CreateByteMatchSet: {
    input: { Name: string; ChangeToken: string };
    output: ChangeTokenResponse & { ByteMatchSet?: ByteMatchSet };
  };
  GetByteMatchSet: {
    input: { ByteMatchSetId: string };
    output: { ByteMatchSet?: ByteMatchSet };
  };
  CreateIPSet: {
    input: { Name: string; ChangeToken: string };
    output: ChangeTokenResponse & { IPSet?: IPSet };
  };
  GetIPSet: { input: { IPSetId: string }; output: { IPSet?: IPSet } };
  DeleteIPSet: {
    input: { IPSetId: string; ChangeToken: string };
    output: ChangeTokenResponse;
  };
  CreateWebACL: {
    input: {
      Name: string;
      MetricName: string;
      DefaultAction: WafAction;
      ChangeToken: string;
    };
    output: ChangeTokenResponse & { WebACL?: WebACL };
  };
  GetWebACL: { input: { WebACLId: string }; output: { WebACL?: WebACL } };
  UpdateWebACL: {
    input: {
      WebACLId: string;
      ChangeToken: string;
      Updates?: JsonObject[];
      DefaultAction?: WafAction;
    };
    output: ChangeTokenResponse;
  };
  ListRules: {
    input: { NextMarker?: string; Limit?: number };
    output: { NextMarker?: string; Rules?: RuleSummary[] };
  };
  GetSampledRequests: {
    input: {
      WebAclId: string;
      RuleId: string;
      TimeWindow: TimeWindow;
      MaxItems: number;
    };
    output: { TimeWindow?: TimeWindow; SampledRequests?: JsonObject[]; PopulationSize?: number };
  };
}

/** Narrowed input type of an operation, if the SDK narrows it. */
export type OperationInput<K extends OperationName> = K extends keyof OperationIO
  ? OperationIO[K]["input"]
  : JsonObject;

/** Narrowed output type of an operation, if the SDK narrows it. */
export type OperationOutput<K extends OperationName> = K extends keyof OperationIO
  ? OperationIO[K]["output"]
  : JsonObject;

/** Per-call options accepted by every SDK method. */
export interface WafRequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link WafClient}. */
export interface WafClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class WafApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "WafApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Resolves a request path against the base origin, refusing foreign hosts. */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(relative, base.origin);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/** Rejects header values smuggling CRLF sequences. */
export function safeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for the AWS WAF Classic API.
 *
 * Transport concerns (origin locking, header hygiene, timeouts, abort signals
 * and retry with backoff) live in one place, so each call is a thin wrapper.
 */
export class WafClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: WafClientConfig = {}) {
    const region = config.region;
    this.baseUrl =
      config.baseUrl ??
      (region === undefined ? DEFAULT_BASE_URL : `https://waf.${region}.amazonaws.com`);
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves the absolute URL used for one endpoint. */
  buildUrl(endpoint: EndpointSpec): string {
    return resolveSameOrigin(this.baseUrl, wirePath(endpoint));
  }

  /** Invokes one operation and returns its parsed JSON response. */
  async invoke<TOut = JsonObject>(
    operationId: OperationName,
    body: JsonObject = {},
    options: WafRequestOptions = {}
  ): Promise<TOut> {
    const endpoint = endpointFor(operationId);
    const url = this.buildUrl(endpoint);
    const payload = JSON.stringify(body);
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      if (external?.aborted === true) {
        controller.abort();
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("Content-Type", CONTENT_TYPE);
        headers.set("X-Amz-Target", targetFor(endpoint));
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, safeHeaderValue(value));
        }
        const response = await this.fetchImpl(url, {
          method: endpoint.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as TOut;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new WafApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof WafApiError) {
          throw error;
        }
        if (controller.signal.aborted || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(backoffMs(attempt, 50, null));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Typed facade over {@link invoke} for one operation. */
  call<K extends OperationName>(
    operationId: K,
    input?: OperationInput<K>,
    options?: WafRequestOptions
  ): Promise<OperationOutput<K>> {
    const body = (input ?? {}) as unknown as JsonObject;
    return this.invoke<OperationOutput<K>>(operationId, body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: WafClientConfig = {}): WafClient {
  return new WafClient(config);
}
