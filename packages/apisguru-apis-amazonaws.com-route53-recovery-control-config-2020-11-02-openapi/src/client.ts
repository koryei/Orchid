/**
 * Zero-dependency TypeScript SDK for AWS Route53 Recovery Control Config
 * (2020-11-02).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Every
 * operation mirrors one (METHOD, path) pair of the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-route53-recovery-control-config-2020-11-02-openapi.json`.
 */
import { appendQuery, fillPath, resolveSameOrigin, type PathParam, type QueryValue } from "./url";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link RecoveryControlConfigClient}. */
export interface RecoveryControlConfigClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class RecoveryControlConfigApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "RecoveryControlConfigApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://route53-recovery-control-config.${DEFAULT_REGION}.amazonaws.com`;

/** Service hostname prefix, kept in one place for region overrides. */
const SERVICE_HOST = "route53-recovery-control-config";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Deployment status of a cluster, control panel, routing control or rule. */
export type Status = "PENDING" | "DEPLOYED" | "PENDING_DELETION";

/** Rule evaluation type for a safety rule configuration. */
export type RuleType = "ATLEAST" | "AND" | "OR";

/** Tag key to tag value map. */
export type TagMap = Record<string, string>;

/** Rule configuration shared by assertion and gating rules. */
export interface RuleConfig {
  /** Logical negation of the rule. */
  Inverted: boolean;
  /** The value of N when the rule type is ATLEAST. */
  Threshold: number;
  /** One of ATLEAST, AND or OR. */
  Type: RuleType;
}

/** One regional endpoint of a cluster. */
export interface ClusterEndpoint {
  Endpoint?: string;
  Region?: string;
}

/** A set of redundant regional endpoints used to read and change routing controls. */
export interface Cluster {
  ClusterArn?: string;
  ClusterEndpoints?: ClusterEndpoint[];
  Name?: string;
  Status?: Status;
}

/** A group of routing controls that change together in one transaction. */
export interface ControlPanel {
  ClusterArn?: string;
  ControlPanelArn?: string;
  DefaultControlPanel?: boolean;
  Name?: string;
  RoutingControlCount?: number;
  Status?: Status;
}

/** A switch with two states, ON and OFF, mapped to a health check. */
export interface RoutingControl {
  ControlPanelArn?: string;
  Name?: string;
  RoutingControlArn?: string;
  Status?: Status;
}

/** An assertion rule: the criteria that must hold after a transaction. */
export interface AssertionRule {
  AssertedControls: string[];
  ControlPanelArn: string;
  Name: string;
  RuleConfig: RuleConfig;
  SafetyRuleArn: string;
  Status: Status;
  WaitPeriodMs: number;
}

/** A gating rule: an on/off switch for a group of target routing controls. */
export interface GatingRule {
  ControlPanelArn: string;
  GatingControls: string[];
  Name: string;
  RuleConfig: RuleConfig;
  SafetyRuleArn: string;
  Status: Status;
  TargetControls: string[];
  WaitPeriodMs: number;
}

/** A safety rule, either an assertion rule or a gating rule. */
export interface Rule {
  ASSERTION?: AssertionRule;
  GATING?: GatingRule;
}

/** Generic JSON response body for operations with free-form payloads. */
export type ApiResponse = JsonObject;

export type ClusterArnParams = { clusterArn: string };
export type ControlPanelArnParams = { controlPanelArn: string };
export type RoutingControlArnParams = { routingControlArn: string };
export type SafetyRuleArnParams = { safetyRuleArn: string };
export type ResourceArnParams = { resourceArn: string };

/** Pagination query parameters shared by every list operation. */
export type PaginationParams = {
  /** Number of objects to return, 1-1000. */
  maxResults?: number;
  /** Opaque token identifying the next batch of results. */
  nextToken?: string;
};

export type ListControlPanelsQuery = PaginationParams & {
  /** Only control panels that belong to this cluster. */
  clusterArn?: string;
};

export type ListClustersQuery = PaginationParams;
export type ListRoutingControlsQuery = PaginationParams;
export type ListSafetyRulesQuery = PaginationParams;
export type ListAssociatedRoute53HealthChecksQuery = PaginationParams;

export type UntagResourceQuery = {
  /** Keys of the tags to remove. */
  tagKeys: readonly string[];
};

export type TagResourceRequest = { Tags: TagMap };

export type CreateClusterRequest = {
  ClusterName: string;
  ClientToken?: string;
  Tags?: TagMap;
};

export type CreateControlPanelRequest = {
  ClusterArn: string;
  ControlPanelName: string;
  ClientToken?: string;
  Tags?: TagMap;
};

export type UpdateControlPanelRequest = {
  ControlPanelArn: string;
  ControlPanelName: string;
};

export type CreateRoutingControlRequest = {
  ClusterArn: string;
  RoutingControlName: string;
  ClientToken?: string;
  ControlPanelArn?: string;
};

export type UpdateRoutingControlRequest = {
  RoutingControlArn: string;
  RoutingControlName: string;
};

export type NewAssertionRule = {
  AssertedControls: string[];
  ControlPanelArn: string;
  Name: string;
  RuleConfig: RuleConfig;
  WaitPeriodMs: number;
};

export type NewGatingRule = {
  ControlPanelArn: string;
  GatingControls: string[];
  Name: string;
  RuleConfig: RuleConfig;
  TargetControls: string[];
  WaitPeriodMs: number;
};

export type CreateSafetyRuleRequest = {
  AssertionRule?: NewAssertionRule;
  ClientToken?: string;
  GatingRule?: NewGatingRule;
  Tags?: TagMap;
};

export type AssertionRuleUpdate = {
  Name: string;
  SafetyRuleArn: string;
  WaitPeriodMs: number;
};

export type GatingRuleUpdate = {
  Name: string;
  SafetyRuleArn: string;
  WaitPeriodMs: number;
};

export type UpdateSafetyRuleRequest = {
  AssertionRuleUpdate?: AssertionRuleUpdate;
  GatingRuleUpdate?: GatingRuleUpdate;
};

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/cluster", operationId: "CreateCluster" },
  { method: "GET", path: "/cluster", operationId: "ListClusters" },
  { method: "POST", path: "/controlpanel", operationId: "CreateControlPanel" },
  { method: "PUT", path: "/controlpanel", operationId: "UpdateControlPanel" },
  { method: "POST", path: "/routingcontrol", operationId: "CreateRoutingControl" },
  { method: "PUT", path: "/routingcontrol", operationId: "UpdateRoutingControl" },
  { method: "POST", path: "/safetyrule", operationId: "CreateSafetyRule" },
  { method: "PUT", path: "/safetyrule", operationId: "UpdateSafetyRule" },
  { method: "DELETE", path: "/cluster/{ClusterArn}", operationId: "DeleteCluster" },
  { method: "GET", path: "/cluster/{ClusterArn}", operationId: "DescribeCluster" },
  { method: "DELETE", path: "/controlpanel/{ControlPanelArn}", operationId: "DeleteControlPanel" },
  { method: "GET", path: "/controlpanel/{ControlPanelArn}", operationId: "DescribeControlPanel" },
  { method: "DELETE", path: "/routingcontrol/{RoutingControlArn}", operationId: "DeleteRoutingControl" },
  { method: "GET", path: "/routingcontrol/{RoutingControlArn}", operationId: "DescribeRoutingControl" },
  { method: "DELETE", path: "/safetyrule/{SafetyRuleArn}", operationId: "DeleteSafetyRule" },
  { method: "GET", path: "/safetyrule/{SafetyRuleArn}", operationId: "DescribeSafetyRule" },
  {
    method: "GET",
    path: "/routingcontrol/{RoutingControlArn}/associatedRoute53HealthChecks",
    operationId: "ListAssociatedRoute53HealthChecks",
  },
  { method: "GET", path: "/controlpanels", operationId: "ListControlPanels" },
  {
    method: "GET",
    path: "/controlpanel/{ControlPanelArn}/routingcontrols",
    operationId: "ListRoutingControls",
  },
  { method: "GET", path: "/controlpanel/{ControlPanelArn}/safetyrules", operationId: "ListSafetyRules" },
  { method: "GET", path: "/tags/{ResourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{ResourceArn}", operationId: "TagResource" },
  { method: "DELETE", path: "/tags/{ResourceArn}#TagKeys", operationId: "UntagResource" },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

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
 * Client for AWS Route53 Recovery Control Config.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class RecoveryControlConfigClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: RecoveryControlConfigClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://${SERVICE_HOST}.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = {
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves an endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    const hashAt = path.indexOf("#");
    const clean = hashAt < 0 ? path : path.slice(0, hashAt);
    return resolveSameOrigin(this.baseUrl, clean);
  }

  private async call<T>(
    operationId: string,
    method: string,
    template: string,
    pathParams: Record<string, PathParam | undefined>,
    query: Record<string, QueryValue>,
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<T> {
    const hashAt = template.indexOf("#");
    const rawPath = hashAt < 0 ? template : template.slice(0, hashAt);
    const url = this.buildUrl(appendQuery(fillPath(rawPath, pathParams), query));
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchImpl(url, init);
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new RecoveryControlConfigApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof RecoveryControlConfigApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Creates a new cluster with a name and optional tags. */
  createCluster(body: CreateClusterRequest, options?: RequestOptions): Promise<ApiResponse> {
    return this.call("CreateCluster", "POST", "/cluster", {}, {}, body, options);
  }

  /** Returns an array of all the clusters in an account. */
  listClusters(query: ListClustersQuery = {}, options?: RequestOptions): Promise<ApiResponse> {
    return this.call("ListClusters", "GET", "/cluster", {}, query, undefined, options);
  }

  /** Creates a control panel inside a cluster. */
  createControlPanel(
    body: CreateControlPanelRequest,
    options?: RequestOptions
  ): Promise<ApiResponse> {
    return this.call("CreateControlPanel", "POST", "/controlpanel", {}, {}, body, options);
  }

  /** Renames an existing control panel. */
  updateControlPanel(
    body: UpdateControlPanelRequest,
    options?: RequestOptions
  ): Promise<ApiResponse> {
    return this.call("UpdateControlPanel", "PUT", "/controlpanel", {}, {}, body, options);
  }

  /** Creates a routing control inside a cluster or control panel. */
  createRoutingControl(
    body: CreateRoutingControlRequest,
    options?: RequestOptions
  ): Promise<ApiResponse> {
    return this.call("CreateRoutingControl", "POST", "/routingcontrol", {}, {}, body, options);
  }

  /** Renames an existing routing control. */
  updateRoutingControl(
    body: UpdateRoutingControlRequest,
    options?: RequestOptions
  ): Promise<ApiResponse> {
    return this.call("UpdateRoutingControl", "PUT", "/routingcontrol", {}, {}, body, options);
  }

  /** Creates an assertion rule or a gating rule in a control panel. */
  createSafetyRule(body: CreateSafetyRuleRequest, options?: RequestOptions): Promise<ApiResponse> {
    return this.call("CreateSafetyRule", "POST", "/safetyrule", {}, {}, body, options);
  }

  /** Updates the name or wait period of an existing safety rule. */
  updateSafetyRule(body: UpdateSafetyRuleRequest, options?: RequestOptions): Promise<ApiResponse> {
    return this.call("UpdateSafetyRule", "PUT", "/safetyrule", {}, {}, body, options);
  }

  /** Deletes a cluster. */
  deleteCluster(params: ClusterArnParams, options?: RequestOptions): Promise<ApiResponse> {
    return this.call(
      "DeleteCluster",
      "DELETE",
      "/cluster/{ClusterArn}",
      { ClusterArn: params.clusterArn },
      {},
      undefined,
      options
    );
  }

  /** Displays details about a cluster. */
  describeCluster(params: ClusterArnParams, options?: RequestOptions): Promise<ApiResponse> {
    return this.call(
      "DescribeCluster",
      "GET",
      "/cluster/{ClusterArn}",
      { ClusterArn: params.clusterArn },
      {},
      undefined,
      options
    );
  }

  /** Deletes a control panel. */
  deleteControlPanel(
    params: ControlPanelArnParams,
    options?: RequestOptions
  ): Promise<ApiResponse> {
    return this.call(
      "DeleteControlPanel",
      "DELETE",
      "/controlpanel/{ControlPanelArn}",
      { ControlPanelArn: params.controlPanelArn },
      {},
      undefined,
      options
    );
  }

  /** Displays details about a control panel. */
  describeControlPanel(
    params: ControlPanelArnParams,
    options?: RequestOptions
  ): Promise<ApiResponse> {
    return this.call(
      "DescribeControlPanel",
      "GET",
      "/controlpanel/{ControlPanelArn}",
      { ControlPanelArn: params.controlPanelArn },
      {},
      undefined,
      options
    );
  }

  /** Deletes a routing control. */
  deleteRoutingControl(
    params: RoutingControlArnParams,
    options?: RequestOptions
  ): Promise<ApiResponse> {
    return this.call(
      "DeleteRoutingControl",
      "DELETE",
      "/routingcontrol/{RoutingControlArn}",
      { RoutingControlArn: params.routingControlArn },
      {},
      undefined,
      options
    );
  }

  /** Displays details about a routing control. */
  describeRoutingControl(
    params: RoutingControlArnParams,
    options?: RequestOptions
  ): Promise<ApiResponse> {
    return this.call(
      "DescribeRoutingControl",
      "GET",
      "/routingcontrol/{RoutingControlArn}",
      { RoutingControlArn: params.routingControlArn },
      {},
      undefined,
      options
    );
  }

  /** Deletes a safety rule. */
  deleteSafetyRule(params: SafetyRuleArnParams, options?: RequestOptions): Promise<ApiResponse> {
    return this.call(
      "DeleteSafetyRule",
      "DELETE",
      "/safetyrule/{SafetyRuleArn}",
      { SafetyRuleArn: params.safetyRuleArn },
      {},
      undefined,
      options
    );
  }

  /** Returns information about a safety rule. */
  describeSafetyRule(params: SafetyRuleArnParams, options?: RequestOptions): Promise<ApiResponse> {
    return this.call(
      "DescribeSafetyRule",
      "GET",
      "/safetyrule/{SafetyRuleArn}",
      { SafetyRuleArn: params.safetyRuleArn },
      {},
      undefined,
      options
    );
  }

  /** Lists the Route 53 health checks associated with a routing control. */
  listAssociatedRoute53HealthChecks(
    params: RoutingControlArnParams,
    query: ListAssociatedRoute53HealthChecksQuery = {},
    options?: RequestOptions
  ): Promise<ApiResponse> {
    return this.call(
      "ListAssociatedRoute53HealthChecks",
      "GET",
      "/routingcontrol/{RoutingControlArn}/associatedRoute53HealthChecks",
      { RoutingControlArn: params.routingControlArn },
      query,
      undefined,
      options
    );
  }

  /** Returns an array of control panels in an account or in a cluster. */
  listControlPanels(
    query: ListControlPanelsQuery = {},
    options?: RequestOptions
  ): Promise<ApiResponse> {
    return this.call("ListControlPanels", "GET", "/controlpanels", {}, query, undefined, options);
  }

  /** Returns the routing controls of a control panel. */
  listRoutingControls(
    params: ControlPanelArnParams,
    query: ListRoutingControlsQuery = {},
    options?: RequestOptions
  ): Promise<ApiResponse> {
    return this.call(
      "ListRoutingControls",
      "GET",
      "/controlpanel/{ControlPanelArn}/routingcontrols",
      { ControlPanelArn: params.controlPanelArn },
      query,
      undefined,
      options
    );
  }

  /** Lists the safety rules defined for a control panel. */
  listSafetyRules(
    params: ControlPanelArnParams,
    query: ListSafetyRulesQuery = {},
    options?: RequestOptions
  ): Promise<ApiResponse> {
    return this.call(
      "ListSafetyRules",
      "GET",
      "/controlpanel/{ControlPanelArn}/safetyrules",
      { ControlPanelArn: params.controlPanelArn },
      query,
      undefined,
      options
    );
  }

  /** Lists the tags for a resource. */
  listTagsForResource(params: ResourceArnParams, options?: RequestOptions): Promise<ApiResponse> {
    return this.call(
      "ListTagsForResource",
      "GET",
      "/tags/{ResourceArn}",
      { ResourceArn: params.resourceArn },
      {},
      undefined,
      options
    );
  }

  /** Adds tags to a resource. */
  tagResource(
    params: ResourceArnParams,
    body: TagResourceRequest,
    options?: RequestOptions
  ): Promise<ApiResponse> {
    return this.call(
      "TagResource",
      "POST",
      "/tags/{ResourceArn}",
      { ResourceArn: params.resourceArn },
      {},
      body,
      options
    );
  }

  /** Removes tags from a resource. */
  untagResource(
    params: ResourceArnParams,
    query: UntagResourceQuery,
    options?: RequestOptions
  ): Promise<ApiResponse> {
    return this.call(
      "UntagResource",
      "DELETE",
      "/tags/{ResourceArn}#TagKeys",
      { ResourceArn: params.resourceArn },
      query,
      undefined,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: RecoveryControlConfigClientConfig = {}
): RecoveryControlConfigClient {
  return new RecoveryControlConfigClient(config);
}
