import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BackupEngineBaseResourceList,
  type BackupRequestResource,
  type ILRRequestResource,
  type JobResource,
  type JobResourceList,
  type OperationResultInfoBaseResource,
  type OperationStatus,
  type ProtectedItemResource,
  type ProtectedItemResourceList,
  type ProtectionContainerResource,
  type ProtectionContainerResourceList,
  type ProtectionPolicyResource,
  type ProtectionPolicyResourceList,
  type RecoveryPointResource,
  type RecoveryPointResourceList,
  type RestoreRequestResource,
  type WorkloadProtectableItemResourceList,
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

/** Semantic MCP server exposing every operation of the Azure Recovery Services Backup API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-recoveryservicesbackup-2016-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const VAULT =
  "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}";
const FABRIC = `${VAULT}/backupFabrics/{fabricName}`;
const CONTAINER = `${FABRIC}/protectionContainers/{containerName}`;
const ITEM = `${CONTAINER}/protectedItems/{protectedItemName}`;
const POINT = `${ITEM}/recoveryPoints/{recoveryPointId}`;
const POLICY = `${VAULT}/backupPolicies/{policyName}`;
const JOB = `${VAULT}/backupJobs/{jobName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription ID");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group associated with the Recovery Services vault");

const vaultNameSchema = z
  .string()
  .min(2)
  .max(50)
  .regex(/^[a-zA-Z][a-zA-Z0-9-]*$/)
  .describe("The name of the Recovery Services vault");

const fabricNameSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("The fabric name associated with the container");

const containerNameSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("The container name registered to the vault");

const protectedItemNameSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("The name of the backup item");

const recoveryPointIdSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("The ID of the recovery point, or backup copy");

const policyNameSchema = z.string().min(1).max(256).describe("The name of the backup policy");

const jobNameSchema = z.string().min(1).max(256).describe("The name of the job");

const operationIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The ID of the operation");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2016-06-01)");

const filterSchema = z.string().max(2048).optional().describe("OData $filter expression");

const skipTokenSchema = z.string().max(2048).optional().describe("OData $skipToken pagination cursor");

const listQueryShape = { filter: filterSchema, skipToken: skipTokenSchema };

const vaultScopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  vaultName: vaultNameSchema,
  apiVersion: apiVersionSchema,
};

const fabricScopeShape = { ...vaultScopeShape, fabricName: fabricNameSchema };
const containerScopeShape = { ...fabricScopeShape, containerName: containerNameSchema };
const itemScopeShape = { ...containerScopeShape, protectedItemName: protectedItemNameSchema };
const pointScopeShape = { ...itemScopeShape, recoveryPointId: recoveryPointIdSchema };
const policyScopeShape = { ...vaultScopeShape, policyName: policyNameSchema };
const jobScopeShape = { ...vaultScopeShape, jobName: jobNameSchema };
const operationShape = { operationId: operationIdSchema };

const vaultListSchema = z.object({ ...vaultScopeShape, ...listQueryShape }).strict();
const vaultOperationSchema = z.object({ ...vaultScopeShape, ...operationShape }).strict();
const fabricSchema = z.object({ ...fabricScopeShape }).strict();
const fabricOperationSchema = z.object({ ...fabricScopeShape, ...operationShape }).strict();
const containerSchema = z.object({ ...containerScopeShape }).strict();
const containerOperationSchema = z.object({ ...containerScopeShape, ...operationShape }).strict();
const itemSchema = z.object({ ...itemScopeShape, expand: z.string().max(512).optional() }).strict();
const itemOnlySchema = z.object({ ...itemScopeShape }).strict();
const itemOperationSchema = z.object({ ...itemScopeShape, ...operationShape }).strict();
const itemListSchema = z.object({ ...itemScopeShape, ...listQueryShape }).strict();
const pointSchema = z.object({ ...pointScopeShape }).strict();
const policySchema = z.object({ ...policyScopeShape }).strict();
const policyOperationSchema = z.object({ ...policyScopeShape, ...operationShape }).strict();
const jobSchema = z.object({ ...jobScopeShape }).strict();
const jobOperationSchema = z.object({ ...jobScopeShape, ...operationShape }).strict();

const resourceEnvelopeSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    eTag: z.string().optional(),
    tags: z.record(z.string()).optional(),
    properties: z.record(z.unknown()).optional(),
  })
  .strict()
  .describe("An Azure Resource Manager resource envelope");

const itemBodySchema = z.object({ ...itemScopeShape, body: resourceEnvelopeSchema }).strict();
const backupBodySchema = z.object({ ...itemScopeShape, body: resourceEnvelopeSchema }).strict();
const pointBodySchema = z.object({ ...pointScopeShape, body: resourceEnvelopeSchema }).strict();
const policyBodySchema = z.object({ ...policyScopeShape, body: resourceEnvelopeSchema }).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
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
      name: "backup_engines_get",
      description: "List the backup management servers registered to a Recovery Services vault.",
      method: "GET",
      path: `${VAULT}/backupEngines`,
      operationId: "BackupEngines_Get",
      inputSchema: vaultListSchema,
      handler: (input) =>
        run(vaultListSchema, input, async (parsed): Promise<BackupEngineBaseResourceList> =>
          client.backupEnginesGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
              filter: parsed.filter,
              skipToken: parsed.skipToken,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "protection_container_refresh_operation_results_get",
      description: "Get the result of the refresh operation triggered by the refresh containers operation.",
      method: "GET",
      path: `${FABRIC}/operationResults/{operationId}`,
      operationId: "ProtectionContainerRefreshOperationResults_Get",
      inputSchema: fabricOperationSchema,
      handler: (input) =>
        run(fabricOperationSchema, input, async (parsed): Promise<null> => {
          await client.protectionContainerRefreshOperationResultsGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
              fabricName: parsed.fabricName,
              operationId: parsed.operationId,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "protection_containers_get",
      description: "Get the details of a specific container registered to the Recovery Services vault.",
      method: "GET",
      path: CONTAINER,
      operationId: "ProtectionContainers_Get",
      inputSchema: containerSchema,
      handler: (input) =>
        run(containerSchema, input, async (parsed): Promise<ProtectionContainerResource> =>
          client.protectionContainersGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
              fabricName: parsed.fabricName,
              containerName: parsed.containerName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "protection_container_operation_results_get",
      description: "Get the result of any operation performed on a protection container.",
      method: "GET",
      path: `${CONTAINER}/operationResults/{operationId}`,
      operationId: "ProtectionContainerOperationResults_Get",
      inputSchema: containerOperationSchema,
      handler: (input) =>
        run(containerOperationSchema, input, async (parsed): Promise<ProtectionContainerResource> =>
          client.protectionContainerOperationResultsGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
              fabricName: parsed.fabricName,
              containerName: parsed.containerName,
              operationId: parsed.operationId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "protected_items_delete",
      description: "Disable the backup job for an item within a container.",
      method: "DELETE",
      path: ITEM,
      operationId: "ProtectedItems_Delete",
      inputSchema: itemOnlySchema,
      handler: (input) =>
        run(itemOnlySchema, input, async (parsed): Promise<null> => {
          await client.protectedItemsDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
              fabricName: parsed.fabricName,
              containerName: parsed.containerName,
              protectedItemName: parsed.protectedItemName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "protected_items_get",
      description: "Provide the details of a backup item.",
      method: "GET",
      path: ITEM,
      operationId: "ProtectedItems_Get",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<ProtectedItemResource> =>
          client.protectedItemsGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
              fabricName: parsed.fabricName,
              containerName: parsed.containerName,
              protectedItemName: parsed.protectedItemName,
              expand: parsed.expand,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "protected_items_create_or_update",
      description: "Enable backup for an item, or modify the existing backup policy information for it.",
      method: "PUT",
      path: ITEM,
      operationId: "ProtectedItems_CreateOrUpdate",
      inputSchema: itemBodySchema,
      handler: (input) =>
        run(itemBodySchema, input, async (parsed): Promise<null> => {
          await client.protectedItemsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
              fabricName: parsed.fabricName,
              containerName: parsed.containerName,
              protectedItemName: parsed.protectedItemName,
            },
            parsed.body as ProtectedItemResource,
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "backups_trigger",
      description: "Trigger the backup job for the specified backup item.",
      method: "POST",
      path: `${ITEM}/backup`,
      operationId: "Backups_Trigger",
      inputSchema: backupBodySchema,
      handler: (input) =>
        run(backupBodySchema, input, async (parsed): Promise<null> => {
          await client.backupsTrigger(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
              fabricName: parsed.fabricName,
              containerName: parsed.containerName,
              protectedItemName: parsed.protectedItemName,
            },
            parsed.body as BackupRequestResource,
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "protected_item_operation_results_get",
      description: "Get the result of any operation performed on a backup item.",
      method: "GET",
      path: `${ITEM}/operationResults/{operationId}`,
      operationId: "ProtectedItemOperationResults_Get",
      inputSchema: itemOperationSchema,
      handler: (input) =>
        run(itemOperationSchema, input, async (parsed): Promise<ProtectedItemResource> =>
          client.protectedItemOperationResultsGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
              fabricName: parsed.fabricName,
              containerName: parsed.containerName,
              protectedItemName: parsed.protectedItemName,
              operationId: parsed.operationId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "protected_item_operation_statuses_get",
      description: "Get the status of an operation such as triggering a backup or restore.",
      method: "GET",
      path: `${ITEM}/operationsStatus/{operationId}`,
      operationId: "ProtectedItemOperationStatuses_Get",
      inputSchema: itemOperationSchema,
      handler: (input) =>
        run(itemOperationSchema, input, async (parsed): Promise<OperationStatus> =>
          client.protectedItemOperationStatusesGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
              fabricName: parsed.fabricName,
              containerName: parsed.containerName,
              protectedItemName: parsed.protectedItemName,
              operationId: parsed.operationId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "recovery_points_list",
      description: "List the recovery points, or backup copies, for the specified backup item.",
      method: "GET",
      path: `${ITEM}/recoveryPoints`,
      operationId: "RecoveryPoints_List",
      inputSchema: itemListSchema,
      handler: (input) =>
        run(itemListSchema, input, async (parsed): Promise<RecoveryPointResourceList> =>
          client.recoveryPointsList(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
              fabricName: parsed.fabricName,
              containerName: parsed.containerName,
              protectedItemName: parsed.protectedItemName,
              filter: parsed.filter,
              skipToken: parsed.skipToken,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "recovery_points_get",
      description: "Provide the backup data for a RecoveryPointID.",
      method: "GET",
      path: POINT,
      operationId: "RecoveryPoints_Get",
      inputSchema: pointSchema,
      handler: (input) =>
        run(pointSchema, input, async (parsed): Promise<RecoveryPointResource> =>
          client.recoveryPointsGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
              fabricName: parsed.fabricName,
              containerName: parsed.containerName,
              protectedItemName: parsed.protectedItemName,
              recoveryPointId: parsed.recoveryPointId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "item_level_recovery_connections_provision",
      description: "Provision a script that invokes an iSCSI connection to the backup data.",
      method: "POST",
      path: `${POINT}/provisionInstantItemRecovery`,
      operationId: "ItemLevelRecoveryConnections_Provision",
      inputSchema: pointBodySchema,
      handler: (input) =>
        run(pointBodySchema, input, async (parsed): Promise<null> => {
          await client.itemLevelRecoveryConnectionsProvision(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
              fabricName: parsed.fabricName,
              containerName: parsed.containerName,
              protectedItemName: parsed.protectedItemName,
              recoveryPointId: parsed.recoveryPointId,
            },
            parsed.body as ILRRequestResource,
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "restores_trigger",
      description: "Restore the specified backup data.",
      method: "POST",
      path: `${POINT}/restore`,
      operationId: "Restores_Trigger",
      inputSchema: pointBodySchema,
      handler: (input) =>
        run(pointBodySchema, input, async (parsed): Promise<null> => {
          await client.restoresTrigger(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
              fabricName: parsed.fabricName,
              containerName: parsed.containerName,
              protectedItemName: parsed.protectedItemName,
              recoveryPointId: parsed.recoveryPointId,
            },
            parsed.body as RestoreRequestResource,
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "item_level_recovery_connections_revoke",
      description: "Revoke an iSCSI connection used to download the file or folder restore script.",
      method: "POST",
      path: `${POINT}/revokeInstantItemRecovery`,
      operationId: "ItemLevelRecoveryConnections_Revoke",
      inputSchema: pointSchema,
      handler: (input) =>
        run(pointSchema, input, async (parsed): Promise<null> => {
          await client.itemLevelRecoveryConnectionsRevoke(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
              fabricName: parsed.fabricName,
              containerName: parsed.containerName,
              protectedItemName: parsed.protectedItemName,
              recoveryPointId: parsed.recoveryPointId,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "protection_containers_refresh",
      description: "Discover the containers in the subscription that can be protected in a vault.",
      method: "POST",
      path: `${FABRIC}/refreshContainers`,
      operationId: "ProtectionContainers_Refresh",
      inputSchema: fabricSchema,
      handler: (input) =>
        run(fabricSchema, input, async (parsed): Promise<null> => {
          await client.protectionContainersRefresh(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
              fabricName: parsed.fabricName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "jobs_list",
      description: "Provide a pageable list of jobs.",
      method: "GET",
      path: `${VAULT}/backupJobs`,
      operationId: "Jobs_List",
      inputSchema: vaultListSchema,
      handler: (input) =>
        run(vaultListSchema, input, async (parsed): Promise<JobResourceList> =>
          client.jobsList(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
              filter: parsed.filter,
              skipToken: parsed.skipToken,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "export_jobs_operation_results_get",
      description: "Get the result of the operation triggered by the export jobs operation.",
      method: "GET",
      path: `${VAULT}/backupJobs/operationResults/{operationId}`,
      operationId: "ExportJobsOperationResults_Get",
      inputSchema: vaultOperationSchema,
      handler: (input) =>
        run(vaultOperationSchema, input, async (parsed): Promise<OperationResultInfoBaseResource> =>
          client.exportJobsOperationResultsGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
              operationId: parsed.operationId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "job_details_get",
      description: "Get extended information associated with a job.",
      method: "GET",
      path: JOB,
      operationId: "JobDetails_Get",
      inputSchema: jobSchema,
      handler: (input) =>
        run(jobSchema, input, async (parsed): Promise<JobResource> =>
          client.jobDetailsGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
              jobName: parsed.jobName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "job_cancellations_trigger",
      description: "Cancel a job.",
      method: "POST",
      path: `${JOB}/cancel`,
      operationId: "JobCancellations_Trigger",
      inputSchema: jobSchema,
      handler: (input) =>
        run(jobSchema, input, async (parsed): Promise<null> => {
          await client.jobCancellationsTrigger(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
              jobName: parsed.jobName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "job_operation_results_get",
      description: "Get the result of an operation performed on a job.",
      method: "GET",
      path: `${JOB}/operationResults/{operationId}`,
      operationId: "JobOperationResults_Get",
      inputSchema: jobOperationSchema,
      handler: (input) =>
        run(jobOperationSchema, input, async (parsed): Promise<null> => {
          await client.jobOperationResultsGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
              jobName: parsed.jobName,
              operationId: parsed.operationId,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "jobs_export",
      description: "Export all jobs for a given Shared Access Signatures (SAS) URL.",
      method: "POST",
      path: `${VAULT}/backupJobsExport`,
      operationId: "Jobs_Export",
      inputSchema: vaultListSchema,
      handler: (input) =>
        run(vaultListSchema, input, async (parsed): Promise<null> => {
          await client.jobsExport(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
              filter: parsed.filter,
              skipToken: parsed.skipToken,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "backup_operation_results_get",
      description: "Provide the status of delete operations, for example deleting a backup item.",
      method: "GET",
      path: `${VAULT}/backupOperationResults/{operationId}`,
      operationId: "BackupOperationResults_Get",
      inputSchema: vaultOperationSchema,
      handler: (input) =>
        run(vaultOperationSchema, input, async (parsed): Promise<null> => {
          await client.backupOperationResultsGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
              operationId: parsed.operationId,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "backup_operation_statuses_get",
      description: "Get the status of an operation such as triggering a backup or restore.",
      method: "GET",
      path: `${VAULT}/backupOperations/{operationId}`,
      operationId: "BackupOperationStatuses_Get",
      inputSchema: vaultOperationSchema,
      handler: (input) =>
        run(vaultOperationSchema, input, async (parsed): Promise<OperationStatus> =>
          client.backupOperationStatusesGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
              operationId: parsed.operationId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "protection_policies_list",
      description: "List the backup policies associated with the Recovery Services vault.",
      method: "GET",
      path: `${VAULT}/backupPolicies`,
      operationId: "ProtectionPolicies_List",
      inputSchema: vaultListSchema,
      handler: (input) =>
        run(vaultListSchema, input, async (parsed): Promise<ProtectionPolicyResourceList> =>
          client.protectionPoliciesList(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
              filter: parsed.filter,
              skipToken: parsed.skipToken,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "protection_policies_delete",
      description: "Delete the specified backup policy from the Recovery Services vault.",
      method: "DELETE",
      path: POLICY,
      operationId: "ProtectionPolicies_Delete",
      inputSchema: policySchema,
      handler: (input) =>
        run(policySchema, input, async (parsed): Promise<null> => {
          await client.protectionPoliciesDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
              policyName: parsed.policyName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "protection_policies_get",
      description: "Get the details of a backup policy associated with the Recovery Services vault.",
      method: "GET",
      path: POLICY,
      operationId: "ProtectionPolicies_Get",
      inputSchema: policySchema,
      handler: (input) =>
        run(policySchema, input, async (parsed): Promise<ProtectionPolicyResource> =>
          client.protectionPoliciesGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
              policyName: parsed.policyName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "protection_policies_create_or_update",
      description: "Create or modify a backup policy.",
      method: "PUT",
      path: POLICY,
      operationId: "ProtectionPolicies_CreateOrUpdate",
      inputSchema: policyBodySchema,
      handler: (input) =>
        run(policyBodySchema, input, async (parsed): Promise<ProtectionPolicyResource> =>
          client.protectionPoliciesCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
              policyName: parsed.policyName,
            },
            parsed.body as ProtectionPolicyResource,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "protection_policy_operation_results_get",
      description: "Provide the result of an operation performed on a backup policy.",
      method: "GET",
      path: `${POLICY}/operationResults/{operationId}`,
      operationId: "ProtectionPolicyOperationResults_Get",
      inputSchema: policyOperationSchema,
      handler: (input) =>
        run(policyOperationSchema, input, async (parsed): Promise<ProtectionPolicyResource> =>
          client.protectionPolicyOperationResultsGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
              policyName: parsed.policyName,
              operationId: parsed.operationId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "protection_policy_operation_statuses_get",
      description: "Provide the status of asynchronous operations triggered by a backup policy.",
      method: "GET",
      path: `${POLICY}/operations/{operationId}`,
      operationId: "ProtectionPolicyOperationStatuses_Get",
      inputSchema: policyOperationSchema,
      handler: (input) =>
        run(policyOperationSchema, input, async (parsed): Promise<OperationStatus> =>
          client.protectionPolicyOperationStatusesGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
              policyName: parsed.policyName,
              operationId: parsed.operationId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "protectable_items_list",
      description: "Provide a pageable list of objects in the subscription that can be protected.",
      method: "GET",
      path: `${VAULT}/backupProtectableItems`,
      operationId: "ProtectableItems_List",
      inputSchema: vaultListSchema,
      handler: (input) =>
        run(vaultListSchema, input, async (parsed): Promise<WorkloadProtectableItemResourceList> =>
          client.protectableItemsList(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
              filter: parsed.filter,
              skipToken: parsed.skipToken,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "protected_items_list",
      description: "Provide a pageable list of all items in a subscription that can be protected.",
      method: "GET",
      path: `${VAULT}/backupProtectedItems`,
      operationId: "ProtectedItems_List",
      inputSchema: vaultListSchema,
      handler: (input) =>
        run(vaultListSchema, input, async (parsed): Promise<ProtectedItemResourceList> =>
          client.protectedItemsList(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
              filter: parsed.filter,
              skipToken: parsed.skipToken,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "protection_containers_list",
      description: "List the containers registered to the Recovery Services vault.",
      method: "GET",
      path: `${VAULT}/backupProtectionContainers`,
      operationId: "ProtectionContainers_List",
      inputSchema: vaultListSchema,
      handler: (input) =>
        run(vaultListSchema, input, async (parsed): Promise<ProtectionContainerResourceList> =>
          client.protectionContainersList(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
              filter: parsed.filter,
              skipToken: parsed.skipToken,
            },
            { apiVersion: parsed.apiVersion }
          )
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
