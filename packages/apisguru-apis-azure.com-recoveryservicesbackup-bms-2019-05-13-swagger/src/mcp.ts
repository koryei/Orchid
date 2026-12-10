import { z } from "zod";
import {
  RecoveryServicesBackupClient,
  type ClientOptions,
  type ProtectedItemResource,
  type ProtectionPolicyResource,
  type RestoreRequestResource,
  type BackupResourceVaultConfigResource,
  type ValidateOperationRequest,
} from "./client.js";

const subscriptionId = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group where the recovery services vault is present.");
const vaultName = z.string().min(1).describe("The name of the recovery services vault.");
const fabricName = z.string().min(1).describe("Fabric name associated with the backed up item.");
const containerName = z.string().min(1).describe("Container name associated with the backed up item.");
const protectedItemName = z.string().min(1).describe("Backed up item name.");
const recoveryPointId = z.string().min(1).describe("Recovery point ID representing the backed up data.");
const jobName = z.string().min(1).describe("Name of the job.");
const policyName = z.string().min(1).describe("Backup policy name.");
const operationId = z.string().min(1).describe("Operation ID which represents the operation whose result needs to be fetched.");
const filter = z.string().min(1).optional().describe("OData filter options.");
const skipToken = z.string().min(1).optional().describe("skipToken filter for paging.");

const vaultFields = { subscriptionId, resourceGroupName, vaultName };
const itemFields = { ...vaultFields, fabricName, containerName, protectedItemName };

const jsonObject = z.record(z.unknown()).describe("Arbitrary JSON object as defined by the Azure REST schema.");

const protectedItemResourceSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    eTag: z.string().optional(),
    tags: z.record(z.string()).optional(),
    properties: jsonObject.optional(),
  })
  .strict();

const restoreRequestResourceSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    eTag: z.string().optional(),
    tags: z.record(z.string()).optional(),
    properties: jsonObject.optional(),
  })
  .strict();

const protectionPolicyResourceSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    eTag: z.string().optional(),
    tags: z.record(z.string()).optional(),
    properties: jsonObject.optional(),
  })
  .strict();

const vaultConfigResourceSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    eTag: z.string().optional(),
    tags: z.record(z.string()).optional(),
    properties: jsonObject.optional(),
  })
  .strict();

const validateOperationRequestSchema = z
  .object({
    objectType: z.string().optional(),
    restoreRequest: jsonObject.optional(),
  })
  .strict();

export const ProtectedItemsDeleteInput = z.object(itemFields).strict();
export const ProtectedItemsGetInput = z.object({ ...itemFields, filter }).strict();
export const ProtectedItemsCreateOrUpdateInput = z
  .object({ ...itemFields, body: protectedItemResourceSchema })
  .strict();
export const ProtectedItemOperationResultsGetInput = z.object({ ...itemFields, operationId }).strict();
export const RecoveryPointsListInput = z.object({ ...itemFields, filter }).strict();
export const RecoveryPointsGetInput = z.object({ ...itemFields, recoveryPointId }).strict();
export const RestoresTriggerInput = z
  .object({ ...itemFields, recoveryPointId, body: restoreRequestResourceSchema })
  .strict();
export const BackupJobsListInput = z.object({ ...vaultFields, filter, skipToken }).strict();
export const ExportJobsOperationResultsGetInput = z.object({ ...vaultFields, operationId }).strict();
export const JobDetailsGetInput = z.object({ ...vaultFields, jobName }).strict();
export const JobCancellationsTriggerInput = z.object({ ...vaultFields, jobName }).strict();
export const JobOperationResultsGetInput = z.object({ ...vaultFields, jobName, operationId }).strict();
export const JobsExportInput = z.object({ ...vaultFields, filter }).strict();
export const BackupPoliciesListInput = z.object({ ...vaultFields, filter }).strict();
export const ProtectionPoliciesGetInput = z.object({ ...vaultFields, policyName }).strict();
export const ProtectionPoliciesCreateOrUpdateInput = z
  .object({ ...vaultFields, policyName, body: protectionPolicyResourceSchema })
  .strict();
export const ProtectionPolicyOperationResultsGetInput = z.object({ ...vaultFields, policyName, operationId }).strict();
export const BackupProtectedItemsListInput = z.object({ ...vaultFields, filter, skipToken }).strict();
export const OperationValidateInput = z.object({ ...vaultFields, body: validateOperationRequestSchema }).strict();
export const BackupResourceVaultConfigsGetInput = z.object(vaultFields).strict();
export const BackupResourceVaultConfigsUpdateInput = z
  .object({ ...vaultFields, body: vaultConfigResourceSchema })
  .strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

const VAULT =
  "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}";
const ITEM = `${VAULT}/backupFabrics/{fabricName}/protectionContainers/{containerName}/protectedItems/{protectedItemName}`;
const RECOVERY_POINT = `${ITEM}/recoveryPoints/{recoveryPointId}`;
const JOB = `${VAULT}/backupJobs/{jobName}`;
const POLICY = `${VAULT}/backupPolicies/{policyName}`;
const VAULT_CONFIG = `${VAULT}/backupconfig/vaultconfig`;

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new RecoveryServicesBackupClient(options);
  const tool = <TInput, TOutput>(
    definition: Omit<McpTool<TInput, TOutput>, "handler">,
    handler: (input: TInput) => Promise<TOutput>
  ): McpTool<unknown, unknown> =>
    ({
      ...definition,
      handler: async (input: unknown): Promise<unknown> => handler(definition.inputSchema.parse(input) as TInput),
    }) as McpTool<unknown, unknown>;

  return [
    tool(
      {
        name: "bms_protected_items_delete",
        description: "Disables backup of an item within a container.",
        method: "DELETE",
        path: ITEM,
        operationId: "ProtectedItems_Delete",
        inputSchema: ProtectedItemsDeleteInput,
      },
      async (input: z.infer<typeof ProtectedItemsDeleteInput>): Promise<unknown> => {
        await client.deleteProtectedItem(input);
        return { deleted: true };
      }
    ),
    tool(
      {
        name: "bms_protected_items_get",
        description: "Provides the details of the backed up item.",
        method: "GET",
        path: ITEM,
        operationId: "ProtectedItems_Get",
        inputSchema: ProtectedItemsGetInput,
      },
      async (input: z.infer<typeof ProtectedItemsGetInput>): Promise<unknown> => client.getProtectedItem(input)
    ),
    tool(
      {
        name: "bms_protected_items_create_or_update",
        description: "Enables backup of an item or modifies the backup policy of an already backed up item.",
        method: "PUT",
        path: ITEM,
        operationId: "ProtectedItems_CreateOrUpdate",
        inputSchema: ProtectedItemsCreateOrUpdateInput,
      },
      async (input: z.infer<typeof ProtectedItemsCreateOrUpdateInput>): Promise<unknown> =>
        client.createOrUpdateProtectedItem({
          ...input,
          body: input.body as ProtectedItemResource,
        })
    ),
    tool(
      {
        name: "bms_protected_item_operation_results_get",
        description: "Fetches the result of any operation on the backup item.",
        method: "GET",
        path: `${ITEM}/operationResults/{operationId}`,
        operationId: "ProtectedItemOperationResults_Get",
        inputSchema: ProtectedItemOperationResultsGetInput,
      },
      async (input: z.infer<typeof ProtectedItemOperationResultsGetInput>): Promise<unknown> =>
        client.getProtectedItemOperationResult(input)
    ),
    tool(
      {
        name: "bms_recovery_points_list",
        description: "Lists the backup copies for the backed up item.",
        method: "GET",
        path: `${ITEM}/recoveryPoints`,
        operationId: "RecoveryPoints_List",
        inputSchema: RecoveryPointsListInput,
      },
      async (input: z.infer<typeof RecoveryPointsListInput>): Promise<unknown> => client.listRecoveryPoints(input)
    ),
    tool(
      {
        name: "bms_recovery_points_get",
        description: "Provides the information of the backed up data identified using recovery point ID.",
        method: "GET",
        path: RECOVERY_POINT,
        operationId: "RecoveryPoints_Get",
        inputSchema: RecoveryPointsGetInput,
      },
      async (input: z.infer<typeof RecoveryPointsGetInput>): Promise<unknown> => client.getRecoveryPoint(input)
    ),
    tool(
      {
        name: "bms_restores_trigger",
        description: "Restores the specified backed up data.",
        method: "POST",
        path: `${RECOVERY_POINT}/restore`,
        operationId: "Restores_Trigger",
        inputSchema: RestoresTriggerInput,
      },
      async (input: z.infer<typeof RestoresTriggerInput>): Promise<unknown> => {
        await client.triggerRestore({ ...input, body: input.body as RestoreRequestResource });
        return { accepted: true };
      }
    ),
    tool(
      {
        name: "bms_backup_jobs_list",
        description: "Provides a pageable list of jobs.",
        method: "GET",
        path: `${VAULT}/backupJobs`,
        operationId: "BackupJobs_List",
        inputSchema: BackupJobsListInput,
      },
      async (input: z.infer<typeof BackupJobsListInput>): Promise<unknown> => client.listBackupJobs(input)
    ),
    tool(
      {
        name: "bms_export_jobs_operation_results_get",
        description: "Gets the operation result of the operation triggered by the Export Jobs API.",
        method: "GET",
        path: `${VAULT}/backupJobs/operationResults/{operationId}`,
        operationId: "ExportJobsOperationResults_Get",
        inputSchema: ExportJobsOperationResultsGetInput,
      },
      async (input: z.infer<typeof ExportJobsOperationResultsGetInput>): Promise<unknown> =>
        client.getExportJobsOperationResult(input)
    ),
    tool(
      {
        name: "bms_job_details_get",
        description: "Gets extended information associated with the job.",
        method: "GET",
        path: JOB,
        operationId: "JobDetails_Get",
        inputSchema: JobDetailsGetInput,
      },
      async (input: z.infer<typeof JobDetailsGetInput>): Promise<unknown> => client.getJobDetails(input)
    ),
    tool(
      {
        name: "bms_job_cancellations_trigger",
        description: "Cancels a job.",
        method: "POST",
        path: `${JOB}/cancel`,
        operationId: "JobCancellations_Trigger",
        inputSchema: JobCancellationsTriggerInput,
      },
      async (input: z.infer<typeof JobCancellationsTriggerInput>): Promise<unknown> => {
        await client.cancelJob(input);
        return { accepted: true };
      }
    ),
    tool(
      {
        name: "bms_job_operation_results_get",
        description: "Fetches the result of any operation on a job.",
        method: "GET",
        path: `${JOB}/operationResults/{operationId}`,
        operationId: "JobOperationResults_Get",
        inputSchema: JobOperationResultsGetInput,
      },
      async (input: z.infer<typeof JobOperationResultsGetInput>): Promise<unknown> => {
        await client.getJobOperationResult(input);
        return { completed: true };
      }
    ),
    tool(
      {
        name: "bms_jobs_export",
        description: "Triggers export of jobs specified by filters.",
        method: "POST",
        path: `${VAULT}/backupJobsExport`,
        operationId: "Jobs_Export",
        inputSchema: JobsExportInput,
      },
      async (input: z.infer<typeof JobsExportInput>): Promise<unknown> => {
        await client.exportJobs(input);
        return { accepted: true };
      }
    ),
    tool(
      {
        name: "bms_backup_policies_list",
        description: "Lists backup policies associated with the Recovery Services vault.",
        method: "GET",
        path: `${VAULT}/backupPolicies`,
        operationId: "BackupPolicies_List",
        inputSchema: BackupPoliciesListInput,
      },
      async (input: z.infer<typeof BackupPoliciesListInput>): Promise<unknown> => client.listBackupPolicies(input)
    ),
    tool(
      {
        name: "bms_protection_policies_get",
        description: "Provides the details of a backup policy.",
        method: "GET",
        path: POLICY,
        operationId: "ProtectionPolicies_Get",
        inputSchema: ProtectionPoliciesGetInput,
      },
      async (input: z.infer<typeof ProtectionPoliciesGetInput>): Promise<unknown> =>
        client.getProtectionPolicy(input)
    ),
    tool(
      {
        name: "bms_protection_policies_create_or_update",
        description: "Creates or modifies a backup policy.",
        method: "PUT",
        path: POLICY,
        operationId: "ProtectionPolicies_CreateOrUpdate",
        inputSchema: ProtectionPoliciesCreateOrUpdateInput,
      },
      async (input: z.infer<typeof ProtectionPoliciesCreateOrUpdateInput>): Promise<unknown> =>
        client.createOrUpdateProtectionPolicy({
          ...input,
          body: input.body as ProtectionPolicyResource,
        })
    ),
    tool(
      {
        name: "bms_protection_policy_operation_results_get",
        description: "Provides the result of an operation on a backup policy.",
        method: "GET",
        path: `${POLICY}/operationResults/{operationId}`,
        operationId: "ProtectionPolicyOperationResults_Get",
        inputSchema: ProtectionPolicyOperationResultsGetInput,
      },
      async (input: z.infer<typeof ProtectionPolicyOperationResultsGetInput>): Promise<unknown> =>
        client.getProtectionPolicyOperationResult(input)
    ),
    tool(
      {
        name: "bms_backup_protected_items_list",
        description: "Provides a pageable list of all items that are backed up within a vault.",
        method: "GET",
        path: `${VAULT}/backupProtectedItems`,
        operationId: "BackupProtectedItems_List",
        inputSchema: BackupProtectedItemsListInput,
      },
      async (input: z.infer<typeof BackupProtectedItemsListInput>): Promise<unknown> =>
        client.listBackupProtectedItems(input)
    ),
    tool(
      {
        name: "bms_operation_validate",
        description: "Validates the operation for a specified backed up item.",
        method: "POST",
        path: `${VAULT}/backupValidateOperation`,
        operationId: "Operation_Validate",
        inputSchema: OperationValidateInput,
      },
      async (input: z.infer<typeof OperationValidateInput>): Promise<unknown> =>
        client.validateOperation({ ...input, body: input.body as ValidateOperationRequest })
    ),
    tool(
      {
        name: "bms_backup_resource_vault_configs_get",
        description: "Fetches the resource vault config.",
        method: "GET",
        path: VAULT_CONFIG,
        operationId: "BackupResourceVaultConfigs_Get",
        inputSchema: BackupResourceVaultConfigsGetInput,
      },
      async (input: z.infer<typeof BackupResourceVaultConfigsGetInput>): Promise<unknown> =>
        client.getVaultConfig(input)
    ),
    tool(
      {
        name: "bms_backup_resource_vault_configs_update",
        description: "Updates the vault security config.",
        method: "PATCH",
        path: VAULT_CONFIG,
        operationId: "BackupResourceVaultConfigs_Update",
        inputSchema: BackupResourceVaultConfigsUpdateInput,
      },
      async (input: z.infer<typeof BackupResourceVaultConfigsUpdateInput>): Promise<unknown> =>
        client.updateVaultConfig({
          ...input,
          body: input.body as BackupResourceVaultConfigResource,
        })
    ),
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
