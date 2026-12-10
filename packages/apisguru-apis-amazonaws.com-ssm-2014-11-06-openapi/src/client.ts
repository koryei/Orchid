/**
 * Zero-dependency TypeScript SDK for Amazon Simple Systems Manager (SSM),
 * API version 2014-11-06.
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. SSM speaks
 * the AWS JSON 1.1 protocol: every operation is an HTTP POST whose action is
 * named by the `X-Amz-Target` header. Shared transport, retry and URL-safety
 * helpers live in the @factory/core workspace package.
 */
import {
  backoffDelay,
  isRetryableStatus,
  parseJsonOrText,
  resolveSameOrigin,
  sleep,
  type OperationMethods,
  type OperationRequestOptions,
} from "../../core/src/index";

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
export type RequestOptions = OperationRequestOptions;

/** Configuration for {@link SsmClient}. */
export interface SsmClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response from SSM. */
export class SsmApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "SsmApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const JSON_CONTENT_TYPE = "application/x-amz-json-1.1";
export const TARGET_PREFIX = "AmazonSSM";

/** Builds the regional SSM endpoint URL. */
export function regionEndpoint(region: string = DEFAULT_REGION): string {
  return `https://ssm.${region}.amazonaws.com`;
}

export const DEFAULT_BASE_URL = regionEndpoint();

/** Operation ids in OpenAPI document order. */
export const OPERATION_IDS = [
  "AddTagsToResource", "AssociateOpsItemRelatedItem", "CancelCommand", "CancelMaintenanceWindowExecution",
  "CreateActivation", "CreateAssociation", "CreateAssociationBatch", "CreateDocument",
  "CreateMaintenanceWindow", "CreateOpsItem", "CreateOpsMetadata", "CreatePatchBaseline",
  "CreateResourceDataSync", "DeleteActivation", "DeleteAssociation", "DeleteDocument",
  "DeleteInventory", "DeleteMaintenanceWindow", "DeleteOpsMetadata", "DeleteParameter",
  "DeleteParameters", "DeletePatchBaseline", "DeleteResourceDataSync", "DeleteResourcePolicy",
  "DeregisterManagedInstance", "DeregisterPatchBaselineForPatchGroup", "DeregisterTargetFromMaintenanceWindow",
  "DeregisterTaskFromMaintenanceWindow", "DescribeActivations", "DescribeAssociation",
  "DescribeAssociationExecutionTargets", "DescribeAssociationExecutions", "DescribeAutomationExecutions",
  "DescribeAutomationStepExecutions", "DescribeAvailablePatches", "DescribeDocument",
  "DescribeDocumentPermission", "DescribeEffectiveInstanceAssociations", "DescribeEffectivePatchesForPatchBaseline",
  "DescribeInstanceAssociationsStatus", "DescribeInstanceInformation", "DescribeInstancePatchStates",
  "DescribeInstancePatchStatesForPatchGroup", "DescribeInstancePatches", "DescribeInventoryDeletions",
  "DescribeMaintenanceWindowExecutionTaskInvocations", "DescribeMaintenanceWindowExecutionTasks",
  "DescribeMaintenanceWindowExecutions", "DescribeMaintenanceWindowSchedule", "DescribeMaintenanceWindowTargets",
  "DescribeMaintenanceWindowTasks", "DescribeMaintenanceWindows", "DescribeMaintenanceWindowsForTarget",
  "DescribeOpsItems", "DescribeParameters", "DescribePatchBaselines", "DescribePatchGroupState",
  "DescribePatchGroups", "DescribePatchProperties", "DescribeSessions", "DisassociateOpsItemRelatedItem",
  "GetAutomationExecution", "GetCalendarState", "GetCommandInvocation", "GetConnectionStatus",
  "GetDefaultPatchBaseline", "GetDeployablePatchSnapshotForInstance", "GetDocument", "GetInventory",
  "GetInventorySchema", "GetMaintenanceWindow", "GetMaintenanceWindowExecution", "GetMaintenanceWindowExecutionTask",
  "GetMaintenanceWindowExecutionTaskInvocation", "GetMaintenanceWindowTask", "GetOpsItem", "GetOpsMetadata",
  "GetOpsSummary", "GetParameter", "GetParameterHistory", "GetParameters",
  "GetParametersByPath", "GetPatchBaseline", "GetPatchBaselineForPatchGroup", "GetResourcePolicies",
  "GetServiceSetting", "LabelParameterVersion", "ListAssociationVersions", "ListAssociations",
  "ListCommandInvocations", "ListCommands", "ListComplianceItems", "ListComplianceSummaries",
  "ListDocumentMetadataHistory", "ListDocumentVersions", "ListDocuments", "ListInventoryEntries",
  "ListOpsItemEvents", "ListOpsItemRelatedItems", "ListOpsMetadata", "ListResourceComplianceSummaries",
  "ListResourceDataSync", "ListTagsForResource", "ModifyDocumentPermission", "PutComplianceItems",
  "PutInventory", "PutParameter", "PutResourcePolicy", "RegisterDefaultPatchBaseline",
  "RegisterPatchBaselineForPatchGroup", "RegisterTargetWithMaintenanceWindow", "RegisterTaskWithMaintenanceWindow",
  "RemoveTagsFromResource", "ResetServiceSetting", "ResumeSession", "SendAutomationSignal",
  "SendCommand", "StartAssociationsOnce", "StartAutomationExecution", "StartChangeRequestExecution",
  "StartSession", "StopAutomationExecution", "TerminateSession", "UnlabelParameterVersion",
  "UpdateAssociation", "UpdateAssociationStatus", "UpdateDocument", "UpdateDocumentDefaultVersion",
  "UpdateDocumentMetadata", "UpdateMaintenanceWindow", "UpdateMaintenanceWindowTarget", "UpdateMaintenanceWindowTask",
  "UpdateManagedInstanceRole", "UpdateOpsItem", "UpdateOpsMetadata", "UpdatePatchBaseline",
  "UpdateResourceDataSync", "UpdateServiceSetting",
] as const;

/** An operation id supported by this SDK. */
export type SsmOperation = (typeof OPERATION_IDS)[number];

/** Returns the OpenAPI path for an operation id. */
export function targetPath(operationId: string): string {
  return `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: ReadonlyArray<EndpointSpec> = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: targetPath(operationId),
  operationId,
}));

export type SdkEndpoint = EndpointSpec;

/** One camel-cased SDK method per SSM operation, all sharing one transport. */
export interface SsmClient extends OperationMethods<SsmOperation> {}

/**
 * Client for the Amazon Simple Systems Manager API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class SsmClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: SsmClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? regionEndpoint(region)).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /**
   * Invokes any SSM operation by id with an already-shaped JSON body.
   *
   * This is the single transport entry point; every per-operation method is a
   * thin typed wrapper around it.
   */
  async invoke<T = JsonObject>(
    operationId: SsmOperation,
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(targetPath(operationId));
    const payload = JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("Content-Type", JSON_CONTENT_TYPE);
        headers.set("X-Amz-Target", `${TARGET_PREFIX}.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseJsonOrText(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (isRetryableStatus(response.status) && attempt < this.maxRetries) {
          await sleep(backoffDelay(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new SsmApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof SsmApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffDelay(attempt, 50, null));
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
}

const METHODS = SsmClient.prototype as unknown as Record<string, unknown>;
for (const operationId of OPERATION_IDS) {
  const methodName = operationId.charAt(0).toLowerCase() + operationId.slice(1);
  METHODS[methodName] = function (
    this: SsmClient,
    input: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke(operationId, input, options);
  };
}

/** Creates a client with the given configuration. */
export function createClient(config: SsmClientConfig = {}): SsmClient {
  return new SsmClient(config);
}
