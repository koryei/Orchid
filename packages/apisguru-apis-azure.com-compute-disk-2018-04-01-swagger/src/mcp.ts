import { z } from "zod";
import {
  ApiError,
  DiskClient,
  type ClientOptions,
  type AccessUri,
  type Disk,
  type DiskList,
  type DiskUpdate,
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

/** Semantic MCP server exposing every operation of the Disk Resource Provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-compute-disk-2018-04-01-swagger";
const SERVER_VERSION = "2018-04-01";

const DISKS_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}";
const SNAPSHOTS_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}";

const subscriptionId = z.string().min(1).describe("Microsoft Azure subscription identifier");
const resourceGroupName = z.string().min(1).describe("Name of the resource group");
const diskName = z.string().min(1).describe("Name of the managed disk");
const snapshotName = z.string().min(1).describe("Name of the snapshot");

const subscriptionSchema = z.object({ subscriptionId }).strict();
const resourceGroupSchema = z.object({ subscriptionId, resourceGroupName }).strict();
const diskNameSchema = z.object({ subscriptionId, resourceGroupName, diskName }).strict();
const snapshotNameSchema = z.object({ subscriptionId, resourceGroupName, snapshotName }).strict();
const grantAccessSchema = diskNameSchema
  .extend({
    access: z.enum(["None", "Read"]).describe("Requested access level"),
    durationInSeconds: z.number().int().nonnegative().describe("Seconds until the SAS access expires"),
  })
  .strict();
const snapshotGrantAccessSchema = snapshotNameSchema
  .extend({
    access: z.enum(["None", "Read"]).describe("Requested access level"),
    durationInSeconds: z.number().int().nonnegative().describe("Seconds until the SAS access expires"),
  })
  .strict();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const diskPayloadSchema = z.custom<Disk>(
  (value) => isRecord(value) && typeof value.location === "string" && value.location.length > 0,
  "Disk payload must be an object with a non-empty location"
);
const snapshotPayloadSchema = z.custom<Snapshot>(
  (value) => isRecord(value) && typeof value.location === "string" && value.location.length > 0,
  "Snapshot payload must be an object with a non-empty location"
);
const diskUpdateSchema = z.custom<DiskUpdate>(isRecord, "Disk update payload must be an object");
const snapshotUpdateSchema = z.custom<SnapshotUpdate>(isRecord, "Snapshot update payload must be an object");

const diskBodySchema = diskNameSchema.extend({ body: diskPayloadSchema }).strict();
const snapshotBodySchema = snapshotNameSchema.extend({ body: snapshotPayloadSchema }).strict();
const diskUpdateBodySchema = diskNameSchema.extend({ body: diskUpdateSchema }).strict();
const snapshotUpdateBodySchema = snapshotNameSchema.extend({ body: snapshotUpdateSchema }).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? {});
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
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: DiskClient): readonly McpTool[] {
  return [
    {
      name: "disks_list",
      description: "Lists all the disks under a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/disks",
      operationId: "Disks_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, (p): Promise<DiskList> => client.listDisks(p.subscriptionId)),
    },
    {
      name: "snapshots_list",
      description: "Lists snapshots under a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/snapshots",
      operationId: "Snapshots_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, (p): Promise<SnapshotList> => client.listSnapshots(p.subscriptionId)),
    },
    {
      name: "disks_list_by_resource_group",
      description: "Lists all the disks under a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks",
      operationId: "Disks_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, (p): Promise<DiskList> =>
          client.listDisksByResourceGroup(p.subscriptionId, p.resourceGroupName)
        ),
    },
    {
      name: "disks_delete",
      description: "Deletes a disk.",
      method: "DELETE",
      path: DISKS_PREFIX,
      operationId: "Disks_Delete",
      inputSchema: diskNameSchema,
      handler: (input) =>
        run(diskNameSchema, input, (p): Promise<void> =>
          client.deleteDisk(p.subscriptionId, p.resourceGroupName, p.diskName)
        ),
    },
    {
      name: "disks_get",
      description: "Gets information about a disk.",
      method: "GET",
      path: DISKS_PREFIX,
      operationId: "Disks_Get",
      inputSchema: diskNameSchema,
      handler: (input) =>
        run(diskNameSchema, input, (p): Promise<Disk> =>
          client.getDisk(p.subscriptionId, p.resourceGroupName, p.diskName)
        ),
    },
    {
      name: "disks_update",
      description: "Updates (patches) a disk.",
      method: "PATCH",
      path: DISKS_PREFIX,
      operationId: "Disks_Update",
      inputSchema: diskUpdateBodySchema,
      handler: (input) =>
        run(diskUpdateBodySchema, input, (p): Promise<Disk> =>
          client.updateDisk(p.subscriptionId, p.resourceGroupName, p.diskName, p.body)
        ),
    },
    {
      name: "disks_create_or_update",
      description: "Creates or updates a disk.",
      method: "PUT",
      path: DISKS_PREFIX,
      operationId: "Disks_CreateOrUpdate",
      inputSchema: diskBodySchema,
      handler: (input) =>
        run(diskBodySchema, input, (p): Promise<Disk> =>
          client.createOrUpdateDisk(p.subscriptionId, p.resourceGroupName, p.diskName, p.body)
        ),
    },
    {
      name: "disks_grant_access",
      description: "Grants access to a disk and returns the SAS uri.",
      method: "POST",
      path: `${DISKS_PREFIX}/beginGetAccess`,
      operationId: "Disks_GrantAccess",
      inputSchema: grantAccessSchema,
      handler: (input) =>
        run(grantAccessSchema, input, (p): Promise<AccessUri> =>
          client.grantDiskAccess(p.subscriptionId, p.resourceGroupName, p.diskName, {
            access: p.access,
            durationInSeconds: p.durationInSeconds,
          })
        ),
    },
    {
      name: "disks_revoke_access",
      description: "Revokes access to a disk.",
      method: "POST",
      path: `${DISKS_PREFIX}/endGetAccess`,
      operationId: "Disks_RevokeAccess",
      inputSchema: diskNameSchema,
      handler: (input) =>
        run(diskNameSchema, input, (p): Promise<void> =>
          client.revokeDiskAccess(p.subscriptionId, p.resourceGroupName, p.diskName)
        ),
    },
    {
      name: "snapshots_list_by_resource_group",
      description: "Lists snapshots under a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots",
      operationId: "Snapshots_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, (p): Promise<SnapshotList> =>
          client.listSnapshotsByResourceGroup(p.subscriptionId, p.resourceGroupName)
        ),
    },
    {
      name: "snapshots_delete",
      description: "Deletes a snapshot.",
      method: "DELETE",
      path: SNAPSHOTS_PREFIX,
      operationId: "Snapshots_Delete",
      inputSchema: snapshotNameSchema,
      handler: (input) =>
        run(snapshotNameSchema, input, (p): Promise<void> =>
          client.deleteSnapshot(p.subscriptionId, p.resourceGroupName, p.snapshotName)
        ),
    },
    {
      name: "snapshots_get",
      description: "Gets information about a snapshot.",
      method: "GET",
      path: SNAPSHOTS_PREFIX,
      operationId: "Snapshots_Get",
      inputSchema: snapshotNameSchema,
      handler: (input) =>
        run(snapshotNameSchema, input, (p): Promise<Snapshot> =>
          client.getSnapshot(p.subscriptionId, p.resourceGroupName, p.snapshotName)
        ),
    },
    {
      name: "snapshots_update",
      description: "Updates (patches) a snapshot.",
      method: "PATCH",
      path: SNAPSHOTS_PREFIX,
      operationId: "Snapshots_Update",
      inputSchema: snapshotUpdateBodySchema,
      handler: (input) =>
        run(snapshotUpdateBodySchema, input, (p): Promise<Snapshot> =>
          client.updateSnapshot(p.subscriptionId, p.resourceGroupName, p.snapshotName, p.body)
        ),
    },
    {
      name: "snapshots_create_or_update",
      description: "Creates or updates a snapshot.",
      method: "PUT",
      path: SNAPSHOTS_PREFIX,
      operationId: "Snapshots_CreateOrUpdate",
      inputSchema: snapshotBodySchema,
      handler: (input) =>
        run(snapshotBodySchema, input, (p): Promise<Snapshot> =>
          client.createOrUpdateSnapshot(p.subscriptionId, p.resourceGroupName, p.snapshotName, p.body)
        ),
    },
    {
      name: "snapshots_grant_access",
      description: "Grants access to a snapshot and returns the SAS uri.",
      method: "POST",
      path: `${SNAPSHOTS_PREFIX}/beginGetAccess`,
      operationId: "Snapshots_GrantAccess",
      inputSchema: snapshotGrantAccessSchema,
      handler: (input) =>
        run(snapshotGrantAccessSchema, input, (p): Promise<AccessUri> =>
          client.grantSnapshotAccess(p.subscriptionId, p.resourceGroupName, p.snapshotName, {
            access: p.access,
            durationInSeconds: p.durationInSeconds,
          })
        ),
    },
    {
      name: "snapshots_revoke_access",
      description: "Revokes access to a snapshot.",
      method: "POST",
      path: `${SNAPSHOTS_PREFIX}/endGetAccess`,
      operationId: "Snapshots_RevokeAccess",
      inputSchema: snapshotNameSchema,
      handler: (input) =>
        run(snapshotNameSchema, input, (p): Promise<void> =>
          client.revokeSnapshotAccess(p.subscriptionId, p.resourceGroupName, p.snapshotName)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: DiskClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new DiskClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new DiskClient());

export type { ClientOptions };
