import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AccessUri,
  type ClientOptions,
  type Disk,
  type DiskEncryptionSet,
  type DiskEncryptionSetList,
  type DiskList,
  type GrantAccessData,
  type Snapshot,
  type SnapshotList,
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

/** Semantic MCP server exposing every operation of the Azure Compute Disk RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-compute-disk-2019-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.Compute";
const GROUP_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute";
const DISK_SET_PATH = `${GROUP_BASE}/diskEncryptionSets/{diskEncryptionSetName}`;
const DISK_PATH = `${GROUP_BASE}/disks/{diskName}`;
const SNAPSHOT_PATH = `${GROUP_BASE}/snapshots/{snapshotName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-07-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group");

const diskNameSchema = z
  .string()
  .min(1)
  .max(80)
  .describe("The name of the managed disk; a-z, A-Z, 0-9 and _ are supported");

const snapshotNameSchema = z
  .string()
  .min(1)
  .max(80)
  .describe("The name of the snapshot; a-z, A-Z, 0-9 and _ are supported");

const diskEncryptionSetNameSchema = z
  .string()
  .min(1)
  .max(80)
  .describe("The name of the disk encryption set; a-z, A-Z, 0-9 and _ are supported");

const jsonObjectSchema = z.record(z.string(), z.unknown()).describe("Azure ARM resource payload");

const grantAccessDataSchema = z
  .object({
    access: z.enum(["None", "Read", "Write"]).describe("Access level granted by the SAS"),
    durationInSeconds: z
      .number()
      .int()
      .nonnegative()
      .describe("Time duration in seconds until the SAS access expires"),
  })
  .strict()
  .describe("Data used for requesting a SAS");

const subscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const groupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const diskSetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    diskEncryptionSetName: diskEncryptionSetNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const diskSetBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    diskEncryptionSetName: diskEncryptionSetNameSchema,
    body: jsonObjectSchema.describe("Disk encryption set object supplied in the body"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const diskSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    diskName: diskNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const diskBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    diskName: diskNameSchema,
    body: jsonObjectSchema.describe("Disk object supplied in the body"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const diskGrantSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    diskName: diskNameSchema,
    body: grantAccessDataSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const snapshotSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    snapshotName: snapshotNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const snapshotBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    snapshotName: snapshotNameSchema,
    body: jsonObjectSchema.describe("Snapshot object supplied in the body"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const snapshotGrantSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    snapshotName: snapshotNameSchema,
    body: grantAccessDataSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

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
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "disk_encryption_sets_list",
      description: `Lists all the disk encryption sets under a subscription from GET ${SUBSCRIPTION_BASE}/diskEncryptionSets.`,
      method: "GET",
      path: `${SUBSCRIPTION_BASE}/diskEncryptionSets`,
      operationId: "DiskEncryptionSets_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, (parsed): Promise<DiskEncryptionSetList> =>
          client.diskEncryptionSetsList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "disks_list",
      description: `Lists all the disks under a subscription from GET ${SUBSCRIPTION_BASE}/disks.`,
      method: "GET",
      path: `${SUBSCRIPTION_BASE}/disks`,
      operationId: "Disks_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, (parsed): Promise<DiskList> =>
          client.disksList({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "snapshots_list",
      description: `Lists snapshots under a subscription from GET ${SUBSCRIPTION_BASE}/snapshots.`,
      method: "GET",
      path: `${SUBSCRIPTION_BASE}/snapshots`,
      operationId: "Snapshots_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, (parsed): Promise<SnapshotList> =>
          client.snapshotsList({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "disk_encryption_sets_list_by_resource_group",
      description: `Lists all the disk encryption sets under a resource group from GET ${GROUP_BASE}/diskEncryptionSets.`,
      method: "GET",
      path: `${GROUP_BASE}/diskEncryptionSets`,
      operationId: "DiskEncryptionSets_ListByResourceGroup",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, (parsed): Promise<DiskEncryptionSetList> =>
          client.diskEncryptionSetsListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "disk_encryption_sets_delete",
      description: `Deletes a disk encryption set from DELETE ${DISK_SET_PATH}.`,
      method: "DELETE",
      path: DISK_SET_PATH,
      operationId: "DiskEncryptionSets_Delete",
      inputSchema: diskSetSchema,
      handler: (input) =>
        run(diskSetSchema, input, (parsed): Promise<void> =>
          client.diskEncryptionSetsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            diskEncryptionSetName: parsed.diskEncryptionSetName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "disk_encryption_sets_get",
      description: `Gets information about a disk encryption set from GET ${DISK_SET_PATH}.`,
      method: "GET",
      path: DISK_SET_PATH,
      operationId: "DiskEncryptionSets_Get",
      inputSchema: diskSetSchema,
      handler: (input) =>
        run(diskSetSchema, input, (parsed): Promise<DiskEncryptionSet> =>
          client.diskEncryptionSetsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            diskEncryptionSetName: parsed.diskEncryptionSetName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "disk_encryption_sets_update",
      description: `Updates (patches) a disk encryption set from PATCH ${DISK_SET_PATH}.`,
      method: "PATCH",
      path: DISK_SET_PATH,
      operationId: "DiskEncryptionSets_Update",
      inputSchema: diskSetBodySchema,
      handler: (input) =>
        run(diskSetBodySchema, input, (parsed): Promise<DiskEncryptionSet> =>
          client.diskEncryptionSetsUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              diskEncryptionSetName: parsed.diskEncryptionSetName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "disk_encryption_sets_create_or_update",
      description: `Creates or updates a disk encryption set from PUT ${DISK_SET_PATH}.`,
      method: "PUT",
      path: DISK_SET_PATH,
      operationId: "DiskEncryptionSets_CreateOrUpdate",
      inputSchema: diskSetBodySchema,
      handler: (input) =>
        run(diskSetBodySchema, input, (parsed): Promise<DiskEncryptionSet> =>
          client.diskEncryptionSetsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              diskEncryptionSetName: parsed.diskEncryptionSetName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "disks_list_by_resource_group",
      description: `Lists all the disks under a resource group from GET ${GROUP_BASE}/disks.`,
      method: "GET",
      path: `${GROUP_BASE}/disks`,
      operationId: "Disks_ListByResourceGroup",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, (parsed): Promise<DiskList> =>
          client.disksListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "disks_delete",
      description: `Deletes a disk from DELETE ${DISK_PATH}.`,
      method: "DELETE",
      path: DISK_PATH,
      operationId: "Disks_Delete",
      inputSchema: diskSchema,
      handler: (input) =>
        run(diskSchema, input, (parsed): Promise<void> =>
          client.disksDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            diskName: parsed.diskName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "disks_get",
      description: `Gets information about a disk from GET ${DISK_PATH}.`,
      method: "GET",
      path: DISK_PATH,
      operationId: "Disks_Get",
      inputSchema: diskSchema,
      handler: (input) =>
        run(diskSchema, input, (parsed): Promise<Disk> =>
          client.disksGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            diskName: parsed.diskName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "disks_update",
      description: `Updates (patches) a disk from PATCH ${DISK_PATH}.`,
      method: "PATCH",
      path: DISK_PATH,
      operationId: "Disks_Update",
      inputSchema: diskBodySchema,
      handler: (input) =>
        run(diskBodySchema, input, (parsed): Promise<Disk> =>
          client.disksUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              diskName: parsed.diskName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "disks_create_or_update",
      description: `Creates or updates a disk from PUT ${DISK_PATH}.`,
      method: "PUT",
      path: DISK_PATH,
      operationId: "Disks_CreateOrUpdate",
      inputSchema: diskBodySchema,
      handler: (input) =>
        run(diskBodySchema, input, (parsed): Promise<Disk> =>
          client.disksCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              diskName: parsed.diskName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "disks_grant_access",
      description: `Grants access to a disk from POST ${DISK_PATH}/beginGetAccess.`,
      method: "POST",
      path: `${DISK_PATH}/beginGetAccess`,
      operationId: "Disks_GrantAccess",
      inputSchema: diskGrantSchema,
      handler: (input) =>
        run(diskGrantSchema, input, (parsed): Promise<AccessUri | undefined> =>
          client.disksGrantAccess(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              diskName: parsed.diskName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as GrantAccessData
          )
        ),
    },
    {
      name: "disks_revoke_access",
      description: `Revokes access to a disk from POST ${DISK_PATH}/endGetAccess.`,
      method: "POST",
      path: `${DISK_PATH}/endGetAccess`,
      operationId: "Disks_RevokeAccess",
      inputSchema: diskSchema,
      handler: (input) =>
        run(diskSchema, input, (parsed): Promise<void> =>
          client.disksRevokeAccess({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            diskName: parsed.diskName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "snapshots_list_by_resource_group",
      description: `Lists snapshots under a resource group from GET ${GROUP_BASE}/snapshots.`,
      method: "GET",
      path: `${GROUP_BASE}/snapshots`,
      operationId: "Snapshots_ListByResourceGroup",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, (parsed): Promise<SnapshotList> =>
          client.snapshotsListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "snapshots_delete",
      description: `Deletes a snapshot from DELETE ${SNAPSHOT_PATH}.`,
      method: "DELETE",
      path: SNAPSHOT_PATH,
      operationId: "Snapshots_Delete",
      inputSchema: snapshotSchema,
      handler: (input) =>
        run(snapshotSchema, input, (parsed): Promise<void> =>
          client.snapshotsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            snapshotName: parsed.snapshotName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "snapshots_get",
      description: `Gets information about a snapshot from GET ${SNAPSHOT_PATH}.`,
      method: "GET",
      path: SNAPSHOT_PATH,
      operationId: "Snapshots_Get",
      inputSchema: snapshotSchema,
      handler: (input) =>
        run(snapshotSchema, input, (parsed): Promise<Snapshot> =>
          client.snapshotsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            snapshotName: parsed.snapshotName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "snapshots_update",
      description: `Updates (patches) a snapshot from PATCH ${SNAPSHOT_PATH}.`,
      method: "PATCH",
      path: SNAPSHOT_PATH,
      operationId: "Snapshots_Update",
      inputSchema: snapshotBodySchema,
      handler: (input) =>
        run(snapshotBodySchema, input, (parsed): Promise<Snapshot> =>
          client.snapshotsUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              snapshotName: parsed.snapshotName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "snapshots_create_or_update",
      description: `Creates or updates a snapshot from PUT ${SNAPSHOT_PATH}.`,
      method: "PUT",
      path: SNAPSHOT_PATH,
      operationId: "Snapshots_CreateOrUpdate",
      inputSchema: snapshotBodySchema,
      handler: (input) =>
        run(snapshotBodySchema, input, (parsed): Promise<Snapshot> =>
          client.snapshotsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              snapshotName: parsed.snapshotName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "snapshots_grant_access",
      description: `Grants access to a snapshot from POST ${SNAPSHOT_PATH}/beginGetAccess.`,
      method: "POST",
      path: `${SNAPSHOT_PATH}/beginGetAccess`,
      operationId: "Snapshots_GrantAccess",
      inputSchema: snapshotGrantSchema,
      handler: (input) =>
        run(snapshotGrantSchema, input, (parsed): Promise<AccessUri | undefined> =>
          client.snapshotsGrantAccess(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              snapshotName: parsed.snapshotName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as GrantAccessData
          )
        ),
    },
    {
      name: "snapshots_revoke_access",
      description: `Revokes access to a snapshot from POST ${SNAPSHOT_PATH}/endGetAccess.`,
      method: "POST",
      path: `${SNAPSHOT_PATH}/endGetAccess`,
      operationId: "Snapshots_RevokeAccess",
      inputSchema: snapshotSchema,
      handler: (input) =>
        run(snapshotSchema, input, (parsed): Promise<void> =>
          client.snapshotsRevokeAccess({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            snapshotName: parsed.snapshotName,
            apiVersion: parsed.apiVersion,
          })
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
