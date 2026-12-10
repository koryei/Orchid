/**
 * Zero-dependency TypeScript SDK for AWS Service Catalog (2015-12-10).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Service Catalog speaks the AWS JSON 1.1 protocol: every
 * operation is a POST to the service root carrying an `X-Amz-Target` header
 * that selects the operation, with the request payload as the JSON body.
 *
 * The per-operation methods are derived from {@link OPERATION_IDS}: a mapped
 * type gives every operation a typed camelCase method and one constructor loop
 * binds them at runtime, so each operation name is written exactly once.
 */
import { appendQuery } from "./query";
import { resolveSameOrigin } from "./url";

/** Loose JSON object shape used for free-form payloads and responses. */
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

/** Configuration for {@link ServiceCatalogClient}. */
export interface ServiceCatalogClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class ServiceCatalogApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "ServiceCatalogApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://servicecatalog.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_TARGET_PREFIX = "AWS242ServiceCatalogService";

const RETRYABLE_STATUS = [429, 500, 502, 503, 504];

/** A key-value tag applied to a Service Catalog resource. */
export interface Tag {
  Key: string;
  Value: string;
}

/** One parameter passed to a provisioned product. */
export interface ProvisioningParameter {
  Key?: string;
  Value?: string;
}

/** Organization node a portfolio is shared with. */
export interface OrganizationNode {
  Type?: OrganizationNodeType;
  Value?: string;
}

/** Type of an organization node in a portfolio share. */
export type OrganizationNodeType = "ORGANIZATION" | "ORGANIZATIONAL_UNIT" | "ACCOUNT";

/** Access level filter applied to list operations. */
export interface AccessLevelFilter {
  Key?: "Account" | "Role" | "User";
  Value?: string;
}

/** Search filter used when listing record history. */
export interface ListRecordHistorySearchFilter {
  Key?: string;
  Value?: string;
}

/** TagOption key/value/active filters. */
export interface ListTagOptionsFilters {
  Key?: string;
  Value?: string;
  Active?: boolean;
}

/** Provisioning preferences for a stack set backed product. */
export interface ProvisioningPreferences {
  StackSetAccounts?: string[];
  StackSetRegions?: string[];
  StackSetFailureToleranceCount?: number;
  StackSetFailureTolerancePercentage?: number;
  StackSetMaxConcurrencyCount?: number;
  StackSetMaxConcurrencyPercentage?: number;
}

/** Provisioning preferences applied when updating a provisioned product. */
export interface UpdateProvisioningPreferences extends ProvisioningPreferences {
  StackSetOperationType?: "CREATE" | "UPDATE" | "DELETE";
}

/** A parameter used to update a provisioned product. */
export interface UpdateProvisioningParameter {
  Key?: string;
  Value?: string;
  UsePreviousValue?: boolean;
}

/** A self-service action association: action, product and artifact ids. */
export interface ServiceActionAssociation {
  ServiceActionId: string;
  ProductId: string;
  ProvisioningArtifactId: string;
}

/** Map of self-service action parameters to their values. */
export type ExecutionParameterMap = Record<string, string[]>;

/** Resource identifier used by the engine workflow result operations. */
export interface EngineWorkflowResourceIdentifier {
  UniqueTag?: { Key?: string; Value?: string };
}

/** Source connection of a product synced from a repository. */
export interface SourceConnection {
  Type?: "CODESTAR";
  ConnectionParameters?: JsonObject;
}

/** Shared response envelope: every operation returns a JSON object. */
export interface OperationOutput extends JsonObject {
  NextPageToken?: string;
  PageToken?: string;
}

/** Result of an operation whose OpenAPI response carries no body. */
export type EmptyResult = OperationOutput;

/** Request payload of an operation: a JSON object with operation-specific keys. */
export interface OperationRequest extends JsonObject {}

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = [
  "AcceptPortfolioShare",
  "AssociateBudgetWithResource",
  "AssociatePrincipalWithPortfolio",
  "AssociateProductWithPortfolio",
  "AssociateServiceActionWithProvisioningArtifact",
  "AssociateTagOptionWithResource",
  "BatchAssociateServiceActionWithProvisioningArtifact",
  "BatchDisassociateServiceActionFromProvisioningArtifact",
  "CopyProduct",
  "CreateConstraint",
  "CreatePortfolio",
  "CreatePortfolioShare",
  "CreateProduct",
  "CreateProvisionedProductPlan",
  "CreateProvisioningArtifact",
  "CreateServiceAction",
  "CreateTagOption",
  "DeleteConstraint",
  "DeletePortfolio",
  "DeletePortfolioShare",
  "DeleteProduct",
  "DeleteProvisionedProductPlan",
  "DeleteProvisioningArtifact",
  "DeleteServiceAction",
  "DeleteTagOption",
  "DescribeConstraint",
  "DescribeCopyProductStatus",
  "DescribePortfolio",
  "DescribePortfolioShareStatus",
  "DescribePortfolioShares",
  "DescribeProduct",
  "DescribeProductAsAdmin",
  "DescribeProductView",
  "DescribeProvisionedProduct",
  "DescribeProvisionedProductPlan",
  "DescribeProvisioningArtifact",
  "DescribeProvisioningParameters",
  "DescribeRecord",
  "DescribeServiceAction",
  "DescribeServiceActionExecutionParameters",
  "DescribeTagOption",
  "DisableAWSOrganizationsAccess",
  "DisassociateBudgetFromResource",
  "DisassociatePrincipalFromPortfolio",
  "DisassociateProductFromPortfolio",
  "DisassociateServiceActionFromProvisioningArtifact",
  "DisassociateTagOptionFromResource",
  "EnableAWSOrganizationsAccess",
  "ExecuteProvisionedProductPlan",
  "ExecuteProvisionedProductServiceAction",
  "GetAWSOrganizationsAccessStatus",
  "GetProvisionedProductOutputs",
  "ImportAsProvisionedProduct",
  "ListAcceptedPortfolioShares",
  "ListBudgetsForResource",
  "ListConstraintsForPortfolio",
  "ListLaunchPaths",
  "ListOrganizationPortfolioAccess",
  "ListPortfolioAccess",
  "ListPortfolios",
  "ListPortfoliosForProduct",
  "ListPrincipalsForPortfolio",
  "ListProvisionedProductPlans",
  "ListProvisioningArtifacts",
  "ListProvisioningArtifactsForServiceAction",
  "ListRecordHistory",
  "ListResourcesForTagOption",
  "ListServiceActions",
  "ListServiceActionsForProvisioningArtifact",
  "ListStackInstancesForProvisionedProduct",
  "ListTagOptions",
  "NotifyProvisionProductEngineWorkflowResult",
  "NotifyTerminateProvisionedProductEngineWorkflowResult",
  "NotifyUpdateProvisionedProductEngineWorkflowResult",
  "ProvisionProduct",
  "RejectPortfolioShare",
  "ScanProvisionedProducts",
  "SearchProducts",
  "SearchProductsAsAdmin",
  "SearchProvisionedProducts",
  "TerminateProvisionedProduct",
  "UpdateConstraint",
  "UpdatePortfolio",
  "UpdatePortfolioShare",
  "UpdateProduct",
  "UpdateProvisionedProduct",
  "UpdateProvisionedProductProperties",
  "UpdateProvisioningArtifact",
  "UpdateServiceAction",
  "UpdateTagOption",
] as const;

/** Identifier of one operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Path of one operation, including its `X-Amz-Target` selector. */
export function operationPath(operationId: OperationId): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: operationPath(operationId),
  operationId,
}));

/** Operations whose OpenAPI input document declares no fields. */
export type BodylessId =
  | "DisableAWSOrganizationsAccess"
  | "EnableAWSOrganizationsAccess"
  | "GetAWSOrganizationsAccessStatus";

const BODYLESS_IDS: readonly OperationId[] = [
  "DisableAWSOrganizationsAccess",
  "EnableAWSOrganizationsAccess",
  "GetAWSOrganizationsAccessStatus",
];

/** Typed method surface of {@link ServiceCatalogClient}, one method per operation. */
export type ClientMethods = {
  [Id in OperationId as Uncapitalize<Id>]: Id extends BodylessId
    ? (options?: RequestOptions) => Promise<OperationOutput>
    : (body?: OperationRequest, options?: RequestOptions) => Promise<OperationOutput>;
};

/** The client exposes every operation both as a typed method and via `call`. */
export interface ServiceCatalogClient extends ClientMethods {}

function parseBody(text: string): unknown {
  if (text.trim().length === 0) {
    return {};
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function errorCode(body: unknown): string | undefined {
  if (body !== null && typeof body === "object" && "__type" in body) {
    const raw = (body as Record<string, unknown>)["__type"];
    if (typeof raw === "string") {
      const at = raw.indexOf("#");
      return at < 0 ? raw : raw.slice(at + 1);
    }
  }
  return undefined;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  return Number.isFinite(seconds) && seconds > 0
    ? Math.min(seconds * 1000, 2000)
    : 50 * (attempt + 1);
}

/** Pagination fields that travel in the query string of an operation URL. */
function paginationQuery(body: OperationRequest | undefined): Record<string, string | number> {
  const query: Record<string, string | number> = {};
  const pageSize = body?.["PageSize"];
  const pageToken = body?.["PageToken"];
  if (typeof pageSize === "string" || typeof pageSize === "number") {
    query["PageSize"] = pageSize;
  }
  if (typeof pageToken === "string") {
    query["PageToken"] = pageToken;
  }
  return query;
}

/**
 * Client for AWS Service Catalog.
 *
 * Transport concerns (timeouts, abort signals, retry with exponential backoff)
 * live in `invoke`, so every operation method stays a thin typed wrapper.
 */
export class ServiceCatalogClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ServiceCatalogClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://servicecatalog.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      "Content-Type": "application/x-amz-json-1.1",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;

    const methods = this as unknown as Record<string, unknown>;
    for (const operationId of OPERATION_IDS) {
      const name = operationId.charAt(0).toLowerCase() + operationId.slice(1);
      methods[name] = BODYLESS_IDS.includes(operationId)
        ? (options?: RequestOptions): Promise<OperationOutput> =>
            this.invoke<OperationOutput>(operationId, {}, options)
        : (body?: OperationRequest, options?: RequestOptions): Promise<OperationOutput> =>
            this.invoke<OperationOutput>(operationId, body, options);
    }
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Path of one operation, including its `X-Amz-Target` selector. */
  operationPath(operationId: OperationId): string {
    return operationPath(operationId);
  }

  private async invoke<T extends OperationOutput>(
    operationId: OperationId,
    body: OperationRequest | undefined,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(appendQuery(operationPath(operationId), paginationQuery(body)));
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external !== undefined) {
        if (external.aborted) {
          controller.abort();
        }
        external.addEventListener("abort", onAbort);
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${SERVICE_TARGET_PREFIX}.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          external?.aborted !== true &&
          RETRYABLE_STATUS.includes(response.status) &&
          attempt < this.maxRetries;
        if (retryable) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new ServiceCatalogApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof ServiceCatalogApiError || external?.aborted === true) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, null));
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

  /** Invokes any operation by name; the generic escape hatch of this SDK. */
  call<T extends OperationOutput = OperationOutput>(
    operationId: OperationId,
    body: OperationRequest = {},
    options?: RequestOptions
  ): Promise<T> {
    return this.invoke<T>(operationId, body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: ServiceCatalogClientConfig = {}): ServiceCatalogClient {
  return new ServiceCatalogClient(config);
}
