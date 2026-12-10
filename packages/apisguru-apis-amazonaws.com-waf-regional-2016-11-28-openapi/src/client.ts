/**
 * Zero-dependency TypeScript SDK for the AWS WAF Regional Classic API
 * (2016-11-28). Every operation is a JSON POST whose action is selected by
 * the `X-Amz-Target` header, exactly as described by the OpenAPI document.
 */

export type HttpMethod =
  | "GET"
  | "POST"
  | "PUT"
  | "PATCH"
  | "DELETE"
  | "HEAD"
  | "OPTIONS";

const OPERATIONS = [
  ["AssociateWebACL", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.AssociateWebACL"],
  ["CreateByteMatchSet", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.CreateByteMatchSet"],
  ["CreateGeoMatchSet", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.CreateGeoMatchSet"],
  ["CreateIPSet", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.CreateIPSet"],
  ["CreateRateBasedRule", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.CreateRateBasedRule"],
  ["CreateRegexMatchSet", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.CreateRegexMatchSet"],
  ["CreateRegexPatternSet", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.CreateRegexPatternSet"],
  ["CreateRule", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.CreateRule"],
  ["CreateRuleGroup", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.CreateRuleGroup"],
  ["CreateSizeConstraintSet", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.CreateSizeConstraintSet"],
  ["CreateSqlInjectionMatchSet", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.CreateSqlInjectionMatchSet"],
  ["CreateWebACL", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.CreateWebACL"],
  ["CreateWebACLMigrationStack", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.CreateWebACLMigrationStack"],
  ["CreateXssMatchSet", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.CreateXssMatchSet"],
  ["DeleteByteMatchSet", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.DeleteByteMatchSet"],
  ["DeleteGeoMatchSet", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.DeleteGeoMatchSet"],
  ["DeleteIPSet", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.DeleteIPSet"],
  ["DeleteLoggingConfiguration", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.DeleteLoggingConfiguration"],
  ["DeletePermissionPolicy", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.DeletePermissionPolicy"],
  ["DeleteRateBasedRule", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.DeleteRateBasedRule"],
  ["DeleteRegexMatchSet", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.DeleteRegexMatchSet"],
  ["DeleteRegexPatternSet", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.DeleteRegexPatternSet"],
  ["DeleteRule", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.DeleteRule"],
  ["DeleteRuleGroup", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.DeleteRuleGroup"],
  ["DeleteSizeConstraintSet", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.DeleteSizeConstraintSet"],
  ["DeleteSqlInjectionMatchSet", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.DeleteSqlInjectionMatchSet"],
  ["DeleteWebACL", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.DeleteWebACL"],
  ["DeleteXssMatchSet", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.DeleteXssMatchSet"],
  ["DisassociateWebACL", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.DisassociateWebACL"],
  ["GetByteMatchSet", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.GetByteMatchSet"],
  ["GetChangeToken", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.GetChangeToken"],
  ["GetChangeTokenStatus", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.GetChangeTokenStatus"],
  ["GetGeoMatchSet", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.GetGeoMatchSet"],
  ["GetIPSet", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.GetIPSet"],
  ["GetLoggingConfiguration", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.GetLoggingConfiguration"],
  ["GetPermissionPolicy", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.GetPermissionPolicy"],
  ["GetRateBasedRule", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.GetRateBasedRule"],
  ["GetRateBasedRuleManagedKeys", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.GetRateBasedRuleManagedKeys"],
  ["GetRegexMatchSet", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.GetRegexMatchSet"],
  ["GetRegexPatternSet", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.GetRegexPatternSet"],
  ["GetRule", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.GetRule"],
  ["GetRuleGroup", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.GetRuleGroup"],
  ["GetSampledRequests", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.GetSampledRequests"],
  ["GetSizeConstraintSet", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.GetSizeConstraintSet"],
  ["GetSqlInjectionMatchSet", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.GetSqlInjectionMatchSet"],
  ["GetWebACL", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.GetWebACL"],
  ["GetWebACLForResource", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.GetWebACLForResource"],
  ["GetXssMatchSet", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.GetXssMatchSet"],
  ["ListActivatedRulesInRuleGroup", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.ListActivatedRulesInRuleGroup"],
  ["ListByteMatchSets", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.ListByteMatchSets"],
  ["ListGeoMatchSets", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.ListGeoMatchSets"],
  ["ListIPSets", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.ListIPSets"],
  ["ListLoggingConfigurations", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.ListLoggingConfigurations"],
  ["ListRateBasedRules", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.ListRateBasedRules"],
  ["ListRegexMatchSets", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.ListRegexMatchSets"],
  ["ListRegexPatternSets", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.ListRegexPatternSets"],
  ["ListResourcesForWebACL", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.ListResourcesForWebACL"],
  ["ListRuleGroups", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.ListRuleGroups"],
  ["ListRules", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.ListRules"],
  ["ListSizeConstraintSets", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.ListSizeConstraintSets"],
  ["ListSqlInjectionMatchSets", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.ListSqlInjectionMatchSets"],
  ["ListSubscribedRuleGroups", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.ListSubscribedRuleGroups"],
  ["ListTagsForResource", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.ListTagsForResource"],
  ["ListWebACLs", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.ListWebACLs"],
  ["ListXssMatchSets", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.ListXssMatchSets"],
  ["PutLoggingConfiguration", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.PutLoggingConfiguration"],
  ["PutPermissionPolicy", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.PutPermissionPolicy"],
  ["TagResource", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.TagResource"],
  ["UntagResource", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.UntagResource"],
  ["UpdateByteMatchSet", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.UpdateByteMatchSet"],
  ["UpdateGeoMatchSet", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.UpdateGeoMatchSet"],
  ["UpdateIPSet", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.UpdateIPSet"],
  ["UpdateRateBasedRule", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.UpdateRateBasedRule"],
  ["UpdateRegexMatchSet", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.UpdateRegexMatchSet"],
  ["UpdateRegexPatternSet", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.UpdateRegexPatternSet"],
  ["UpdateRule", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.UpdateRule"],
  ["UpdateRuleGroup", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.UpdateRuleGroup"],
  ["UpdateSizeConstraintSet", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.UpdateSizeConstraintSet"],
  ["UpdateSqlInjectionMatchSet", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.UpdateSqlInjectionMatchSet"],
  ["UpdateWebACL", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.UpdateWebACL"],
  ["UpdateXssMatchSet", "POST", "/#X-Amz-Target=AWSWAF_Regional_20161128.UpdateXssMatchSet"],
] as const;

export type OperationId = (typeof OPERATIONS)[number][0];

export interface SdkEndpoint {
  operationId: OperationId;
  method: HttpMethod;
  path: string;
}

/** Complete manifest of every (METHOD, path) pair in the OpenAPI document. */
export const SDK_ENDPOINTS: SdkEndpoint[] = OPERATIONS.map(([operationId, method, path]) => ({
  operationId,
  method,
  path,
}));

export const OPERATIONS_BY_ID: Record<OperationId, SdkEndpoint> = Object.fromEntries(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint]),
) as Record<OperationId, SdkEndpoint>;

export const TARGET_MARKER = "#X-Amz-Target=";

export const DEFAULT_BASE_URL = "https://waf-regional.us-east-1.amazonaws.com";

/** The `X-Amz-Target` action encoded in an OpenAPI path, if present. */
export function targetFromPath(path: string): string | null {
  const index = path.indexOf(TARGET_MARKER);
  return index < 0 ? null : path.slice(index + TARGET_MARKER.length);
}

/** Parse JSON, falling back to the raw text for non-JSON payloads. */
export function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export interface WafRegionalClientConfig {
  baseUrl?: string;
  fetch?: typeof fetch;
  headers?: Record<string, string>;
  timeoutMs?: number;
}

export interface CallOptions {
  body?: Record<string, unknown>;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  timeoutMs?: number;
}

export class WafRegionalApiError extends Error {
  readonly status: number;
  readonly target: string | null;
  readonly payload: unknown;

  constructor(status: number, payload: unknown, target: string | null) {
    super(`AWS WAF Regional request failed with status ${status}${target ? ` for ${target}` : ""}`);
    this.name = "WafRegionalApiError";
    this.status = status;
    this.target = target;
    this.payload = payload;
  }
}

export type OperationHandler = (options?: CallOptions) => Promise<unknown>;

export type OperationHandlers = { readonly [K in OperationId]: OperationHandler };

export class WafRegionalClient {
  readonly baseUrl: string;
  readonly endpoints: SdkEndpoint[] = SDK_ENDPOINTS;
  readonly operations: OperationHandlers;
  private readonly fetchImpl: typeof fetch;
  private readonly defaultHeaders: Record<string, string>;
  private readonly timeoutMs: number;

  constructor(config: WafRegionalClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.defaultHeaders = config.headers ?? {};
    this.timeoutMs = config.timeoutMs ?? 0;

    const handlers: Partial<Record<OperationId, OperationHandler>> = {};
    for (const endpoint of SDK_ENDPOINTS) {
      const { operationId } = endpoint;
      handlers[operationId] = (options?: CallOptions) => this.call(operationId, options);
    }
    this.operations = handlers as OperationHandlers;
  }

  /** Invoke a single OpenAPI operation by its `operationId`. */
  call(operationId: OperationId, options: CallOptions = {}): Promise<unknown> {
    const endpoint = OPERATIONS_BY_ID[operationId];
    return this.request(endpoint.method, endpoint.path, options);
  }

  /** Low-level request for an explicit method/path pair. */
  async request(method: string, path: string, options: CallOptions = {}): Promise<unknown> {
    const target = targetFromPath(path);
    const pathname = target ? path.slice(0, path.indexOf("#")) || "/" : path;
    const url = new URL(pathname, this.baseUrl).toString();

    const headers = new Headers(this.defaultHeaders);
    if (target) headers.set("X-Amz-Target", target);
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      headers.set(key, value);
    }

    let body: string | undefined;
    if (options.body !== undefined && method !== "GET" && method !== "HEAD") {
      headers.set("content-type", "application/json");
      body = JSON.stringify(options.body);
    }

    const controller = new AbortController();
    const timeoutMs = options.timeoutMs ?? this.timeoutMs;
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (timeoutMs > 0) {
      timer = setTimeout(() => controller.abort(), timeoutMs);
    }
    const external = options.signal;
    const onAbort = () => controller.abort();
    if (external) {
      if (external.aborted) controller.abort();
      else external.addEventListener("abort", onAbort);
    }

    try {
      const response = await this.fetchImpl(url, {
        method,
        headers,
        body,
        signal: controller.signal,
      });
      const text = await response.text();
      const payload: unknown = text.length > 0 ? parseJson(text) : null;
      if (!response.ok) {
        throw new WafRegionalApiError(response.status, payload, target);
      }
      return payload;
    } finally {
      if (timer !== undefined) clearTimeout(timer);
      external?.removeEventListener("abort", onAbort);
    }
  }
}

export function createClient(config: WafRegionalClientConfig = {}): WafRegionalClient {
  return new WafRegionalClient(config);
}
