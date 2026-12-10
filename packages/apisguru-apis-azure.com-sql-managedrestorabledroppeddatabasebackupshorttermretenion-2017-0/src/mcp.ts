import { z } from "zod";
import { SqlShortTermRetentionClient, type ClientOptions } from "./client.js";

const subscriptionId = z.string().min(1).describe("The subscription ID that identifies an Azure subscription.");
const resourceGroupName = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource.");
const managedInstanceName = z.string().min(1).describe("The name of the managed instance.");
const restorableDroppedDatabaseId = z
  .string()
  .min(1)
  .describe("The restorable dropped database identifier, e.g. \"testdb,131403269876900000\".");
const policyName = z
  .string()
  .min(1)
  .describe("The short term retention policy name. Should always be \"default\".");

const policyPropertiesSchema = z
  .object({
    retentionDays: z
      .number()
      .int()
      .min(0)
      .optional()
      .describe("The backup retention period in days, supporting point-in-time restore."),
  })
  .strict();

const policySchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    properties: policyPropertiesSchema.optional().describe("Properties of a short term retention policy."),
  })
  .strict();

const droppedDatabaseShape = {
  subscriptionId,
  resourceGroupName,
  managedInstanceName,
  restorableDroppedDatabaseId,
};

const policyShape = { ...droppedDatabaseShape, policyName };

export const ListByRestorableDroppedDatabaseInput = z.object(droppedDatabaseShape).strict();
export const GetPolicyInput = z.object(policyShape).strict();
export const UpdatePolicyInput = z
  .object({
    ...policyShape,
    body: policySchema.describe("The short term retention policy info."),
  })
  .strict();
export const CreateOrUpdatePolicyInput = z
  .object({
    ...policyShape,
    body: policySchema.describe("The short term retention policy info."),
  })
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

const POLICIES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/restorableDroppedDatabases/{restorableDroppedDatabaseId}/backupShortTermRetentionPolicies";

const POLICY_PATH = `${POLICIES_PATH}/{policyName}`;

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new SqlShortTermRetentionClient(options);
  return [
    {
      name: "sql_short_term_retention_list_by_restorable_dropped_database",
      description: "Gets a dropped database's short term retention policy list.",
      method: "GET",
      path: POLICIES_PATH,
      operationId:
        "ManagedRestorableDroppedDatabaseBackupShortTermRetentionPolicies_ListByRestorableDroppedDatabase",
      inputSchema: ListByRestorableDroppedDatabaseInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ListByRestorableDroppedDatabaseInput.parse(input);
        return client.listByRestorableDroppedDatabase(parsed);
      },
    },
    {
      name: "sql_short_term_retention_get",
      description: "Gets a dropped database's short term retention policy.",
      method: "GET",
      path: POLICY_PATH,
      operationId: "ManagedRestorableDroppedDatabaseBackupShortTermRetentionPolicies_Get",
      inputSchema: GetPolicyInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = GetPolicyInput.parse(input);
        return client.get(parsed);
      },
    },
    {
      name: "sql_short_term_retention_update",
      description: "Sets a database's short term retention policy.",
      method: "PATCH",
      path: POLICY_PATH,
      operationId: "ManagedRestorableDroppedDatabaseBackupShortTermRetentionPolicies_Update",
      inputSchema: UpdatePolicyInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = UpdatePolicyInput.parse(input);
        return client.update(parsed);
      },
    },
    {
      name: "sql_short_term_retention_create_or_update",
      description: "Sets a database's short term retention policy.",
      method: "PUT",
      path: POLICY_PATH,
      operationId: "ManagedRestorableDroppedDatabaseBackupShortTermRetentionPolicies_CreateOrUpdate",
      inputSchema: CreateOrUpdatePolicyInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = CreateOrUpdatePolicyInput.parse(input);
        return client.createOrUpdate(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
