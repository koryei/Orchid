import { z } from "zod";
import {
  ApiError,
  BackupManagementClient,
  type AcceptedResult,
  type BackupManagementUsageList,
  type BackupResourceConfig,
  type BackupResourceVaultConfig,
  type OperationResultInfoBase,
  type OperationStatus,
  type ProtectedItem,
  type ProtectionContainer,
  type ProtectionPolicy,
  type RecoveryPoint,
  type Resource,
  type ResourceOf,
  type TokenInformation,
} from "./client";
import { MAX_VALUE_LENGTH, redact, safeInput, safeSegment } from "./security";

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

/** Semantic MCP server exposing every operation of the backup management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-recoveryservicesbackup-backupmanagement-2016-12-01-swagger";
const SERVER_VERSION = "0.0.1";

const VAULT =
  "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}";
const CONTAINER = `${VAULT}/backupFabrics/{fabricName}/protectionContainers/{containerName}`;
const ITEM = `${CONTAINER}/protectedItems/{protectedItemName}`;
const POINT = `${ITEM}/recoveryPoints/{recoveryPointId}`;

/** Longest accepted string in a tool input. */
const MAX_PARAM = MAX_VALUE_LENGTH;

/** Longest accepted tag map. */
const MAX_TAGS = 256;

/** Header/CRLF control characters. */
const CONTROL = /[\u0000-\u0008\u000a-\u001f\u007f]/;

const isSegment = (value: string): boolean => {
  try {
    safeSegment("param", value);
    return true;
  } catch {
    return false;
  }
};

const pathParam = (description: string) =>
  z
    .string()
    .min(1)
    .max(MAX_PARAM, "Value too long")
    .refine(isSegment, "Path parameter must be a single segment without traversal")
    .describe(description);

const queryParam = (description: string) =>
  z
    .string()
    .max(MAX_PARAM, "Value too long")
    .refine((value) => !CONTROL.test(value), "Control characters rejected")
    .describe(description);

const subscriptionId = pathParam("The subscription Id.");
const resourceGroupName = pathParam("Resource group of the Recovery Services vault.");
const vaultName = pathParam("The name of the Recovery Services vault.");
const fabricName = pathParam("Fabric name.");
const containerName = pathParam("Container name.");
const protectedItemName = pathParam("Backed up item name.");
const recoveryPointId = pathParam("Recovery point ID.");
const operationId = pathParam("Operation ID.");
const policyName = pathParam("Backup policy name.");
const jobName = pathParam("Job name.");
const backupEngineName = pathParam("Name of the backup management server.");
const filter = queryParam("OData filter options.").optional();
const skipToken = queryParam("skipToken filter.").optional();

const vaultIn = { subscriptionId, resourceGroupName, vaultName };

const vaultSchema = z.object(vaultIn).strict();
const listVaultSchema = z.object({ ...vaultIn, filter, skipToken }).strict();
const filterVaultSchema = z.object({ ...vaultIn, filter }).strict();
const fabricSchema = z.object({ ...vaultIn, fabricName }).strict();
const containerSchema = z.object({ ...vaultIn, fabricName, containerName }).strict();
const containerOpSchema = z.object({ ...vaultIn, fabricName, containerName, operationId }).strict();
const itemSchema = z.object({ ...vaultIn, fabricName, containerName, protectedItemName }).strict();
const itemFilterSchema = z.object({ ...vaultIn, fabricName, containerName, protectedItemName, filter }).strict();
const itemOpSchema = z.object({ ...vaultIn, fabricName, containerName, protectedItemName, operationId }).strict();
const pointSchema = z
  .object({ ...vaultIn, fabricName, containerName, protectedItemName, recoveryPointId })
  .strict();
const operationSchema = z.object({ ...vaultIn, operationId }).strict();
const policySchema = z.object({ ...vaultIn, policyName }).strict();
const policyOpSchema = z.object({ ...vaultIn, policyName, operationId }).strict();
const engineSchema = z.object({ ...vaultIn, backupEngineName, filter, skipToken }).strict();
const jobSchema = z.object({ ...vaultIn, jobName }).strict();
const jobOpSchema = z.object({ ...vaultIn, jobName, operationId }).strict();

const resourceSchema = z
  .object({
    eTag: queryParam("Entity tag.").optional(),
    id: queryParam("Resource id.").optional(),
    location: queryParam("Resource location.").optional(),
    name: queryParam("Resource name.").optional(),
    tags: z
      .record(queryParam("Tag value."))
      .refine((tags) => Object.keys(tags).length <= MAX_TAGS, "Too many tag entries")
      .optional(),
    type: queryParam("Resource type.").optional(),
  })
  .strict();

function envelope<Props extends z.ZodTypeAny>(properties: Props) {
  return resourceSchema.extend({ properties: properties.optional() }).strict();
}

const protectedItemBodySchema = envelope(
  z
    .object({
      backupManagementType: queryParam("Backup management type.").optional(),
      containerName: queryParam("Container name.").optional(),
      lastRecoveryPoint: queryParam("Last recovery point.").optional(),
      policyId: queryParam("Policy id.").optional(),
      protectedItemType: queryParam("Protected item type.").optional(),
      sourceResourceId: queryParam("Source resource id.").optional(),
      workloadType: queryParam("Workload type.").optional(),
    })
    .strict()
);

const backupRequestBodySchema = envelope(
  z.object({ objectType: queryParam("Workload-specific request discriminator.").pipe(z.string().min(1)) }).strict()
);

const ilrRequestBodySchema = envelope(
  z.object({ objectType: queryParam("Workload-specific ILR discriminator.").pipe(z.string().min(1)) }).strict()
);

const restoreRequestBodySchema = envelope(
  z.object({ objectType: queryParam("Workload-specific restore discriminator.").pipe(z.string().min(1)) }).strict()
);

const protectionPolicyBodySchema = envelope(
  z
    .object({
      backupManagementType: queryParam("Backup management type.").pipe(z.string().min(1)),
      protectedItemsCount: z.number().int().min(0).optional(),
    })
    .strict()
);

const vaultConfigBodySchema = envelope(
  z
    .object({
      enhancedSecurityState: queryParam("Enhanced security state.").optional(),
      storageType: queryParam("Storage type.").optional(),
      storageTypeState: queryParam("Storage type state.").optional(),
    })
    .strict()
);

const itemBodySchema = itemSchema.extend({ body: protectedItemBodySchema }).strict();
const backupBodySchema = itemSchema.extend({ body: backupRequestBodySchema }).strict();
const ilrBodySchema = pointSchema.extend({ body: ilrRequestBodySchema }).strict();
const restoreBodySchema = pointSchema.extend({ body: restoreRequestBodySchema }).strict();
const policyBodySchema = policySchema.extend({ body: protectionPolicyBodySchema }).strict();
const vaultConfigBodyFullSchema = vaultSchema.extend({ body: vaultConfigBodySchema }).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = redact(error instanceof Error ? error.message : "Unknown error");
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
  try {
    safeInput(input);
  } catch (error) {
    return errorResult(error);
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  const data: z.infer<Schema> = parsed.data;
  try {
    return textResult(await execute(data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: BackupManagementClient): readonly McpTool[] {
  return [
    {
      name: "backupEngines_list",
      description: "Lists backup management servers registered to a Recovery Services vault.",
      method: "GET",
      path: `${VAULT}/backupEngines`,
      operationId: "BackupEngines_List",
      inputSchema: listVaultSchema,
      handler: (input) => run(listVaultSchema, input, async (parsed) => client.backupEnginesList(parsed)),
    },
    {
      name: "backupEngines_get",
      description: "Returns one backup management server registered to a Recovery Services vault.",
      method: "GET",
      path: `${VAULT}/backupEngines/{backupEngineName}`,
      operationId: "BackupEngines_Get",
      inputSchema: engineSchema,
      handler: (input) => run(engineSchema, input, async (parsed) => client.backupEnginesGet(parsed)),
    },
    {
      name: "protectionContainerRefreshOperationResults_get",
      description: "Provides the result of the refresh operation triggered by BeginRefresh.",
      method: "GET",
      path: `${VAULT}/backupFabrics/{fabricName}/operationResults/{operationId}`,
      operationId: "ProtectionContainerRefreshOperationResults_Get",
      inputSchema: z.object({ ...vaultIn, fabricName, operationId }).strict(),
      handler: (input) =>
        run(
          z.object({ ...vaultIn, fabricName, operationId }).strict(),
          input,
          async (parsed): Promise<AcceptedResult> => client.protectionContainerRefreshOperationResultsGet(parsed)
        ),
    },
    {
      name: "protectionContainers_get",
      description: "Gets details of a specific container registered to the vault.",
      method: "GET",
      path: `${VAULT}/backupFabrics/{fabricName}/protectionContainers/{containerName}`,
      operationId: "ProtectionContainers_Get",
      inputSchema: containerSchema,
      handler: (input) =>
        run(
          containerSchema,
          input,
          async (parsed): Promise<ResourceOf<ProtectionContainer>> => client.protectionContainersGet(parsed)
        ),
    },
    {
      name: "protectionContainerOperationResults_get",
      description: "Fetches the result of any operation on the container.",
      method: "GET",
      path: `${CONTAINER}/operationResults/{operationId}`,
      operationId: "ProtectionContainerOperationResults_Get",
      inputSchema: containerOpSchema,
      handler: (input) =>
        run(
          containerOpSchema,
          input,
          async (parsed): Promise<ResourceOf<ProtectionContainer>> =>
            client.protectionContainerOperationResultsGet(parsed)
        ),
    },
    {
      name: "protectedItems_delete",
      description: "Disables backup of an item within a container (asynchronous).",
      method: "DELETE",
      path: ITEM,
      operationId: "ProtectedItems_Delete",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<AcceptedResult> => client.protectedItemsDelete(parsed)),
    },
    {
      name: "protectedItems_get",
      description: "Provides details of a backed up item (asynchronous).",
      method: "GET",
      path: ITEM,
      operationId: "ProtectedItems_Get",
      inputSchema: itemFilterSchema,
      handler: (input) =>
        run(
          itemFilterSchema,
          input,
          async (parsed): Promise<ResourceOf<ProtectedItem>> => client.protectedItemsGet(parsed)
        ),
    },
    {
      name: "protectedItems_createOrUpdate",
      description: "Enables backup of an item or modifies its backup policy (asynchronous).",
      method: "PUT",
      path: ITEM,
      operationId: "ProtectedItems_CreateOrUpdate",
      inputSchema: itemBodySchema,
      handler: (input) =>
        run(
          itemBodySchema,
          input,
          async (parsed): Promise<AcceptedResult> => client.protectedItemsCreateOrUpdate(parsed, parsed.body)
        ),
    },
    {
      name: "backups_trigger",
      description: "Triggers backup for the specified backed up item (asynchronous).",
      method: "POST",
      path: `${ITEM}/backup`,
      operationId: "Backups_Trigger",
      inputSchema: backupBodySchema,
      handler: (input) =>
        run(
          backupBodySchema,
          input,
          async (parsed): Promise<AcceptedResult> => client.backupsTrigger(parsed, parsed.body)
        ),
    },
    {
      name: "protectedItemOperationResults_get",
      description: "Fetches the result of any operation on the backup item.",
      method: "GET",
      path: `${ITEM}/operationResults/{operationId}`,
      operationId: "ProtectedItemOperationResults_Get",
      inputSchema: itemOpSchema,
      handler: (input) =>
        run(
          itemOpSchema,
          input,
          async (parsed): Promise<ResourceOf<ProtectedItem>> => client.protectedItemOperationResultsGet(parsed)
        ),
    },
    {
      name: "protectedItemOperationStatuses_get",
      description: "Fetches the status of an operation on the backup item.",
      method: "GET",
      path: `${ITEM}/operationsStatus/{operationId}`,
      operationId: "ProtectedItemOperationStatuses_Get",
      inputSchema: itemOpSchema,
      handler: (input) =>
        run(
          itemOpSchema,
          input,
          async (parsed): Promise<OperationStatus> => client.protectedItemOperationStatusesGet(parsed)
        ),
    },
    {
      name: "recoveryPoints_list",
      description: "Lists the backup copies for the backed up item.",
      method: "GET",
      path: `${ITEM}/recoveryPoints`,
      operationId: "RecoveryPoints_List",
      inputSchema: itemFilterSchema,
      handler: (input) =>
        run(
          itemFilterSchema,
          input,
          async (parsed): Promise<{ readonly value?: readonly ResourceOf<RecoveryPoint>[] }> =>
            client.recoveryPointsList(parsed)
        ),
    },
    {
      name: "recoveryPoints_get",
      description: "Provides information of the backed up data identified by recovery point ID.",
      method: "GET",
      path: POINT,
      operationId: "RecoveryPoints_Get",
      inputSchema: pointSchema,
      handler: (input) =>
        run(pointSchema, input, async (parsed): Promise<ResourceOf<RecoveryPoint>> => client.recoveryPointsGet(parsed)),
    },
    {
      name: "itemLevelRecoveryConnections_provision",
      description: "Provisions a script that invokes an iSCSI connection to the backup data.",
      method: "POST",
      path: `${POINT}/provisionInstantItemRecovery`,
      operationId: "ItemLevelRecoveryConnections_Provision",
      inputSchema: ilrBodySchema,
      handler: (input) =>
        run(
          ilrBodySchema,
          input,
          async (parsed): Promise<AcceptedResult> => client.itemLevelRecoveryConnectionsProvision(parsed, parsed.body)
        ),
    },
    {
      name: "restores_trigger",
      description: "Restores the specified backed up data (asynchronous).",
      method: "POST",
      path: `${POINT}/restore`,
      operationId: "Restores_Trigger",
      inputSchema: restoreBodySchema,
      handler: (input) =>
        run(
          restoreBodySchema,
          input,
          async (parsed): Promise<AcceptedResult> => client.restoresTrigger(parsed, parsed.body)
        ),
    },
    {
      name: "itemLevelRecoveryConnections_revoke",
      description: "Revokes an iSCSI connection used to download a restore script.",
      method: "POST",
      path: `${POINT}/revokeInstantItemRecovery`,
      operationId: "ItemLevelRecoveryConnections_Revoke",
      inputSchema: pointSchema,
      handler: (input) =>
        run(pointSchema, input, async (parsed): Promise<AcceptedResult> => client.itemLevelRecoveryConnectionsRevoke(parsed)),
    },
    {
      name: "protectionContainers_refresh",
      description: "Discovers all containers in the subscription that can be backed up to the vault.",
      method: "POST",
      path: `${VAULT}/backupFabrics/{fabricName}/refreshContainers`,
      operationId: "ProtectionContainers_Refresh",
      inputSchema: fabricSchema,
      handler: (input) =>
        run(fabricSchema, input, async (parsed): Promise<AcceptedResult> => client.protectionContainersRefresh(parsed)),
    },
    {
      name: "exportJobsOperationResults_get",
      description: "Gets the operation result of the Export Jobs operation.",
      method: "GET",
      path: `${VAULT}/backupJobs/operationResults/{operationId}`,
      operationId: "ExportJobsOperationResults_Get",
      inputSchema: operationSchema,
      handler: (input) =>
        run(
          operationSchema,
          input,
          async (parsed): Promise<ResourceOf<OperationResultInfoBase>> => client.exportJobsOperationResultsGet(parsed)
        ),
    },
    {
      name: "jobCancellations_trigger",
      description: "Cancels a job (asynchronous).",
      method: "POST",
      path: `${VAULT}/backupJobs/{jobName}/cancel`,
      operationId: "JobCancellations_Trigger",
      inputSchema: jobSchema,
      handler: (input) =>
        run(jobSchema, input, async (parsed): Promise<AcceptedResult> => client.jobCancellationsTrigger(parsed)),
    },
    {
      name: "jobOperationResults_get",
      description: "Fetches the result of any operation on a job.",
      method: "GET",
      path: `${VAULT}/backupJobs/{jobName}/operationResults/{operationId}`,
      operationId: "JobOperationResults_Get",
      inputSchema: jobOpSchema,
      handler: (input) =>
        run(jobOpSchema, input, async (parsed): Promise<AcceptedResult> => client.jobOperationResultsGet(parsed)),
    },
    {
      name: "jobs_export",
      description: "Triggers export of jobs specified by filters and returns an operation ID.",
      method: "POST",
      path: `${VAULT}/backupJobsExport`,
      operationId: "Jobs_Export",
      inputSchema: filterVaultSchema,
      handler: (input) => run(filterVaultSchema, input, async (parsed): Promise<AcceptedResult> => client.jobsExport(parsed)),
    },
    {
      name: "backupOperationResults_get",
      description: "Provides the status of delete operations such as deleting a backed up item.",
      method: "GET",
      path: `${VAULT}/backupOperationResults/{operationId}`,
      operationId: "BackupOperationResults_Get",
      inputSchema: operationSchema,
      handler: (input) =>
        run(operationSchema, input, async (parsed): Promise<AcceptedResult> => client.backupOperationResultsGet(parsed)),
    },
    {
      name: "backupOperationStatuses_get",
      description: "Fetches the status of an operation such as triggering a backup or restore.",
      method: "GET",
      path: `${VAULT}/backupOperations/{operationId}`,
      operationId: "BackupOperationStatuses_Get",
      inputSchema: operationSchema,
      handler: (input) =>
        run(operationSchema, input, async (parsed): Promise<OperationStatus> => client.backupOperationStatusesGet(parsed)),
    },
    {
      name: "backupPolicies_list",
      description: "Lists backup policies associated with the Recovery Services vault.",
      method: "GET",
      path: `${VAULT}/backupPolicies`,
      operationId: "BackupPolicies_List",
      inputSchema: filterVaultSchema,
      handler: (input) =>
        run(
          filterVaultSchema,
          input,
          async (parsed): Promise<{ readonly value?: readonly ResourceOf<ProtectionPolicy>[] }> =>
            client.backupPoliciesList(parsed)
        ),
    },
    {
      name: "protectionPolicies_delete",
      description: "Deletes the specified backup policy from the vault (asynchronous).",
      method: "DELETE",
      path: `${VAULT}/backupPolicies/{policyName}`,
      operationId: "ProtectionPolicies_Delete",
      inputSchema: policySchema,
      handler: (input) =>
        run(policySchema, input, async (parsed): Promise<AcceptedResult> => client.protectionPoliciesDelete(parsed)),
    },
    {
      name: "protectionPolicies_get",
      description: "Provides details of the backup policy associated with the vault.",
      method: "GET",
      path: `${VAULT}/backupPolicies/{policyName}`,
      operationId: "ProtectionPolicies_Get",
      inputSchema: policySchema,
      handler: (input) =>
        run(
          policySchema,
          input,
          async (parsed): Promise<ResourceOf<ProtectionPolicy>> => client.protectionPoliciesGet(parsed)
        ),
    },
    {
      name: "protectionPolicies_createOrUpdate",
      description: "Creates or modifies a backup policy (asynchronous).",
      method: "PUT",
      path: `${VAULT}/backupPolicies/{policyName}`,
      operationId: "ProtectionPolicies_CreateOrUpdate",
      inputSchema: policyBodySchema,
      handler: (input) =>
        run(
          policyBodySchema,
          input,
          async (parsed): Promise<ResourceOf<ProtectionPolicy>> =>
            client.protectionPoliciesCreateOrUpdate(parsed, parsed.body)
        ),
    },
    {
      name: "protectionPolicyOperationResults_get",
      description: "Provides the result of a backup policy operation.",
      method: "GET",
      path: `${VAULT}/backupPolicies/{policyName}/operationResults/{operationId}`,
      operationId: "ProtectionPolicyOperationResults_Get",
      inputSchema: policyOpSchema,
      handler: (input) =>
        run(
          policyOpSchema,
          input,
          async (parsed): Promise<ResourceOf<ProtectionPolicy>> => client.protectionPolicyOperationResultsGet(parsed)
        ),
    },
    {
      name: "protectionPolicyOperationStatuses_get",
      description: "Provides the status of asynchronous operations on a backup policy.",
      method: "GET",
      path: `${VAULT}/backupPolicies/{policyName}/operations/{operationId}`,
      operationId: "ProtectionPolicyOperationStatuses_Get",
      inputSchema: policyOpSchema,
      handler: (input) =>
        run(
          policyOpSchema,
          input,
          async (parsed): Promise<OperationStatus> => client.protectionPolicyOperationStatusesGet(parsed)
        ),
    },
    {
      name: "backupProtectableItems_list",
      description: "Pageable list of protectable objects within the subscription.",
      method: "GET",
      path: `${VAULT}/backupProtectableItems`,
      operationId: "BackupProtectableItems_List",
      inputSchema: listVaultSchema,
      handler: (input) =>
        run(
          listVaultSchema,
          input,
          async (parsed): Promise<{ readonly value?: readonly Resource[] }> => client.backupProtectableItemsList(parsed)
        ),
    },
    {
      name: "backupProtectedItems_list",
      description: "Pageable list of all items that are backed up within a vault.",
      method: "GET",
      path: `${VAULT}/backupProtectedItems`,
      operationId: "BackupProtectedItems_List",
      inputSchema: listVaultSchema,
      handler: (input) =>
        run(
          listVaultSchema,
          input,
          async (parsed): Promise<{ readonly value?: readonly ResourceOf<ProtectedItem>[] }> =>
            client.backupProtectedItemsList(parsed)
        ),
    },
    {
      name: "backupProtectionContainers_list",
      description: "Lists the containers registered to the Recovery Services vault.",
      method: "GET",
      path: `${VAULT}/backupProtectionContainers`,
      operationId: "BackupProtectionContainers_List",
      inputSchema: filterVaultSchema,
      handler: (input) =>
        run(
          filterVaultSchema,
          input,
          async (parsed): Promise<{ readonly value?: readonly ResourceOf<ProtectionContainer>[] }> =>
            client.backupProtectionContainersList(parsed)
        ),
    },
    {
      name: "securityPINs_get",
      description: "Gets the vault security PIN.",
      method: "POST",
      path: `${VAULT}/backupSecurityPIN`,
      operationId: "SecurityPINs_Get",
      inputSchema: vaultSchema,
      handler: (input) =>
        run(vaultSchema, input, async (parsed): Promise<TokenInformation> => client.securityPINsGet(parsed)),
    },
    {
      name: "backupUsageSummaries_list",
      description: "Fetches the backup management usage summaries of the vault.",
      method: "GET",
      path: `${VAULT}/backupUsageSummaries`,
      operationId: "BackupUsageSummaries_List",
      inputSchema: listVaultSchema,
      handler: (input) =>
        run(
          listVaultSchema,
          input,
          async (parsed): Promise<BackupManagementUsageList> => client.backupUsageSummariesList(parsed)
        ),
    },
    {
      name: "backupResourceVaultConfigs_get",
      description: "Fetches the resource vault config.",
      method: "GET",
      path: `${VAULT}/backupconfig/vaultconfig`,
      operationId: "BackupResourceVaultConfigs_Get",
      inputSchema: vaultSchema,
      handler: (input) =>
        run(
          vaultSchema,
          input,
          async (parsed): Promise<ResourceOf<BackupResourceVaultConfig>> => client.backupResourceVaultConfigsGet(parsed)
        ),
    },
    {
      name: "backupResourceVaultConfigs_update",
      description: "Updates the vault security config.",
      method: "PATCH",
      path: `${VAULT}/backupconfig/vaultconfig`,
      operationId: "BackupResourceVaultConfigs_Update",
      inputSchema: vaultConfigBodyFullSchema,
      handler: (input) =>
        run(
          vaultConfigBodyFullSchema,
          input,
          async (parsed): Promise<ResourceOf<BackupResourceVaultConfig>> =>
            client.backupResourceVaultConfigsUpdate(parsed, parsed.body)
        ),
    },
    {
      name: "backupResourceStorageConfigs_get",
      description: "Fetches the resource storage config.",
      method: "GET",
      path: `${VAULT}/backupstorageconfig/vaultstorageconfig`,
      operationId: "BackupResourceStorageConfigs_Get",
      inputSchema: vaultSchema,
      handler: (input) =>
        run(
          vaultSchema,
          input,
          async (parsed): Promise<ResourceOf<BackupResourceConfig>> => client.backupResourceStorageConfigsGet(parsed)
        ),
    },
    {
      name: "backupResourceStorageConfigs_update",
      description: "Updates the vault storage model type.",
      method: "PATCH",
      path: `${VAULT}/backupstorageconfig/vaultstorageconfig`,
      operationId: "BackupResourceStorageConfigs_Update",
      inputSchema: vaultSchema,
      handler: (input) =>
        run(
          vaultSchema,
          input,
          async (parsed): Promise<AcceptedResult> => client.backupResourceStorageConfigsUpdate(parsed)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: BackupManagementClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new BackupManagementClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new BackupManagementClient());
