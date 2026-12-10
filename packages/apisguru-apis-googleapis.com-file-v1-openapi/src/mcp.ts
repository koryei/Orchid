import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Backup,
  type CancelOperationRequest,
  type ClientOptions,
  type CommonParams,
  type Instance,
  type RestoreInstanceRequest,
  type RevertInstanceRequest,
  type Snapshot,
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

/** Semantic MCP server exposing every operation of the Cloud Filestore API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-file-v1-openapi";
const SERVER_VERSION = "1.0.0";

const commonShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  accessToken: z.string().min(1).optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector specifying which fields to include."),
  key: z.string().min(1).optional().describe("API key for the caller's project."),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation."),
  quotaUser: z.string().max(40).optional().describe("Opaque quota identifier (max 40 chars)."),
  uploadProtocol: z.string().optional().describe("Upload protocol, e.g. raw or multipart."),
  uploadType: z.string().optional().describe("Legacy upload protocol, e.g. media."),
};

const listShape = {
  filter: z.string().optional().describe("Standard list filter expression."),
  orderBy: z.string().optional().describe('Sort order: "name", "name desc" or "" for unsorted.'),
  pageSize: z.number().int().min(0).optional().describe("Maximum number of items to return."),
  pageToken: z.string().optional().describe("Token received from a previous list call."),
};

const nameSchema = z
  .object({
    name: z.string().min(1).describe("Fully qualified resource name, e.g. projects/p/locations/l."),
    ...commonShape,
  })
  .strict();

const deleteOperationSchema = nameSchema
  .extend({ force: z.boolean().optional().describe("Also delete all snapshots of the instance.") })
  .strict();

const patchSnapshotSchema = nameSchema
  .extend({
    updateMask: z.string().optional().describe("Required. Mask of fields to update."),
    body: z
      .object({
        name: z.string().optional(),
        description: z.string().optional(),
        state: z.enum(["STATE_UNSPECIFIED", "CREATING", "READY", "DELETING"]).optional(),
        labels: z.record(z.string()).optional(),
        filesystemUsedBytes: z.string().optional(),
        createTime: z.string().optional(),
      })
      .strict()
      .describe("Snapshot resource fields to merge into the target snapshot."),
  })
  .strict();

const listLocationsSchema = nameSchema
  .extend({
    filter: z.string().optional().describe('Location filter, e.g. "displayName=tokyo".'),
    includeUnrevealedLocations: z.boolean().optional().describe("Include not-yet-revealed locations."),
    pageSize: z.number().int().min(0).optional().describe("Maximum number of results to return."),
    pageToken: z.string().optional().describe("Token from a previous list call."),
  })
  .strict();

const listOperationsSchema = nameSchema.extend(listShape).strict();

const cancelOperationSchema = nameSchema
  .extend({
    body: z
      .object({})
      .passthrough()
      .optional()
      .describe("CancelOperationRequest payload (the message has no fields)."),
  })
  .strict();

const restoreInstanceSchema = nameSchema
  .extend({
    body: z
      .object({
        fileShare: z.string().optional().describe("Required. File share name in the instance."),
        sourceBackup: z
          .string()
          .optional()
          .describe("Backup resource name projects/{p}/locations/{l}/backups/{b}."),
      })
      .strict()
      .describe("RestoreInstanceRequest payload."),
  })
  .strict();

const revertInstanceSchema = nameSchema
  .extend({
    body: z
      .object({
        targetSnapshotId: z.string().optional().describe("Required. Snapshot resource ID to revert to."),
      })
      .strict()
      .describe("RevertInstanceRequest payload."),
  })
  .strict();

const parentSchema = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe("Project and location, e.g. projects/{project}/locations/{location}."),
    ...commonShape,
  })
  .strict();

const listBackupsSchema = parentSchema.extend(listShape).strict();
const listInstancesSchema = parentSchema.extend(listShape).strict();
const listSnapshotsSchema = parentSchema.extend(listShape).strict();

const createBackupSchema = parentSchema
  .extend({
    backupId: z.string().optional().describe("Required. Unique backup ID within project and location."),
    body: z
      .object({
        description: z.string().optional(),
        sourceInstance: z.string().optional(),
        sourceFileShare: z.string().optional(),
        kmsKey: z.string().optional(),
        labels: z.record(z.string()).optional(),
      })
      .strict()
      .describe("Backup resource to create."),
  })
  .strict();

const createInstanceSchema = parentSchema
  .extend({
    instanceId: z.string().optional().describe("Required. Unique instance name within project and location."),
    body: z
      .object({
        description: z.string().optional(),
        tier: z
          .enum([
            "TIER_UNSPECIFIED",
            "STANDARD",
            "PREMIUM",
            "BASIC_HDD",
            "BASIC_SSD",
            "HIGH_SCALE_SSD",
            "ENTERPRISE",
            "ZONAL",
            "REGIONAL",
          ])
          .optional(),
        labels: z.record(z.string()).optional(),
        kmsKeyName: z.string().optional(),
        etag: z.string().optional(),
      })
      .strict()
      .describe("Instance resource to create."),
  })
  .strict();

const createSnapshotSchema = parentSchema
  .extend({
    snapshotId: z.string().optional().describe("Required. Unique snapshot ID within the instance."),
    body: z
      .object({
        description: z.string().optional(),
        labels: z.record(z.string()).optional(),
      })
      .strict()
      .describe("Snapshot resource to create."),
  })
  .strict();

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

function commonParams(parsed: CommonParams): CommonParams {
  return {
    xgafv: parsed.xgafv,
    accessToken: parsed.accessToken,
    alt: parsed.alt,
    callback: parsed.callback,
    fields: parsed.fields,
    key: parsed.key,
    oauthToken: parsed.oauthToken,
    prettyPrint: parsed.prettyPrint,
    quotaUser: parsed.quotaUser,
    uploadProtocol: parsed.uploadProtocol,
    uploadType: parsed.uploadType,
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
      name: "delete_operation",
      description:
        "Deletes a long-running operation, indicating the client is no longer interested in its result (DELETE /v1/{name}).",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "file.projects.locations.operations.delete",
      inputSchema: deleteOperationSchema,
      handler: (input) =>
        run(deleteOperationSchema, input, async (parsed) =>
          client.deleteOperation(parsed.name, { ...commonParams(parsed), force: parsed.force })
        ),
    },
    {
      name: "get_operation",
      description: "Gets the latest state of a long-running operation (GET /v1/{name}).",
      method: "GET",
      path: "/v1/{name}",
      operationId: "file.projects.locations.operations.get",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed) => client.getOperation(parsed.name, commonParams(parsed))),
    },
    {
      name: "patch_snapshot",
      description: "Updates the settings of a specific snapshot (PATCH /v1/{name}).",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "file.projects.locations.instances.snapshots.patch",
      inputSchema: patchSnapshotSchema,
      handler: (input) =>
        run(patchSnapshotSchema, input, async (parsed) =>
          client.patchSnapshot(parsed.name, parsed.body as Snapshot, {
            ...commonParams(parsed),
            updateMask: parsed.updateMask,
          })
        ),
    },
    {
      name: "list_locations",
      description: "Lists information about the supported locations for this service (GET /v1/{name}/locations).",
      method: "GET",
      path: "/v1/{name}/locations",
      operationId: "file.projects.locations.list",
      inputSchema: listLocationsSchema,
      handler: (input) =>
        run(listLocationsSchema, input, async (parsed) =>
          client.listLocations(parsed.name, {
            ...commonParams(parsed),
            filter: parsed.filter,
            includeUnrevealedLocations: parsed.includeUnrevealedLocations,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "list_operations",
      description: "Lists operations that match the specified filter (GET /v1/{name}/operations).",
      method: "GET",
      path: "/v1/{name}/operations",
      operationId: "file.projects.locations.operations.list",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (parsed) =>
          client.listOperations(parsed.name, {
            ...commonParams(parsed),
            filter: parsed.filter,
            orderBy: parsed.orderBy,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "cancel_operation",
      description: "Starts asynchronous cancellation of a long-running operation (POST /v1/{name}:cancel).",
      method: "POST",
      path: "/v1/{name}:cancel",
      operationId: "file.projects.locations.operations.cancel",
      inputSchema: cancelOperationSchema,
      handler: (input) =>
        run(cancelOperationSchema, input, async (parsed) =>
          client.cancelOperation(parsed.name, (parsed.body ?? {}) as CancelOperationRequest, commonParams(parsed))
        ),
    },
    {
      name: "restore_instance",
      description: "Restores an existing instance's file share from a backup (POST /v1/{name}:restore).",
      method: "POST",
      path: "/v1/{name}:restore",
      operationId: "file.projects.locations.instances.restore",
      inputSchema: restoreInstanceSchema,
      handler: (input) =>
        run(restoreInstanceSchema, input, async (parsed) =>
          client.restoreInstance(parsed.name, parsed.body as RestoreInstanceRequest, commonParams(parsed))
        ),
    },
    {
      name: "revert_instance",
      description: "Reverts an existing instance's file system to a snapshot (POST /v1/{name}:revert).",
      method: "POST",
      path: "/v1/{name}:revert",
      operationId: "file.projects.locations.instances.revert",
      inputSchema: revertInstanceSchema,
      handler: (input) =>
        run(revertInstanceSchema, input, async (parsed) =>
          client.revertInstance(parsed.name, parsed.body as RevertInstanceRequest, commonParams(parsed))
        ),
    },
    {
      name: "list_backups",
      description: "Lists all backups in a project for a location or all locations (GET /v1/{parent}/backups).",
      method: "GET",
      path: "/v1/{parent}/backups",
      operationId: "file.projects.locations.backups.list",
      inputSchema: listBackupsSchema,
      handler: (input) =>
        run(listBackupsSchema, input, async (parsed) =>
          client.listBackups(parsed.parent, {
            ...commonParams(parsed),
            filter: parsed.filter,
            orderBy: parsed.orderBy,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "create_backup",
      description: "Creates a backup (POST /v1/{parent}/backups).",
      method: "POST",
      path: "/v1/{parent}/backups",
      operationId: "file.projects.locations.backups.create",
      inputSchema: createBackupSchema,
      handler: (input) =>
        run(createBackupSchema, input, async (parsed) =>
          client.createBackup(parsed.parent, parsed.body as Backup, {
            ...commonParams(parsed),
            backupId: parsed.backupId,
          })
        ),
    },
    {
      name: "list_instances",
      description: "Lists all instances in a project for a location or all locations (GET /v1/{parent}/instances).",
      method: "GET",
      path: "/v1/{parent}/instances",
      operationId: "file.projects.locations.instances.list",
      inputSchema: listInstancesSchema,
      handler: (input) =>
        run(listInstancesSchema, input, async (parsed) =>
          client.listInstances(parsed.parent, {
            ...commonParams(parsed),
            filter: parsed.filter,
            orderBy: parsed.orderBy,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "create_instance",
      description: "Creates an instance (POST /v1/{parent}/instances).",
      method: "POST",
      path: "/v1/{parent}/instances",
      operationId: "file.projects.locations.instances.create",
      inputSchema: createInstanceSchema,
      handler: (input) =>
        run(createInstanceSchema, input, async (parsed) =>
          client.createInstance(parsed.parent, parsed.body as Instance, {
            ...commonParams(parsed),
            instanceId: parsed.instanceId,
          })
        ),
    },
    {
      name: "list_snapshots",
      description: "Lists all snapshots in a project for an instance (GET /v1/{parent}/snapshots).",
      method: "GET",
      path: "/v1/{parent}/snapshots",
      operationId: "file.projects.locations.instances.snapshots.list",
      inputSchema: listSnapshotsSchema,
      handler: (input) =>
        run(listSnapshotsSchema, input, async (parsed) =>
          client.listSnapshots(parsed.parent, {
            ...commonParams(parsed),
            filter: parsed.filter,
            orderBy: parsed.orderBy,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "create_snapshot",
      description: "Creates a snapshot (POST /v1/{parent}/snapshots).",
      method: "POST",
      path: "/v1/{parent}/snapshots",
      operationId: "file.projects.locations.instances.snapshots.create",
      inputSchema: createSnapshotSchema,
      handler: (input) =>
        run(createSnapshotSchema, input, async (parsed) =>
          client.createSnapshot(parsed.parent, parsed.body as Snapshot, {
            ...commonParams(parsed),
            snapshotId: parsed.snapshotId,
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

export type { ClientOptions };
