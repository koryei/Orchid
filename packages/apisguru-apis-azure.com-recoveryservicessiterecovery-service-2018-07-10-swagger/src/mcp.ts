import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type EndpointSpec,
  type JsonValue,
  type OperationArgs,
  type PathParams,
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

/** Semantic MCP server exposing every operation of the Azure Site Recovery API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-recoveryservicessiterecovery-service-2018-07-10-swagger";
const SERVER_VERSION = "2018-07-10";

const subscriptionId = z.string().min(1).describe("Azure subscription identifier");
const resourceGroupName = z.string().min(1).describe("Resource group holding the vault");
const resourceName = z.string().min(1).describe("Recovery Services vault name");

/** Strict schema for a path/query/body argument set. */
function toolSchema(
  fields: Record<string, z.ZodTypeAny>
): z.ZodObject<Record<string, z.ZodTypeAny>, "strict"> {
  return z.object(fields).strict();
}

const P = {
  subscriptionId,
  resourceGroupName,
  resourceName,
  virtualMachineName: z.string().min(1).describe("Virtual machine name"),
  alertSettingName: z.string().min(1).describe("Email notification configuration name"),
  eventName: z.string().min(1).describe("Azure Site Recovery event name"),
  fabricName: z.string().min(1).describe("Fabric name"),
  logicalNetworkName: z.string().min(1).describe("Logical network name"),
  networkName: z.string().min(1).describe("Primary network name"),
  networkMappingName: z.string().min(1).describe("Network mapping ARM name"),
  protectionContainerName: z.string().min(1).describe("Protection container ARM name"),
  migrationItemName: z.string().min(1).describe("Migration item name"),
  migrationRecoveryPointName: z.string().min(1).describe("Migration recovery point name"),
  protectableItemName: z.string().min(1).describe("Protectable item name"),
  replicatedProtectedItemName: z.string().min(1).describe("Replication protected item name"),
  replicationProtectedItemName: z.string().min(1).describe("Replication protected item name"),
  recoveryPointName: z.string().min(1).describe("Recovery point name"),
  mappingName: z.string().min(1).describe("Protection container mapping name"),
  providerName: z.string().min(1).describe("Recovery services provider name"),
  storageClassificationName: z.string().min(1).describe("Storage classification name"),
  storageClassificationMappingName: z.string().min(1).describe("Storage classification mapping name"),
  vCenterName: z.string().min(1).describe("vCenter server name"),
  jobName: z.string().min(1).describe("Azure Site Recovery job name"),
  policyName: z.string().min(1).describe("Replication policy name"),
  recoveryPlanName: z.string().min(1).describe("Recovery plan name"),
  vaultSettingName: z.string().min(1).describe("Vault setting name"),
};

const Q = {
  filter: z.string().optional().describe("OData filter expression"),
  skipToken: z.string().optional().describe("Pagination token"),
  deleteOption: z.string().optional().describe("Delete option for the migration item"),
};

const bodyField = z.record(z.string(), z.unknown()).optional().describe("JSON request body payload");

/** Schema field selection per operation, keyed by operationId. */
const SCHEMA_FIELDS: Record<string, Record<string, z.ZodTypeAny>> = {};

function fields(operationId: string, keys: readonly string[], body: boolean, query: readonly string[] = []): void {
  const out: Record<string, z.ZodTypeAny> = {};
  for (const key of keys) {
    const schema = P[key as keyof typeof P];
    if (!schema) {
      throw new Error(`Unknown path parameter ${key} for ${operationId}`);
    }
    out[key] = schema;
  }
  for (const key of query) {
    const schema = Q[key as keyof typeof Q];
    if (!schema) {
      throw new Error(`Unknown query parameter ${key} for ${operationId}`);
    }
    out[key] = schema;
  }
  if (body) {
    out.body = bodyField;
  }
  SCHEMA_FIELDS[operationId] = out;
}

const SUB = ["subscriptionId", "resourceGroupName"] as const;
const VAULT_KEYS = [...SUB, "resourceName"] as const;
const FABRIC_KEYS = [...VAULT_KEYS, "fabricName"] as const;
const CONTAINER_KEYS = [...FABRIC_KEYS, "protectionContainerName"] as const;
const ITEM_KEYS = [...CONTAINER_KEYS, "replicatedProtectedItemName"] as const;
const MIGRATION_KEYS = [...CONTAINER_KEYS, "migrationItemName"] as const;
const MAPPING_KEYS = [...CONTAINER_KEYS, "mappingName"] as const;
const PLAN_KEYS = [...VAULT_KEYS, "recoveryPlanName"] as const;
const STORAGE_KEYS = [...FABRIC_KEYS, "storageClassificationName"] as const;
const PROVIDER_KEYS = [...FABRIC_KEYS, "providerName"] as const;
const V_CENTER_KEYS = [...FABRIC_KEYS, "vCenterName"] as const;
const JOB_KEYS = [...VAULT_KEYS, "jobName"] as const;
const POLICY_KEYS = [...VAULT_KEYS, "policyName"] as const;

// Collection listings.
fields("ReplicationAlertSettings_List", VAULT_KEYS, false);
fields("ReplicationEvents_List", VAULT_KEYS, false, ["filter"]);
fields("ReplicationFabrics_List", VAULT_KEYS, false);
fields("ReplicationLogicalNetworks_ListByReplicationFabrics", FABRIC_KEYS, false);
fields("ReplicationNetworks_ListByReplicationFabrics", FABRIC_KEYS, false);
fields("ReplicationNetworkMappings_ListByReplicationNetworks", [...FABRIC_KEYS, "networkName"], false);
fields("ReplicationProtectionContainers_ListByReplicationFabrics", FABRIC_KEYS, false);
fields("ReplicationMigrationItems_ListByReplicationProtectionContainers", CONTAINER_KEYS, false);
fields("MigrationRecoveryPoints_ListByReplicationMigrationItems", MIGRATION_KEYS, false);
fields("ReplicationProtectableItems_ListByReplicationProtectionContainers", CONTAINER_KEYS, false, ["filter"]);
fields("ReplicationProtectedItems_ListByReplicationProtectionContainers", CONTAINER_KEYS, false);
fields("RecoveryPoints_ListByReplicationProtectedItems", ITEM_KEYS, false);
fields("TargetComputeSizes_ListByReplicationProtectedItems", ITEM_KEYS, false);
fields("ReplicationProtectionContainerMappings_ListByReplicationProtectionContainers", CONTAINER_KEYS, false);
fields("ReplicationRecoveryServicesProviders_ListByReplicationFabrics", FABRIC_KEYS, false);
fields("ReplicationStorageClassifications_ListByReplicationFabrics", FABRIC_KEYS, false);
fields("ReplicationStorageClassificationMappings_ListByReplicationStorageClassifications", STORAGE_KEYS, false);
fields("ReplicationvCenters_ListByReplicationFabrics", FABRIC_KEYS, false);
fields("ReplicationJobs_List", VAULT_KEYS, false, ["filter"]);
fields("ReplicationMigrationItems_List", VAULT_KEYS, false, ["skipToken", "filter"]);
fields("ReplicationNetworkMappings_List", VAULT_KEYS, false);
fields("ReplicationNetworks_List", VAULT_KEYS, false);
fields("ReplicationPolicies_List", VAULT_KEYS, false);
fields("ReplicationProtectedItems_List", VAULT_KEYS, false, ["skipToken", "filter"]);
fields("ReplicationProtectionContainerMappings_List", VAULT_KEYS, false);
fields("ReplicationProtectionContainers_List", VAULT_KEYS, false);
fields("ReplicationRecoveryPlans_List", VAULT_KEYS, false);
fields("ReplicationRecoveryServicesProviders_List", VAULT_KEYS, false);
fields("ReplicationStorageClassificationMappings_List", VAULT_KEYS, false);
fields("ReplicationStorageClassifications_List", VAULT_KEYS, false);
fields("ReplicationvCenters_List", VAULT_KEYS, false);

// Single-resource reads.
fields("ReplicationEligibilityResults_List", [...SUB, "virtualMachineName"], false);
fields("ReplicationEligibilityResults_Get", [...SUB, "virtualMachineName"], false);
fields("Operations_List", SUB, false);
fields("ReplicationAlertSettings_Get", [...VAULT_KEYS, "alertSettingName"], false);
fields("ReplicationEvents_Get", [...VAULT_KEYS, "eventName"], false);
fields("ReplicationFabrics_Get", FABRIC_KEYS, false);
fields("ReplicationLogicalNetworks_Get", [...FABRIC_KEYS, "logicalNetworkName"], false);
fields("ReplicationNetworks_Get", [...FABRIC_KEYS, "networkName"], false);
fields("ReplicationNetworkMappings_Get", [...FABRIC_KEYS, "networkName", "networkMappingName"], false);
fields("ReplicationProtectionContainers_Get", CONTAINER_KEYS, false);
fields("ReplicationMigrationItems_Get", MIGRATION_KEYS, false);
fields("MigrationRecoveryPoints_Get", [...MIGRATION_KEYS, "migrationRecoveryPointName"], false);
fields("ReplicationProtectableItems_Get", [...CONTAINER_KEYS, "protectableItemName"], false);
fields("ReplicationProtectedItems_Get", ITEM_KEYS, false);
fields("RecoveryPoints_Get", [...ITEM_KEYS, "recoveryPointName"], false);
fields("ReplicationProtectionContainerMappings_Get", MAPPING_KEYS, false);
fields("ReplicationRecoveryServicesProviders_Get", PROVIDER_KEYS, false);
fields("ReplicationStorageClassifications_Get", STORAGE_KEYS, false);
fields("ReplicationStorageClassificationMappings_Get", [...STORAGE_KEYS, "storageClassificationMappingName"], false);
fields("ReplicationvCenters_Get", V_CENTER_KEYS, false);
fields("ReplicationJobs_Get", JOB_KEYS, false);
fields("ReplicationPolicies_Get", POLICY_KEYS, false);
fields("ReplicationRecoveryPlans_Get", PLAN_KEYS, false);
fields("ReplicationVaultHealth_Get", VAULT_KEYS, false);
fields("SupportedOperatingSystems_Get", VAULT_KEYS, false);
fields("ReplicationVaultSetting_List", VAULT_KEYS, false);
fields("ReplicationVaultSetting_Get", [...VAULT_KEYS, "vaultSettingName"], false);

// Mutations.
fields("ReplicationAlertSettings_Create", [...VAULT_KEYS, "alertSettingName"], true);
fields("ReplicationFabrics_Create", FABRIC_KEYS, true);
fields("ReplicationFabrics_Purge", FABRIC_KEYS, false);
fields("ReplicationFabrics_CheckConsistency", FABRIC_KEYS, false);
fields("ReplicationFabrics_MigrateToAad", FABRIC_KEYS, false);
fields("ReplicationFabrics_ReassociateGateway", FABRIC_KEYS, true);
fields("ReplicationFabrics_Delete", FABRIC_KEYS, false);
fields("ReplicationFabrics_RenewCertificate", FABRIC_KEYS, true);
fields("ReplicationNetworkMappings_Create", [...FABRIC_KEYS, "networkName", "networkMappingName"], true);
fields("ReplicationNetworkMappings_Update", [...FABRIC_KEYS, "networkName", "networkMappingName"], true);
fields("ReplicationNetworkMappings_Delete", [...FABRIC_KEYS, "networkName", "networkMappingName"], false);
fields("ReplicationProtectionContainers_Create", CONTAINER_KEYS, true);
fields("ReplicationProtectionContainers_DiscoverProtectableItem", CONTAINER_KEYS, true);
fields("ReplicationProtectionContainers_Delete", CONTAINER_KEYS, false);
fields("ReplicationProtectionContainers_SwitchProtection", CONTAINER_KEYS, true);
fields("ReplicationMigrationItems_Create", MIGRATION_KEYS, true);
fields("ReplicationMigrationItems_Update", MIGRATION_KEYS, true);
fields("ReplicationMigrationItems_Delete", MIGRATION_KEYS, false, ["deleteOption"]);
fields("ReplicationMigrationItems_Migrate", MIGRATION_KEYS, true);
fields("ReplicationMigrationItems_TestMigrate", MIGRATION_KEYS, true);
fields("ReplicationMigrationItems_TestMigrateCleanup", MIGRATION_KEYS, true);
fields("ReplicationProtectedItems_Create", ITEM_KEYS, true);
fields("ReplicationProtectedItems_Update", ITEM_KEYS, true);
fields("ReplicationProtectedItems_Purge", ITEM_KEYS, false);
fields("ReplicationProtectedItems_ResolveHealthErrors", ITEM_KEYS, true);
fields("ReplicationProtectedItems_AddDisks", ITEM_KEYS, true);
fields("ReplicationProtectedItems_ApplyRecoveryPoint", ITEM_KEYS, true);
fields("ReplicationProtectedItems_FailoverCommit", ITEM_KEYS, false);
fields("ReplicationProtectedItems_PlannedFailover", ITEM_KEYS, true);
fields("ReplicationProtectedItems_Reprotect", ITEM_KEYS, true);
fields("ReplicationProtectedItems_Delete", ITEM_KEYS, true);
fields("ReplicationProtectedItems_RemoveDisks", ITEM_KEYS, true);
fields("ReplicationProtectedItems_RepairReplication", ITEM_KEYS, false);
fields("ReplicationProtectedItems_TestFailover", ITEM_KEYS, true);
fields("ReplicationProtectedItems_TestFailoverCleanup", ITEM_KEYS, true);
fields("ReplicationProtectedItems_UnplannedFailover", ITEM_KEYS, true);
fields("ReplicationProtectedItems_UpdateMobilityService", [...CONTAINER_KEYS, "replicationProtectedItemName"], true);
fields("ReplicationProtectionContainerMappings_Create", MAPPING_KEYS, true);
fields("ReplicationProtectionContainerMappings_Update", MAPPING_KEYS, true);
fields("ReplicationProtectionContainerMappings_Purge", MAPPING_KEYS, false);
fields("ReplicationProtectionContainerMappings_Delete", MAPPING_KEYS, true);
fields("ReplicationRecoveryServicesProviders_Create", PROVIDER_KEYS, true);
fields("ReplicationRecoveryServicesProviders_Purge", PROVIDER_KEYS, false);
fields("ReplicationRecoveryServicesProviders_RefreshProvider", PROVIDER_KEYS, false);
fields("ReplicationRecoveryServicesProviders_Delete", PROVIDER_KEYS, false);
fields("ReplicationStorageClassificationMappings_Create", [...STORAGE_KEYS, "storageClassificationMappingName"], true);
fields("ReplicationStorageClassificationMappings_Delete", [...STORAGE_KEYS, "storageClassificationMappingName"], false);
fields("ReplicationvCenters_Create", V_CENTER_KEYS, true);
fields("ReplicationvCenters_Update", V_CENTER_KEYS, true);
fields("ReplicationvCenters_Delete", V_CENTER_KEYS, false);
fields("ReplicationJobs_Export", VAULT_KEYS, true);
fields("ReplicationJobs_Cancel", JOB_KEYS, false);
fields("ReplicationJobs_Restart", JOB_KEYS, false);
fields("ReplicationJobs_Resume", JOB_KEYS, true);
fields("ReplicationPolicies_Create", POLICY_KEYS, true);
fields("ReplicationPolicies_Update", POLICY_KEYS, true);
fields("ReplicationPolicies_Delete", POLICY_KEYS, false);
fields("ReplicationRecoveryPlans_Create", PLAN_KEYS, true);
fields("ReplicationRecoveryPlans_Update", PLAN_KEYS, true);
fields("ReplicationRecoveryPlans_Delete", PLAN_KEYS, false);
fields("ReplicationRecoveryPlans_FailoverCommit", PLAN_KEYS, false);
fields("ReplicationRecoveryPlans_PlannedFailover", PLAN_KEYS, true);
fields("ReplicationRecoveryPlans_Reprotect", PLAN_KEYS, false);
fields("ReplicationRecoveryPlans_TestFailover", PLAN_KEYS, true);
fields("ReplicationRecoveryPlans_TestFailoverCleanup", PLAN_KEYS, true);
fields("ReplicationRecoveryPlans_UnplannedFailover", PLAN_KEYS, true);
fields("ReplicationVaultHealth_Refresh", VAULT_KEYS, false);
fields("ReplicationVaultSetting_Create", [...VAULT_KEYS, "vaultSettingName"], true);

/** Tool name derived from an operationId (`ReplicationFabrics_Get` -> `replication_fabrics_get`). */
export function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

function describeEndpoint(endpoint: EndpointSpec): string {
  return `Azure Site Recovery ${endpoint.operationId} (${endpoint.method} ${endpoint.path}).`;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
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

function splitArgs(parsed: Record<string, unknown>, endpoint: EndpointSpec): OperationArgs {
  const pathParams: PathParams = {};
  const query: Record<string, string> = {};
  const args: OperationArgs = {};
  for (const [key, value] of Object.entries(parsed)) {
    if (value === undefined) {
      continue;
    }
    if (key === "body") {
      args.body = value as JsonValue;
    } else if (endpoint.path.includes(`{${key}}`)) {
      pathParams[key] = value as string;
    } else {
      query[key] = String(value);
    }
  }
  args.path = pathParams;
  args.query = query;
  return args;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint): McpTool => {
    const fieldMap = SCHEMA_FIELDS[endpoint.operationId] ?? {};
    const schema = toolSchema(fieldMap);
    return {
      name: toolName(endpoint.operationId),
      description: describeEndpoint(endpoint),
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: (input) =>
        run(schema, input, async (parsed): Promise<unknown> =>
          client.request(endpoint, splitArgs(parsed as Record<string, unknown>, endpoint))
        ),
    };
  });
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
