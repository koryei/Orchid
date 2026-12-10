import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AccessUri,
  type ClientOptions,
  type Disk,
  type DiskList,
  type DiskUpdate,
  type GrantAccessData,
  type OperationStatusResponse,
  type Snapshot,
  type SnapshotList,
  type SnapshotUpdate,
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

/** Semantic MCP server exposing every operation of the Azure Compute Disk API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-compute-disk-2016-04-30-preview-swagger";
const SERVER_VERSION = "2016-04-30-preview";

const subscriptionId = z.string().min(1).describe("Azure subscription id");
const resourceGroupName = z.string().min(1).describe("Azure resource group name");
const diskName = z.string().min(1).max(80).describe("Managed disk name");
const snapshotName = z.string().min(1).describe("Snapshot name");
const tags = z.record(z.string()).optional().describe("Resource tags");

const sourceVault = z.object({ id: z.string().optional() }).strict();
const encryptionSettings = z
  .object({
    diskEncryptionKey: z
      .object({ secretUrl: z.string().min(1), sourceVault })
      .strict()
      .optional(),
    enabled: z.boolean().optional(),
    keyEncryptionKey: z.object({ keyUrl: z.string().min(1), sourceVault }).strict().optional(),
  })
  .strict();

const creationData = z
  .object({
    createOption: z.enum(["Empty", "Attach", "FromImage", "Import", "Copy", "Restore"]),
    imageReference: z
      .object({ id: z.string().min(1), lun: z.number().int().optional() })
      .strict()
      .optional(),
    sourceResourceId: z.string().optional(),
    sourceUri: z.string().optional(),
    storageAccountId: z.string().optional(),
  })
  .strict();

const diskProperties = z
  .object({
    accountType: z.enum(["Standard_LRS", "Premium_LRS"]).optional(),
    creationData,
    diskSizeGB: z.number().int().optional(),
    encryptionSettings: encryptionSettings.optional(),
    osType: z.enum(["Windows", "Linux"]).optional(),
  })
  .strict();

const diskUpdateProperties = diskProperties.partial().strict();

const diskBody = z
  .object({
    location: z.string().min(1).describe("Azure region, e.g. westus"),
    tags,
    properties: diskProperties.optional(),
  })
  .strict();

const diskUpdateBody = z
  .object({ tags, properties: diskUpdateProperties.optional() })
  .strict();

const snapshotBody = z
  .object({
    location: z.string().min(1).describe("Azure region, e.g. westus"),
    tags,
    properties: diskProperties.optional(),
  })
  .strict();

const snapshotUpdateBody = z
  .object({ tags, properties: diskUpdateProperties.optional() })
  .strict();

const grantAccessBody = z
  .object({
    access: z.enum(["None", "Read"]).describe("Requested access level"),
    durationInSeconds: z.number().int().min(1).describe("SAS lifetime in seconds"),
  })
  .strict();

const subscriptionOnly = z.object({ subscriptionId }).strict();
const groupOnly = z.object({ subscriptionId, resourceGroupName }).strict();
const diskRef = z.object({ subscriptionId, resourceGroupName, diskName }).strict();
const snapshotRef = z.object({ subscriptionId, resourceGroupName, snapshotName }).strict();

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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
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
      name: "disks_list",
      description: "Lists all the disks under a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/disks",
      operationId: "Disks_List",
      inputSchema: subscriptionOnly,
      handler: (input) =>
        run(subscriptionOnly, input, async (p): Promise<DiskList> => client.listDisks(p.subscriptionId)),
    },
    {
      name: "snapshots_list",
      description: "Lists snapshots under a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/snapshots",
      operationId: "Snapshots_List",
      inputSchema: subscriptionOnly,
      handler: (input) =>
        run(
          subscriptionOnly,
          input,
          async (p): Promise<SnapshotList> => client.listSnapshots(p.subscriptionId)
        ),
    },
    {
      name: "disks_list_by_resource_group",
      description: "Lists all the disks under a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks",
      operationId: "Disks_ListByResourceGroup",
      inputSchema: groupOnly,
      handler: (input) =>
        run(
          groupOnly,
          input,
          async (p): Promise<DiskList> =>
            client.listDisksByResourceGroup(p.subscriptionId, p.resourceGroupName)
        ),
    },
    {
      name: "disks_get",
      description: "Gets information about a disk.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}",
      operationId: "Disks_Get",
      inputSchema: diskRef,
      handler: (input) =>
        run(diskRef, input, async (p): Promise<Disk> =>
          client.getDisk(p.subscriptionId, p.resourceGroupName, p.diskName)
        ),
    },
    {
      name: "disks_create_or_update",
      description: "Creates or updates a disk.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}",
      operationId: "Disks_CreateOrUpdate",
      inputSchema: diskRef.extend({ body: diskBody }).strict(),
      handler: (input) =>
        run(
          diskRef.extend({ body: diskBody }).strict(),
          input,
          async (p): Promise<Disk> =>
            client.createOrUpdateDisk(
              p.subscriptionId,
              p.resourceGroupName,
              p.diskName,
              p.body as Disk
            )
        ),
    },
    {
      name: "disks_update",
      description: "Updates (patches) a disk.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}",
      operationId: "Disks_Update",
      inputSchema: diskRef.extend({ body: diskUpdateBody }).strict(),
      handler: (input) =>
        run(
          diskRef.extend({ body: diskUpdateBody }).strict(),
          input,
          async (p): Promise<Disk> =>
            client.updateDisk(
              p.subscriptionId,
              p.resourceGroupName,
              p.diskName,
              p.body as DiskUpdate
            )
        ),
    },
    {
      name: "disks_delete",
      description: "Deletes a disk.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}",
      operationId: "Disks_Delete",
      inputSchema: diskRef,
      handler: (input) =>
        run(diskRef, input, (p): Promise<OperationStatusResponse | undefined> =>
          client.deleteDisk(p.subscriptionId, p.resourceGroupName, p.diskName)
        ),
    },
    {
      name: "disks_grant_access",
      description: "Grants access to a disk and returns a SAS uri.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}/beginGetAccess",
      operationId: "Disks_GrantAccess",
      inputSchema: diskRef.extend({ body: grantAccessBody }).strict(),
      handler: (input) =>
        run(
          diskRef.extend({ body: grantAccessBody }).strict(),
          input,
          async (p): Promise<AccessUri> =>
            client.grantDiskAccess(
              p.subscriptionId,
              p.resourceGroupName,
              p.diskName,
              p.body as GrantAccessData
            )
        ),
    },
    {
      name: "disks_revoke_access",
      description: "Revokes access to a disk.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}/endGetAccess",
      operationId: "Disks_RevokeAccess",
      inputSchema: diskRef,
      handler: (input) =>
        run(diskRef, input, (p): Promise<OperationStatusResponse | undefined> =>
          client.revokeDiskAccess(p.subscriptionId, p.resourceGroupName, p.diskName)
        ),
    },
    {
      name: "snapshots_list_by_resource_group",
      description: "Lists snapshots under a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots",
      operationId: "Snapshots_ListByResourceGroup",
      inputSchema: groupOnly,
      handler: (input) =>
        run(
          groupOnly,
          input,
          async (p): Promise<SnapshotList> =>
            client.listSnapshotsByResourceGroup(p.subscriptionId, p.resourceGroupName)
        ),
    },
    {
      name: "snapshots_get",
      description: "Gets information about a snapshot.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}",
      operationId: "Snapshots_Get",
      inputSchema: snapshotRef,
      handler: (input) =>
        run(snapshotRef, input, async (p): Promise<Snapshot> =>
          client.getSnapshot(p.subscriptionId, p.resourceGroupName, p.snapshotName)
        ),
    },
    {
      name: "snapshots_create_or_update",
      description: "Creates or updates a snapshot.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}",
      operationId: "Snapshots_CreateOrUpdate",
      inputSchema: snapshotRef.extend({ body: snapshotBody }).strict(),
      handler: (input) =>
        run(
          snapshotRef.extend({ body: snapshotBody }).strict(),
          input,
          async (p): Promise<Snapshot> =>
            client.createOrUpdateSnapshot(
              p.subscriptionId,
              p.resourceGroupName,
              p.snapshotName,
              p.body as Snapshot
            )
        ),
    },
    {
      name: "snapshots_update",
      description: "Updates (patches) a snapshot.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}",
      operationId: "Snapshots_Update",
      inputSchema: snapshotRef.extend({ body: snapshotUpdateBody }).strict(),
      handler: (input) =>
        run(
          snapshotRef.extend({ body: snapshotUpdateBody }).strict(),
          input,
          async (p): Promise<Snapshot> =>
            client.updateSnapshot(
              p.subscriptionId,
              p.resourceGroupName,
              p.snapshotName,
              p.body as SnapshotUpdate
            )
        ),
    },
    {
      name: "snapshots_delete",
      description: "Deletes a snapshot.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}",
      operationId: "Snapshots_Delete",
      inputSchema: snapshotRef,
      handler: (input) =>
        run(snapshotRef, input, (p): Promise<OperationStatusResponse | undefined> =>
          client.deleteSnapshot(p.subscriptionId, p.resourceGroupName, p.snapshotName)
        ),
    },
    {
      name: "snapshots_grant_access",
      description: "Grants access to a snapshot and returns a SAS uri.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}/beginGetAccess",
      operationId: "Snapshots_GrantAccess",
      inputSchema: snapshotRef.extend({ body: grantAccessBody }).strict(),
      handler: (input) =>
        run(
          snapshotRef.extend({ body: grantAccessBody }).strict(),
          input,
          async (p): Promise<AccessUri> =>
            client.grantSnapshotAccess(
              p.subscriptionId,
              p.resourceGroupName,
              p.snapshotName,
              p.body as GrantAccessData
            )
        ),
    },
    {
      name: "snapshots_revoke_access",
      description: "Revokes access to a snapshot.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}/endGetAccess",
      operationId: "Snapshots_RevokeAccess",
      inputSchema: snapshotRef,
      handler: (input) =>
        run(snapshotRef, input, (p): Promise<OperationStatusResponse | undefined> =>
          client.revokeSnapshotAccess(p.subscriptionId, p.resourceGroupName, p.snapshotName)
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
