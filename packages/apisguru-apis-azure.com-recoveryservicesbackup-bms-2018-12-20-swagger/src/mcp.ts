import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AADPropertiesResource,
  type ClientOptions,
  type CrrAccessTokenResource,
  type EmptyResponse,
  type JobResource,
  type JobResourceList,
  type OperationStatus,
  type ProtectedItemResourceList,
  type RecoveryPointResourceList,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the BMS CRR API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-recoveryservicesbackup-bms-2018-12-20-swagger";
const SERVER_VERSION = "0.0.1";

const REGION_BASE =
  "/Subscriptions/{subscriptionId}/providers/Microsoft.RecoveryServices/locations/{azureRegion}";
const VAULT_BASE =
  "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}";
const ITEM_BASE = `${VAULT_BASE}/backupFabrics/{fabricName}/protectionContainers/{containerName}/protectedItems/{protectedItemName}`;

const AAD_PATH = `${REGION_BASE}/backupAadProperties/default`;
const RESTORE_PATH = `${REGION_BASE}/backupCrossRegionRestore`;
const CRR_JOB_PATH = `${REGION_BASE}/backupCrrJob`;
const CRR_JOBS_PATH = `${REGION_BASE}/backupCrrJobs`;
const CRR_RESULTS_PATH = `${REGION_BASE}/backupCrrOperationResults/{operationId}`;
const CRR_STATUS_PATH = `${REGION_BASE}/backupCrrOperationsStatus/{operationId}`;
const RECOVERY_POINTS_PATH = `${ITEM_BASE}/recoveryPoints/`;
const ACCESS_TOKEN_PATH = `${ITEM_BASE}/recoveryPoints/{recoveryPointId}/accessToken`;
const PROTECTED_ITEMS_PATH = `${VAULT_BASE}/backupProtectedItems/`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client Api Version, e.g. 2018-12-20");

const subscriptionIdSchema = z.string().min(1).describe("The subscription Id");

const azureRegionSchema = z.string().min(1).describe("Azure region to hit Api, e.g. southeastasia");

const operationIdSchema = z
  .string()
  .min(1)
  .describe("Id of the cross region restore operation to poll");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group where the recovery services vault is present");

const vaultNameSchema = z.string().min(1).describe("The name of the recovery services vault");

const fabricNameSchema = z
  .string()
  .min(1)
  .describe("Fabric name associated with the backed up item, e.g. Azure");

const containerNameSchema = z
  .string()
  .min(1)
  .describe("Container name associated with the backed up item");

const protectedItemNameSchema = z
  .string()
  .min(1)
  .describe("Backed up item whose backup copies are to be fetched");

const recoveryPointIdSchema = z.string().min(1).describe("Recovery Point Id");

const filterSchema = z.string().optional().describe("OData filter options");

const skipTokenSchema = z.string().optional().describe("skipToken Filter");

const crrAccessTokenSchema = z
  .object({
    accessTokenString: z.string().optional(),
    backupManagementType: z.string().optional(),
    containerName: z.string().optional(),
    containerType: z.string().optional(),
    coordinatorServiceStampId: z.string().optional(),
    coordinatorServiceStampUri: z.string().optional(),
    datasourceContainerName: z.string().optional(),
    datasourceId: z.string().optional(),
    datasourceName: z.string().optional(),
    datasourceType: z.string().optional(),
    protectionServiceStampId: z.string().optional(),
    protectionServiceStampUri: z.string().optional(),
    recoveryPointId: z.string().optional(),
    recoveryPointTime: z.string().optional(),
    resourceGroupName: z.string().optional(),
    resourceId: z.string().optional(),
    resourceName: z.string().optional(),
    subscriptionId: z.string().optional(),
    tokenExtendedInformation: z.string().optional(),
  })
  .strict()
  .describe("Container level access token for cross region restore");

const restoreRequestSchema = z
  .object({
    objectType: z
      .string()
      .min(1)
      .describe("Discriminator of the concrete restore request, e.g. IaasVMRestoreRequest"),
  })
  .passthrough()
  .describe("Workload specific restore request payload");

const resourceEnvelopeShape = {
  eTag: z.string().optional(),
  id: z.string().optional(),
  location: z.string().optional(),
  name: z.string().optional(),
  tags: z.record(z.string()).optional(),
  type: z.string().optional(),
};

const crossRegionRestoreResourceSchema = z
  .object({
    ...resourceEnvelopeShape,
    properties: z
      .object({
        crossRegionRestoreAccessDetails: crrAccessTokenSchema.optional(),
        restoreRequest: restoreRequestSchema.optional(),
      })
      .strict()
      .optional()
      .describe("Cross region restore request payload"),
  })
  .strict()
  .describe("resource cross region restore request");

const regionParamsShape = {
  subscriptionId: subscriptionIdSchema,
  azureRegion: azureRegionSchema,
  apiVersion: apiVersionSchema,
};

const vaultParamsShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  vaultName: vaultNameSchema,
  apiVersion: apiVersionSchema,
};

const itemParamsShape = {
  ...vaultParamsShape,
  fabricName: fabricNameSchema,
  containerName: containerNameSchema,
  protectedItemName: protectedItemNameSchema,
};

const aadPropertiesSchema = z.object({ ...regionParamsShape }).strict();

const crossRegionRestoreSchema = z
  .object({
    ...regionParamsShape,
    body: crossRegionRestoreResourceSchema,
  })
  .strict();

const crrJobDetailsSchema = z
  .object({
    ...regionParamsShape,
    body: z
      .object(resourceEnvelopeShape)
      .strict()
      .optional()
      .describe("Resource id of the job whose details are requested"),
  })
  .strict();

const crrJobsListSchema = z
  .object({
    ...regionParamsShape,
    body: z
      .object(resourceEnvelopeShape)
      .strict()
      .optional()
      .describe("Filter and paging details for the CRR job list request"),
  })
  .strict();

const crrOperationResultsSchema = z
  .object({
    ...regionParamsShape,
    operationId: operationIdSchema,
  })
  .strict();

const crrOperationStatusSchema = crrOperationResultsSchema;

const recoveryPointsListSchema = z
  .object({
    ...itemParamsShape,
    filter: filterSchema,
  })
  .strict();

const accessTokenSchema = z
  .object({
    ...itemParamsShape,
    recoveryPointId: recoveryPointIdSchema,
  })
  .strict();

const protectedItemsListSchema = z
  .object({
    ...vaultParamsShape,
    filter: filterSchema,
    skipToken: skipTokenSchema,
  })
  .strict();

type AadPropertiesInput = z.infer<typeof aadPropertiesSchema>;
type CrossRegionRestoreInput = z.infer<typeof crossRegionRestoreSchema>;
type CrrJobDetailsInput = z.infer<typeof crrJobDetailsSchema>;
type CrrJobsListInput = z.infer<typeof crrJobsListSchema>;
type CrrOperationResultsInput = z.infer<typeof crrOperationResultsSchema>;
type CrrOperationStatusInput = z.infer<typeof crrOperationStatusSchema>;
type RecoveryPointsListInput = z.infer<typeof recoveryPointsListSchema>;
type AccessTokenInput = z.infer<typeof accessTokenSchema>;
type ProtectedItemsListInput = z.infer<typeof protectedItemsListSchema>;

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map(
      (issue) => `${issue.path.join(".") || "input"}: ${issue.message}`
    );
    return {
      content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }],
      isError: true,
    };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "aad_properties_get",
      description: `Fetches the AAD properties from the target region BCM stamp via GET ${AAD_PATH}.`,
      method: "GET",
      path: AAD_PATH,
      operationId: "AadProperties_Get",
      inputSchema: aadPropertiesSchema,
      handler: (input) =>
        run(
          aadPropertiesSchema,
          input,
          async (parsed: AadPropertiesInput): Promise<AADPropertiesResource> =>
            client.aadPropertiesGet({ ...parsed })
        ),
    },
    {
      name: "cross_region_restore_trigger",
      description: `Restores the specified backed up data in a different region with POST ${RESTORE_PATH}.`,
      method: "POST",
      path: RESTORE_PATH,
      operationId: "CrossRegionRestore_Trigger",
      inputSchema: crossRegionRestoreSchema,
      handler: (input) =>
        run(
          crossRegionRestoreSchema,
          input,
          async (parsed: CrossRegionRestoreInput): Promise<EmptyResponse> =>
            client.crossRegionRestoreTrigger({ ...parsed })
        ),
    },
    {
      name: "backup_crr_job_details_get",
      description: `Gets the cross region restore job details from the target region with POST ${CRR_JOB_PATH}.`,
      method: "POST",
      path: CRR_JOB_PATH,
      operationId: "BackupCrrJobDetails_Get",
      inputSchema: crrJobDetailsSchema,
      handler: (input) =>
        run(
          crrJobDetailsSchema,
          input,
          async (parsed: CrrJobDetailsInput): Promise<JobResource> =>
            client.backupCrrJobDetailsGet({ ...parsed })
        ),
    },
    {
      name: "backup_crr_jobs_list",
      description: `Gets the list of cross region restore jobs from the target region with POST ${CRR_JOBS_PATH}.`,
      method: "POST",
      path: CRR_JOBS_PATH,
      operationId: "BackupCrrJobs_List",
      inputSchema: crrJobsListSchema,
      handler: (input) =>
        run(
          crrJobsListSchema,
          input,
          async (parsed: CrrJobsListInput): Promise<JobResourceList> =>
            client.backupCrrJobsList({ ...parsed })
        ),
    },
    {
      name: "crr_operation_results_get",
      description: `Polls the result of a cross region restore operation with GET ${CRR_RESULTS_PATH}.`,
      method: "GET",
      path: CRR_RESULTS_PATH,
      operationId: "CrrOperationResults_Get",
      inputSchema: crrOperationResultsSchema,
      handler: (input) =>
        run(
          crrOperationResultsSchema,
          input,
          async (parsed: CrrOperationResultsInput): Promise<EmptyResponse> =>
            client.crrOperationResultsGet({ ...parsed })
        ),
    },
    {
      name: "crr_operation_status_get",
      description: `Polls the status of a cross region restore operation with GET ${CRR_STATUS_PATH}.`,
      method: "GET",
      path: CRR_STATUS_PATH,
      operationId: "CrrOperationStatus_Get",
      inputSchema: crrOperationStatusSchema,
      handler: (input) =>
        run(
          crrOperationStatusSchema,
          input,
          async (parsed: CrrOperationStatusInput): Promise<OperationStatus> =>
            client.crrOperationStatusGet({ ...parsed })
        ),
    },
    {
      name: "recovery_points_crr_list",
      description: `Lists the backup copies of a backed up item with GET ${RECOVERY_POINTS_PATH}.`,
      method: "GET",
      path: RECOVERY_POINTS_PATH,
      operationId: "RecoveryPointsCrr_List",
      inputSchema: recoveryPointsListSchema,
      handler: (input) =>
        run(
          recoveryPointsListSchema,
          input,
          async (parsed: RecoveryPointsListInput): Promise<RecoveryPointResourceList> =>
            client.recoveryPointsCrrList({ ...parsed })
        ),
    },
    {
      name: "recovery_points_get_access_token",
      description: `Returns the access token used between BMS and Protection service with POST ${ACCESS_TOKEN_PATH}.`,
      method: "POST",
      path: ACCESS_TOKEN_PATH,
      operationId: "RecoveryPoints_GetAccessToken",
      inputSchema: accessTokenSchema,
      handler: (input) =>
        run(
          accessTokenSchema,
          input,
          async (parsed: AccessTokenInput): Promise<CrrAccessTokenResource> =>
            client.recoveryPointsGetAccessToken({ ...parsed })
        ),
    },
    {
      name: "backup_protected_items_crr_list",
      description: `Provides a pageable list of all items backed up within a vault with GET ${PROTECTED_ITEMS_PATH}.`,
      method: "GET",
      path: PROTECTED_ITEMS_PATH,
      operationId: "BackupProtectedItemsCrr_List",
      inputSchema: protectedItemsListSchema,
      handler: (input) =>
        run(
          protectedItemsListSchema,
          input,
          async (parsed: ProtectedItemsListInput): Promise<ProtectedItemResourceList> =>
            client.backupProtectedItemsCrrList({ ...parsed })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
