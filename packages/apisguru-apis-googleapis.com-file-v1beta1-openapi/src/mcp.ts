import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Backup,
  type CancelOperationRequest,
  type ClientOptions,
  type Empty,
  type Instance,
  type ListBackupsResponse,
  type ListInstancesResponse,
  type ListLocationsResponse,
  type ListOperationsResponse,
  type ListSharesResponse,
  type ListSnapshotsResponse,
  type Operation,
  type RestoreInstanceRequest,
  type RevertInstanceRequest,
  type Share,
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

const SERVER_NAME = "apisguru-apis-googleapis.com-file-v1beta1-openapi";
const SERVER_VERSION = "0.0.1";

/** Standard Google discovery-system query parameters shared by every operation. */
const commonShape = {
  dollarXgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  fields: z.string().min(1).optional().describe("Selector for a partial response"),
  key: z.string().min(1).optional().describe("API key of your project"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Pretty-print the response"),
  quotaUser: z.string().max(40).optional().describe("Opaque quota identifier"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol"),
};

const pathName = z.string().min(1).describe("Resource name, e.g. projects/demo/locations/us-east1");
const parentName = z.string().min(1).describe("Parent resource name, e.g. projects/demo/locations/us-east1");
const labels = z.record(z.string(), z.string()).optional().describe("Resource labels");

const snapshotShape = z
  .object({
    name: z.string().optional().describe("Output only resource name of the snapshot"),
    description: z.string().max(2048).optional().describe("Snapshot description"),
    labels,
  })
  .strict()
  .describe("Filestore snapshot fields");

const backupShape = z
  .object({
    name: z.string().optional().describe("Output only resource name of the backup"),
    description: z.string().max(2048).optional().describe("Backup description"),
    sourceInstance: z.string().optional().describe("Source instance resource name"),
    sourceFileShare: z.string().optional().describe("Source file share name"),
    kmsKeyName: z.string().optional().describe("KMS key used for data encryption"),
    labels,
  })
  .strict()
  .describe("Filestore backup fields");

const instanceShape = z
  .object({
    name: z.string().optional().describe("Output only resource name of the instance"),
    description: z.string().max(2048).optional().describe("Instance description"),
    tier: z
      .enum(["TIER_UNSPECIFIED", "STANDARD", "PREMIUM", "BASIC_HDD", "BASIC_SSD", "HIGH_SCALE_SSD", "ENTERPRISE", "ZONAL", "REGIONAL"])
      .optional()
      .describe("Service tier of the instance"),
    capacityGb: z.string().optional().describe("Capacity in gigabytes (int64 as string)"),
    protocol: z
      .enum(["FILE_PROTOCOL_UNSPECIFIED", "NFS_V3", "NFS_V4_1"])
      .optional()
      .describe("Access protocol for all shares in the instance"),
    labels,
  })
  .strict()
  .describe("Filestore instance fields");

const shareShape = z
  .object({
    name: z.string().optional().describe("Output only resource name of the share"),
    description: z.string().max(2048).optional().describe("Share description"),
    capacityGb: z.string().optional().describe("File share capacity in gigabytes (int64 as string)"),
    mountName: z.string().max(63).optional().describe("Mount name of the share"),
    labels,
  })
  .strict()
  .describe("Filestore share fields");

const listShape = {
  parent: parentName,
  filter: z.string().optional().describe("List filter"),
  orderBy: z.string().optional().describe("Sort order, e.g. name or name desc"),
  pageSize: z.number().int().min(0).optional().describe("Maximum number of items to return"),
  pageToken: z.string().optional().describe("Page token from a previous response"),
};

const deleteOperationSchema = z.object({ ...commonShape, name: pathName, force: z.boolean().optional() }).strict();
const getOperationSchema = z.object({ ...commonShape, name: pathName }).strict();
const patchSnapshotSchema = z
  .object({ ...commonShape, name: pathName, updateMask: z.string().optional(), body: snapshotShape.optional() })
  .strict();
const listLocationsSchema = z
  .object({
    ...commonShape,
    name: pathName,
    filter: z.string().optional(),
    includeUnrevealedLocations: z.boolean().optional(),
    pageSize: z.number().int().min(0).optional(),
    pageToken: z.string().optional(),
  })
  .strict();
const listOperationsSchema = z
  .object({
    ...commonShape,
    name: pathName,
    filter: z.string().optional(),
    pageSize: z.number().int().min(0).optional(),
    pageToken: z.string().optional(),
  })
  .strict();
const cancelOperationSchema = z
  .object({
    ...commonShape,
    name: pathName,
    body: z.object({}).strict().optional().describe("CancelOperationRequest body"),
  })
  .strict();
const restoreInstanceSchema = z
  .object({
    ...commonShape,
    name: pathName,
    body: z
      .object({
        fileShare: z.string().optional().describe("File share to restore into"),
        sourceBackup: z.string().optional().describe("Backup resource name"),
        sourceSnapshot: z.string().optional().describe("Deprecated snapshot resource name"),
      })
      .strict()
      .optional(),
  })
  .strict();
const revertInstanceSchema = z
  .object({
    ...commonShape,
    name: pathName,
    body: z
      .object({ targetSnapshotId: z.string().optional().describe("Snapshot resource ID to revert to") })
      .strict()
      .optional(),
  })
  .strict();
const listBackupsSchema = z.object({ ...commonShape, ...listShape }).strict();
const createBackupSchema = z
  .object({ ...commonShape, parent: parentName, backupId: z.string().optional(), body: backupShape.optional() })
  .strict();
const listInstancesSchema = z.object({ ...commonShape, ...listShape }).strict();
const createInstanceSchema = z
  .object({ ...commonShape, parent: parentName, instanceId: z.string().optional(), body: instanceShape.optional() })
  .strict();
const listSharesSchema = z.object({ ...commonShape, ...listShape }).strict();
const createShareSchema = z
  .object({ ...commonShape, parent: parentName, shareId: z.string().optional(), body: shareShape.optional() })
  .strict();
const listSnapshotsSchema = z.object({ ...commonShape, ...listShape }).strict();
const createSnapshotSchema = z
  .object({ ...commonShape, parent: parentName, snapshotId: z.string().optional(), body: snapshotShape.optional() })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const issues = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`).join("; ");
    return { content: [{ type: "text", text: `Invalid input (${issues})` }], isError: true };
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
      name: "operations_delete",
      description: "Deletes a long-running operation (DELETE /v1beta1/{name}).",
      method: "DELETE",
      path: "/v1beta1/{name}",
      operationId: "file.projects.locations.operations.delete",
      inputSchema: deleteOperationSchema,
      handler: (input) =>
        run(deleteOperationSchema, input, (parsed): Promise<Empty> =>
          client.deleteOperation({ ...parsed, force: parsed.force })
        ),
    },
    {
      name: "operations_get",
      description: "Gets the latest state of a long-running operation (GET /v1beta1/{name}).",
      method: "GET",
      path: "/v1beta1/{name}",
      operationId: "file.projects.locations.operations.get",
      inputSchema: getOperationSchema,
      handler: (input) => run(getOperationSchema, input, (parsed): Promise<Operation> => client.getOperation(parsed)),
    },
    {
      name: "snapshots_patch",
      description: "Updates the settings of a specific snapshot (PATCH /v1beta1/{name}).",
      method: "PATCH",
      path: "/v1beta1/{name}",
      operationId: "file.projects.locations.instances.snapshots.patch",
      inputSchema: patchSnapshotSchema,
      handler: (input) =>
        run(patchSnapshotSchema, input, (parsed): Promise<Operation> =>
          client.patchSnapshot({
            ...parsed,
            body: parsed.body === undefined ? undefined : (parsed.body as Snapshot),
          })
        ),
    },
    {
      name: "locations_list",
      description: "Lists information about the supported locations for this service (GET /v1beta1/{name}/locations).",
      method: "GET",
      path: "/v1beta1/{name}/locations",
      operationId: "file.projects.locations.list",
      inputSchema: listLocationsSchema,
      handler: (input) =>
        run(listLocationsSchema, input, (parsed): Promise<ListLocationsResponse> => client.listLocations(parsed)),
    },
    {
      name: "operations_list",
      description: "Lists operations that match the specified filter (GET /v1beta1/{name}/operations).",
      method: "GET",
      path: "/v1beta1/{name}/operations",
      operationId: "file.projects.locations.operations.list",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, (parsed): Promise<ListOperationsResponse> => client.listOperations(parsed)),
    },
    {
      name: "operations_cancel",
      description: "Starts asynchronous cancellation on a long-running operation (POST /v1beta1/{name}:cancel).",
      method: "POST",
      path: "/v1beta1/{name}:cancel",
      operationId: "file.projects.locations.operations.cancel",
      inputSchema: cancelOperationSchema,
      handler: (input) =>
        run(cancelOperationSchema, input, (parsed): Promise<Empty> =>
          client.cancelOperation({
            ...parsed,
            body: parsed.body === undefined ? undefined : (parsed.body as CancelOperationRequest),
          })
        ),
    },
    {
      name: "instances_restore",
      description: "Restores an existing instance's file share from a backup (POST /v1beta1/{name}:restore).",
      method: "POST",
      path: "/v1beta1/{name}:restore",
      operationId: "file.projects.locations.instances.restore",
      inputSchema: restoreInstanceSchema,
      handler: (input) =>
        run(restoreInstanceSchema, input, (parsed): Promise<Operation> =>
          client.restoreInstance({
            ...parsed,
            body: parsed.body === undefined ? undefined : (parsed.body as RestoreInstanceRequest),
          })
        ),
    },
    {
      name: "instances_revert",
      description: "Reverts an existing instance's file system to a snapshot (POST /v1beta1/{name}:revert).",
      method: "POST",
      path: "/v1beta1/{name}:revert",
      operationId: "file.projects.locations.instances.revert",
      inputSchema: revertInstanceSchema,
      handler: (input) =>
        run(revertInstanceSchema, input, (parsed): Promise<Operation> =>
          client.revertInstance({
            ...parsed,
            body: parsed.body === undefined ? undefined : (parsed.body as RevertInstanceRequest),
          })
        ),
    },
    {
      name: "backups_list",
      description: "Lists all backups in a project for a location or all locations (GET /v1beta1/{parent}/backups).",
      method: "GET",
      path: "/v1beta1/{parent}/backups",
      operationId: "file.projects.locations.backups.list",
      inputSchema: listBackupsSchema,
      handler: (input) =>
        run(listBackupsSchema, input, (parsed): Promise<ListBackupsResponse> => client.listBackups(parsed)),
    },
    {
      name: "backups_create",
      description: "Creates a backup (POST /v1beta1/{parent}/backups).",
      method: "POST",
      path: "/v1beta1/{parent}/backups",
      operationId: "file.projects.locations.backups.create",
      inputSchema: createBackupSchema,
      handler: (input) =>
        run(createBackupSchema, input, (parsed): Promise<Operation> =>
          client.createBackup({
            ...parsed,
            body: parsed.body === undefined ? undefined : (parsed.body as Backup),
          })
        ),
    },
    {
      name: "instances_list",
      description: "Lists all instances in a project for a location or all locations (GET /v1beta1/{parent}/instances).",
      method: "GET",
      path: "/v1beta1/{parent}/instances",
      operationId: "file.projects.locations.instances.list",
      inputSchema: listInstancesSchema,
      handler: (input) =>
        run(listInstancesSchema, input, (parsed): Promise<ListInstancesResponse> => client.listInstances(parsed)),
    },
    {
      name: "instances_create",
      description: "Creates an instance (POST /v1beta1/{parent}/instances).",
      method: "POST",
      path: "/v1beta1/{parent}/instances",
      operationId: "file.projects.locations.instances.create",
      inputSchema: createInstanceSchema,
      handler: (input) =>
        run(createInstanceSchema, input, (parsed): Promise<Operation> =>
          client.createInstance({
            ...parsed,
            body: parsed.body === undefined ? undefined : (parsed.body as Instance),
          })
        ),
    },
    {
      name: "shares_list",
      description: "Lists all shares for a specified instance (GET /v1beta1/{parent}/shares).",
      method: "GET",
      path: "/v1beta1/{parent}/shares",
      operationId: "file.projects.locations.instances.shares.list",
      inputSchema: listSharesSchema,
      handler: (input) =>
        run(listSharesSchema, input, (parsed): Promise<ListSharesResponse> => client.listShares(parsed)),
    },
    {
      name: "shares_create",
      description: "Creates a share (POST /v1beta1/{parent}/shares).",
      method: "POST",
      path: "/v1beta1/{parent}/shares",
      operationId: "file.projects.locations.instances.shares.create",
      inputSchema: createShareSchema,
      handler: (input) =>
        run(createShareSchema, input, (parsed): Promise<Operation> =>
          client.createShare({
            ...parsed,
            body: parsed.body === undefined ? undefined : (parsed.body as Share),
          })
        ),
    },
    {
      name: "snapshots_list",
      description: "Lists all snapshots in a project for a location or all locations (GET /v1beta1/{parent}/snapshots).",
      method: "GET",
      path: "/v1beta1/{parent}/snapshots",
      operationId: "file.projects.locations.instances.snapshots.list",
      inputSchema: listSnapshotsSchema,
      handler: (input) =>
        run(listSnapshotsSchema, input, (parsed): Promise<ListSnapshotsResponse> => client.listSnapshots(parsed)),
    },
    {
      name: "snapshots_create",
      description: "Creates a snapshot (POST /v1beta1/{parent}/snapshots).",
      method: "POST",
      path: "/v1beta1/{parent}/snapshots",
      operationId: "file.projects.locations.instances.snapshots.create",
      inputSchema: createSnapshotSchema,
      handler: (input) =>
        run(createSnapshotSchema, input, (parsed): Promise<Operation> =>
          client.createSnapshot({
            ...parsed,
            body: parsed.body === undefined ? undefined : (parsed.body as Snapshot),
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
