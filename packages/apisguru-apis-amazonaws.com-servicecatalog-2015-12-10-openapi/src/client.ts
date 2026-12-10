/**
 * Zero-dependency TypeScript SDK for AWS Service Catalog (2015-12-10).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Service Catalog speaks the AWS JSON 1.1 protocol: every
 * operation is a POST to the service root carrying an `X-Amz-Target` header
 * that selects the operation, with the request payload as the JSON body.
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

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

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
  Type?: "ORGANIZATION" | "ORGANIZATIONAL_UNIT" | "ACCOUNT";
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

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

function paginationQuery(body: JsonObject | undefined): Record<string, string | number | undefined> {
  const query: Record<string, string | number | undefined> = {};
  if (body === undefined) {
    return query;
  }
  const pageSize = body["PageSize"];
  const pageToken = body["PageToken"];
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
 * live in one place so every endpoint method stays a thin typed wrapper.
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
    const path = appendQuery(this.operationPath(operationId), paginationQuery(body));
    const url = this.buildUrl(path);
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
        if (
          external?.aborted !== true &&
          RETRYABLE_STATUS.has(response.status) &&
          attempt < this.maxRetries
        ) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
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

  /** Invokes any operation by name; the generic escape hatch of this SDK. */
  call<T extends OperationOutput = OperationOutput>(
    operationId: OperationId,
    body: OperationRequest = {},
    options?: RequestOptions
  ): Promise<T> {
    return this.invoke<T>(operationId, body, options);
  }

  /** Accepts an offer to share the specified portfolio. */
  acceptPortfolioShare(body: OperationRequest, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("AcceptPortfolioShare", body, options);
  }

  /** Associates the specified budget with the specified resource. */
  associateBudgetWithResource(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("AssociateBudgetWithResource", body, options);
  }

  /** Associates the specified principal ARN with the specified portfolio. */
  associatePrincipalWithPortfolio(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("AssociatePrincipalWithPortfolio", body, options);
  }

  /** Associates the specified product with the specified portfolio. */
  associateProductWithPortfolio(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("AssociateProductWithPortfolio", body, options);
  }

  /** Associates a self-service action with a provisioning artifact. */
  associateServiceActionWithProvisioningArtifact(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>(
      "AssociateServiceActionWithProvisioningArtifact",
      body,
      options
    );
  }

  /** Associates the specified TagOption with the specified resource. */
  associateTagOptionWithResource(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("AssociateTagOptionWithResource", body, options);
  }

  /** Associates multiple self-service actions with provisioning artifacts. */
  batchAssociateServiceActionWithProvisioningArtifact(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.invoke<OperationOutput>(
      "BatchAssociateServiceActionWithProvisioningArtifact",
      body,
      options
    );
  }

  /** Disassociates a batch of self-service actions from a provisioning artifact. */
  batchDisassociateServiceActionFromProvisioningArtifact(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.invoke<OperationOutput>(
      "BatchDisassociateServiceActionFromProvisioningArtifact",
      body,
      options
    );
  }

  /** Copies the specified source product to a target or brand-new product. */
  copyProduct(body: OperationRequest, options?: RequestOptions): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("CopyProduct", body, options);
  }

  /** Creates a constraint. */
  createConstraint(body: OperationRequest, options?: RequestOptions): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("CreateConstraint", body, options);
  }

  /** Creates a portfolio. */
  createPortfolio(body: OperationRequest, options?: RequestOptions): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("CreatePortfolio", body, options);
  }

  /** Shares the specified portfolio with an account or organization node. */
  createPortfolioShare(body: OperationRequest, options?: RequestOptions): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("CreatePortfolioShare", body, options);
  }

  /** Creates a product. */
  createProduct(body: OperationRequest, options?: RequestOptions): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("CreateProduct", body, options);
  }

  /** Creates a plan for a provisioned product. */
  createProvisionedProductPlan(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("CreateProvisionedProductPlan", body, options);
  }

  /** Creates a provisioning artifact (product version) for a product. */
  createProvisioningArtifact(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("CreateProvisioningArtifact", body, options);
  }

  /** Creates a self-service action. */
  createServiceAction(body: OperationRequest, options?: RequestOptions): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("CreateServiceAction", body, options);
  }

  /** Creates a TagOption. */
  createTagOption(body: OperationRequest, options?: RequestOptions): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("CreateTagOption", body, options);
  }

  /** Deletes the specified constraint. */
  deleteConstraint(body: OperationRequest, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DeleteConstraint", body, options);
  }

  /** Deletes the specified portfolio. */
  deletePortfolio(body: OperationRequest, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DeletePortfolio", body, options);
  }

  /** Stops sharing the specified portfolio with an account or organization node. */
  deletePortfolioShare(body: OperationRequest, options?: RequestOptions): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("DeletePortfolioShare", body, options);
  }

  /** Deletes the specified product. */
  deleteProduct(body: OperationRequest, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DeleteProduct", body, options);
  }

  /** Deletes the specified plan. */
  deleteProvisionedProductPlan(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DeleteProvisionedProductPlan", body, options);
  }

  /** Deletes the specified provisioning artifact for a product. */
  deleteProvisioningArtifact(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DeleteProvisioningArtifact", body, options);
  }

  /** Deletes a self-service action. */
  deleteServiceAction(body: OperationRequest, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DeleteServiceAction", body, options);
  }

  /** Deletes the specified TagOption. */
  deleteTagOption(body: OperationRequest, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DeleteTagOption", body, options);
  }

  /** Gets information about the specified constraint. */
  describeConstraint(body: OperationRequest, options?: RequestOptions): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("DescribeConstraint", body, options);
  }

  /** Gets the status of the specified copy product operation. */
  describeCopyProductStatus(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("DescribeCopyProductStatus", body, options);
  }

  /** Gets information about the specified portfolio. */
  describePortfolio(body: OperationRequest, options?: RequestOptions): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("DescribePortfolio", body, options);
  }

  /** Gets the status of the specified portfolio share operation. */
  describePortfolioShareStatus(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("DescribePortfolioShareStatus", body, options);
  }

  /** Returns a summary of each portfolio share created for a portfolio. */
  describePortfolioShares(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("DescribePortfolioShares", body, options);
  }

  /** Gets information about the specified product. */
  describeProduct(body: OperationRequest, options?: RequestOptions): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("DescribeProduct", body, options);
  }

  /** Gets information about the specified product with administrator access. */
  describeProductAsAdmin(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("DescribeProductAsAdmin", body, options);
  }

  /** Gets information about the specified product view. */
  describeProductView(body: OperationRequest, options?: RequestOptions): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("DescribeProductView", body, options);
  }

  /** Gets information about the specified provisioned product. */
  describeProvisionedProduct(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("DescribeProvisionedProduct", body, options);
  }

  /** Gets information about the resource changes for the specified plan. */
  describeProvisionedProductPlan(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("DescribeProvisionedProductPlan", body, options);
  }

  /** Gets information about a provisioning artifact for a product. */
  describeProvisioningArtifact(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("DescribeProvisioningArtifact", body, options);
  }

  /** Gets the configuration required to provision a product. */
  describeProvisioningParameters(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("DescribeProvisioningParameters", body, options);
  }

  /** Gets information about the specified request operation. */
  describeRecord(body: OperationRequest, options?: RequestOptions): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("DescribeRecord", body, options);
  }

  /** Describes a self-service action. */
  describeServiceAction(body: OperationRequest, options?: RequestOptions): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("DescribeServiceAction", body, options);
  }

  /** Finds the default parameters for a self-service action on a provisioned product. */
  describeServiceActionExecutionParameters(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.invoke<OperationOutput>(
      "DescribeServiceActionExecutionParameters",
      body,
      options
    );
  }

  /** Gets information about the specified TagOption. */
  describeTagOption(body: OperationRequest, options?: RequestOptions): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("DescribeTagOption", body, options);
  }

  /** Disables portfolio sharing through the Organizations service. */
  disableAWSOrganizationsAccess(options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DisableAWSOrganizationsAccess", {}, options);
  }

  /** Disassociates the specified budget from the specified resource. */
  disassociateBudgetFromResource(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DisassociateBudgetFromResource", body, options);
  }

  /** Disassociates a previously associated principal ARN from a portfolio. */
  disassociatePrincipalFromPortfolio(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DisassociatePrincipalFromPortfolio", body, options);
  }

  /** Disassociates the specified product from the specified portfolio. */
  disassociateProductFromPortfolio(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DisassociateProductFromPortfolio", body, options);
  }

  /** Disassociates a self-service action from a provisioning artifact. */
  disassociateServiceActionFromProvisioningArtifact(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>(
      "DisassociateServiceActionFromProvisioningArtifact",
      body,
      options
    );
  }

  /** Disassociates the specified TagOption from the specified resource. */
  disassociateTagOptionFromResource(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DisassociateTagOptionFromResource", body, options);
  }

  /** Enables portfolio sharing through the Organizations service. */
  enableAWSOrganizationsAccess(options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("EnableAWSOrganizationsAccess", {}, options);
  }

  /** Provisions or modifies a product based on the changes of a plan. */
  executeProvisionedProductPlan(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("ExecuteProvisionedProductPlan", body, options);
  }

  /** Executes a self-service action against a provisioned product. */
  executeProvisionedProductServiceAction(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("ExecuteProvisionedProductServiceAction", body, options);
  }

  /** Gets the access status of the Organizations portfolio share feature. */
  getAWSOrganizationsAccessStatus(options?: RequestOptions): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("GetAWSOrganizationsAccessStatus", {}, options);
  }

  /** Returns the output key/value pairs of a provisioned product. */
  getProvisionedProductOutputs(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("GetProvisionedProductOutputs", body, options);
  }

  /** Imports a resource as a provisioned product. */
  importAsProvisionedProduct(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("ImportAsProvisionedProduct", body, options);
  }

  /** Lists imported portfolios that were accepted by this account. */
  listAcceptedPortfolioShares(
    body: OperationRequest = {},
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("ListAcceptedPortfolioShares", body, options);
  }

  /** Lists all budgets associated with the specified resource. */
  listBudgetsForResource(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("ListBudgetsForResource", body, options);
  }

  /** Lists the constraints for the specified portfolio and product. */
  listConstraintsForPortfolio(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("ListConstraintsForPortfolio", body, options);
  }

  /** Lists the paths to the specified product. */
  listLaunchPaths(body: OperationRequest, options?: RequestOptions): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("ListLaunchPaths", body, options);
  }

  /** Lists the organization nodes that have access to the specified portfolio. */
  listOrganizationPortfolioAccess(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("ListOrganizationPortfolioAccess", body, options);
  }

  /** Lists the account IDs that have access to the specified portfolio. */
  listPortfolioAccess(body: OperationRequest, options?: RequestOptions): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("ListPortfolioAccess", body, options);
  }

  /** Lists all portfolios in the catalog. */
  listPortfolios(
    body: OperationRequest = {},
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("ListPortfolios", body, options);
  }

  /** Lists all portfolios the specified product is associated with. */
  listPortfoliosForProduct(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("ListPortfoliosForProduct", body, options);
  }

  /** Lists all principals associated with the specified portfolio. */
  listPrincipalsForPortfolio(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("ListPrincipalsForPortfolio", body, options);
  }

  /** Lists the plans for a provisioned product or all plans the user can see. */
  listProvisionedProductPlans(
    body: OperationRequest = {},
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("ListProvisionedProductPlans", body, options);
  }

  /** Lists all provisioning artifacts for the specified product. */
  listProvisioningArtifacts(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("ListProvisioningArtifacts", body, options);
  }

  /** Lists all provisioning artifacts for the specified self-service action. */
  listProvisioningArtifactsForServiceAction(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("ListProvisioningArtifactsForServiceAction", body, options);
  }

  /** Lists the specified requests or all performed requests. */
  listRecordHistory(
    body: OperationRequest = {},
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("ListRecordHistory", body, options);
  }

  /** Lists the resources associated with the specified TagOption. */
  listResourcesForTagOption(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("ListResourcesForTagOption", body, options);
  }

  /** Lists all self-service actions. */
  listServiceActions(
    body: OperationRequest = {},
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("ListServiceActions", body, options);
  }

  /** Lists self-service actions associated with a product and artifact. */
  listServiceActionsForProvisioningArtifact(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.invoke<OperationOutput>(
      "ListServiceActionsForProvisioningArtifact",
      body,
      options
    );
  }

  /** Lists stack instances associated with a `CFN_STACKSET` provisioned product. */
  listStackInstancesForProvisionedProduct(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("ListStackInstancesForProvisionedProduct", body, options);
  }

  /** Lists the specified TagOptions or all TagOptions. */
  listTagOptions(
    body: OperationRequest = {},
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("ListTagOptions", body, options);
  }

  /** Notifies the result of a provisioning engine execution. */
  notifyProvisionProductEngineWorkflowResult(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>(
      "NotifyProvisionProductEngineWorkflowResult",
      body,
      options
    );
  }

  /** Notifies the result of a terminate engine execution. */
  notifyTerminateProvisionedProductEngineWorkflowResult(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>(
      "NotifyTerminateProvisionedProductEngineWorkflowResult",
      body,
      options
    );
  }

  /** Notifies the result of an update engine execution. */
  notifyUpdateProvisionedProductEngineWorkflowResult(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>(
      "NotifyUpdateProvisionedProductEngineWorkflowResult",
      body,
      options
    );
  }

  /** Provisions the specified product. */
  provisionProduct(body: OperationRequest, options?: RequestOptions): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("ProvisionProduct", body, options);
  }

  /** Rejects an offer to share the specified portfolio. */
  rejectPortfolioShare(body: OperationRequest, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("RejectPortfolioShare", body, options);
  }

  /** Lists the provisioned products that are available (not terminated). */
  scanProvisionedProducts(
    body: OperationRequest = {},
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("ScanProvisionedProducts", body, options);
  }

  /** Gets information about the products the caller has access to. */
  searchProducts(
    body: OperationRequest = {},
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("SearchProducts", body, options);
  }

  /** Gets information about the products for a portfolio or all products. */
  searchProductsAsAdmin(
    body: OperationRequest = {},
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("SearchProductsAsAdmin", body, options);
  }

  /** Gets information about provisioned products matching the given criteria. */
  searchProvisionedProducts(
    body: OperationRequest = {},
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("SearchProvisionedProducts", body, options);
  }

  /** Terminates the specified provisioned product. */
  terminateProvisionedProduct(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("TerminateProvisionedProduct", body, options);
  }

  /** Updates the specified constraint. */
  updateConstraint(body: OperationRequest, options?: RequestOptions): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("UpdateConstraint", body, options);
  }

  /** Updates the specified portfolio. */
  updatePortfolio(body: OperationRequest, options?: RequestOptions): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("UpdatePortfolio", body, options);
  }

  /** Updates an existing portfolio share. */
  updatePortfolioShare(body: OperationRequest, options?: RequestOptions): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("UpdatePortfolioShare", body, options);
  }

  /** Updates the specified product. */
  updateProduct(body: OperationRequest, options?: RequestOptions): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("UpdateProduct", body, options);
  }

  /** Requests updates to the configuration of a provisioned product. */
  updateProvisionedProduct(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("UpdateProvisionedProduct", body, options);
  }

  /** Requests updates to the properties of a provisioned product. */
  updateProvisionedProductProperties(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("UpdateProvisionedProductProperties", body, options);
  }

  /** Updates the specified provisioning artifact for a product. */
  updateProvisioningArtifact(
    body: OperationRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("UpdateProvisioningArtifact", body, options);
  }

  /** Updates a self-service action. */
  updateServiceAction(body: OperationRequest, options?: RequestOptions): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("UpdateServiceAction", body, options);
  }

  /** Updates the specified TagOption. */
  updateTagOption(body: OperationRequest, options?: RequestOptions): Promise<OperationOutput> {
    return this.invoke<OperationOutput>("UpdateTagOption", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: ServiceCatalogClientConfig = {}): ServiceCatalogClient {
  return new ServiceCatalogClient(config);
}
