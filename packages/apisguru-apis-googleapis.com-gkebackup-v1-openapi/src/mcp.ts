import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Backup,
  type BackupPlan,
  type ClientOptions,
  type CommonQuery,
  type Policy,
  type Restore,
  type RestorePlan,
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

/** Semantic MCP server exposing every operation of the Backup for GKE API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-gkebackup-v1-openapi";
const SERVER_VERSION = "0.0.1";

const commonShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key that identifies your project."),
  oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation and line breaks."),
  quotaUser: z.string().optional().describe("Opaque string used for quota purposes."),
  uploadProtocol: z.string().optional().describe("Upload protocol for media (e.g. raw, multipart)."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media."),
};

const pageShape = {
  pageSize: z.number().int().optional().describe("Maximum number of results to return."),
  pageToken: z.string().optional().describe("Token received from a previous list call."),
};

const listShape = {
  filter: z.string().optional().describe("Field match expression used to filter results."),
  orderBy: z.string().optional().describe("Field by which to sort results."),
};

const jsonObject = z.record(z.unknown());

const namePath = {
  name: z.string().min(1).describe("Full resource name, e.g. projects/p/locations/l/restorePlans/r/restores/s."),
};
const parentPath = { parent: z.string().min(1).describe("Full parent resource name.") };
const resourcePath = { resource: z.string().min(1).describe("Resource whose IAM policy is addressed.") };

const deleteRestoreSchema = z
  .object({
    ...namePath,
    etag: z.string().optional().describe("Optimistic concurrency etag."),
    force: z.boolean().optional().describe("Delete child VolumeRestores too."),
    ...commonShape,
  })
  .strict();

const getVolumeRestoreSchema = z.object({ ...namePath, ...commonShape }).strict();

const patchRestoreSchema = z
  .object({
    ...namePath,
    updateMask: z.string().optional().describe("Fields of the Restore to overwrite."),
    restore: jsonObject.describe("Restore resource body."),
    ...commonShape,
  })
  .strict();

const listLocationsSchema = z.object({ ...namePath, ...listShape, ...pageShape, ...commonShape }).strict();
const listOperationsSchema = z.object({ ...namePath, ...listShape, ...pageShape, ...commonShape }).strict();

const cancelOperationSchema = z
  .object({
    ...namePath,
    body: jsonObject.optional().describe("CancelOperation request body."),
    ...commonShape,
  })
  .strict();

const listBackupPlansSchema = z.object({ ...parentPath, ...listShape, ...pageShape, ...commonShape }).strict();

const createBackupPlanSchema = z
  .object({
    ...parentPath,
    backupPlanId: z.string().optional().describe("Client-provided short name for the BackupPlan."),
    backupPlan: jsonObject.describe("BackupPlan resource body."),
    ...commonShape,
  })
  .strict();

const listBackupsSchema = z.object({ ...parentPath, ...listShape, ...pageShape, ...commonShape }).strict();

const createBackupSchema = z
  .object({
    ...parentPath,
    backupId: z.string().optional().describe("Client-provided short name for the Backup."),
    backup: jsonObject.describe("Backup resource body."),
    ...commonShape,
  })
  .strict();

const listRestorePlansSchema = z.object({ ...parentPath, ...listShape, ...pageShape, ...commonShape }).strict();

const createRestorePlanSchema = z
  .object({
    ...parentPath,
    restorePlanId: z.string().optional().describe("Client-provided short name for the RestorePlan."),
    restorePlan: jsonObject.describe("RestorePlan resource body."),
    ...commonShape,
  })
  .strict();

const listRestoresSchema = z.object({ ...parentPath, ...listShape, ...pageShape, ...commonShape }).strict();

const createRestoreSchema = z
  .object({
    ...parentPath,
    restoreId: z.string().optional().describe("Client-provided short name for the Restore."),
    restore: jsonObject.describe("Restore resource body."),
    ...commonShape,
  })
  .strict();

const listVolumeBackupsSchema = z.object({ ...parentPath, ...listShape, ...pageShape, ...commonShape }).strict();
const listVolumeRestoresSchema = z.object({ ...parentPath, ...listShape, ...pageShape, ...commonShape }).strict();

const getIamPolicySchema = z
  .object({
    ...resourcePath,
    requestedPolicyVersion: z.number().int().optional().describe("Maximum policy version used to format the policy."),
    ...commonShape,
  })
  .strict();

const setIamPolicySchema = z
  .object({
    ...resourcePath,
    policy: jsonObject.describe("Policy to apply (SetIamPolicyRequest body)."),
    updateMask: z.string().optional().describe("Field mask of the policy fields to modify."),
    ...commonShape,
  })
  .strict();

const testIamPermissionsSchema = z
  .object({
    ...resourcePath,
    permissions: z.array(z.string()).describe("Permissions to check (TestIamPermissionsRequest body)."),
    ...commonShape,
  })
  .strict();

type CommonInput = {
  xgafv?: "1" | "2";
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
};

/** Map the parsed Google common parameters onto their wire names. */
function common(input: CommonInput): CommonQuery {
  return {
    xgafv: input.xgafv,
    alt: input.alt,
    callback: input.callback,
    fields: input.fields,
    key: input.key,
    oauthToken: input.oauthToken,
    prettyPrint: input.prettyPrint,
    quotaUser: input.quotaUser,
    uploadProtocol: input.uploadProtocol,
    uploadType: input.uploadType,
  };
}

/** Re-type a validated JSON object as the SDK resource type it represents. */
function body<T>(value: Record<string, unknown>): T {
  return value as unknown as T;
}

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
      name: "delete_restore",
      description: "Deletes an existing Restore (DELETE /v1/{name}).",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "gkebackup.projects.locations.restorePlans.restores.delete",
      inputSchema: deleteRestoreSchema,
      handler: (input) =>
        run(deleteRestoreSchema, input, async (parsed) =>
          client.deleteRestore(parsed.name, { etag: parsed.etag, force: parsed.force, ...common(parsed) })
        ),
    },
    {
      name: "get_volume_restore",
      description: "Retrieves the details of a single VolumeRestore (GET /v1/{name}).",
      method: "GET",
      path: "/v1/{name}",
      operationId: "gkebackup.projects.locations.restorePlans.restores.volumeRestores.get",
      inputSchema: getVolumeRestoreSchema,
      handler: (input) =>
        run(getVolumeRestoreSchema, input, async (parsed) => client.getVolumeRestore(parsed.name, common(parsed))),
    },
    {
      name: "patch_restore",
      description: "Updates a Restore (PATCH /v1/{name}).",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "gkebackup.projects.locations.restorePlans.restores.patch",
      inputSchema: patchRestoreSchema,
      handler: (input) =>
        run(patchRestoreSchema, input, async (parsed) =>
          client.patchRestore(parsed.name, body<Restore>(parsed.restore), {
            updateMask: parsed.updateMask,
            ...common(parsed),
          })
        ),
    },
    {
      name: "list_locations",
      description: "Lists information about the supported locations for this service (GET /v1/{name}/locations).",
      method: "GET",
      path: "/v1/{name}/locations",
      operationId: "gkebackup.projects.locations.list",
      inputSchema: listLocationsSchema,
      handler: (input) =>
        run(listLocationsSchema, input, async (parsed) =>
          client.listLocations(parsed.name, {
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            ...common(parsed),
          })
        ),
    },
    {
      name: "list_operations",
      description: "Lists operations that match the specified filter (GET /v1/{name}/operations).",
      method: "GET",
      path: "/v1/{name}/operations",
      operationId: "gkebackup.projects.locations.operations.list",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (parsed) =>
          client.listOperations(parsed.name, {
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            ...common(parsed),
          })
        ),
    },
    {
      name: "cancel_operation",
      description: "Starts asynchronous cancellation of a long-running operation (POST /v1/{name}:cancel).",
      method: "POST",
      path: "/v1/{name}:cancel",
      operationId: "gkebackup.projects.locations.operations.cancel",
      inputSchema: cancelOperationSchema,
      handler: (input) =>
        run(cancelOperationSchema, input, async (parsed) =>
          client.cancelOperation(parsed.name, parsed.body ?? {}, common(parsed))
        ),
    },
    {
      name: "list_backup_plans",
      description: "Lists BackupPlans in a given location (GET /v1/{parent}/backupPlans).",
      method: "GET",
      path: "/v1/{parent}/backupPlans",
      operationId: "gkebackup.projects.locations.backupPlans.list",
      inputSchema: listBackupPlansSchema,
      handler: (input) =>
        run(listBackupPlansSchema, input, async (parsed) =>
          client.listBackupPlans(parsed.parent, {
            filter: parsed.filter,
            orderBy: parsed.orderBy,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            ...common(parsed),
          })
        ),
    },
    {
      name: "create_backup_plan",
      description: "Creates a new BackupPlan in a given location (POST /v1/{parent}/backupPlans).",
      method: "POST",
      path: "/v1/{parent}/backupPlans",
      operationId: "gkebackup.projects.locations.backupPlans.create",
      inputSchema: createBackupPlanSchema,
      handler: (input) =>
        run(createBackupPlanSchema, input, async (parsed) =>
          client.createBackupPlan(parsed.parent, body<BackupPlan>(parsed.backupPlan), {
            backupPlanId: parsed.backupPlanId,
            ...common(parsed),
          })
        ),
    },
    {
      name: "list_backups",
      description: "Lists the Backups for a given BackupPlan (GET /v1/{parent}/backups).",
      method: "GET",
      path: "/v1/{parent}/backups",
      operationId: "gkebackup.projects.locations.backupPlans.backups.list",
      inputSchema: listBackupsSchema,
      handler: (input) =>
        run(listBackupsSchema, input, async (parsed) =>
          client.listBackups(parsed.parent, {
            filter: parsed.filter,
            orderBy: parsed.orderBy,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            ...common(parsed),
          })
        ),
    },
    {
      name: "create_backup",
      description: "Creates a Backup for the given BackupPlan (POST /v1/{parent}/backups).",
      method: "POST",
      path: "/v1/{parent}/backups",
      operationId: "gkebackup.projects.locations.backupPlans.backups.create",
      inputSchema: createBackupSchema,
      handler: (input) =>
        run(createBackupSchema, input, async (parsed) =>
          client.createBackup(parsed.parent, body<Backup>(parsed.backup), {
            backupId: parsed.backupId,
            ...common(parsed),
          })
        ),
    },
    {
      name: "list_restore_plans",
      description: "Lists RestorePlans in a given location (GET /v1/{parent}/restorePlans).",
      method: "GET",
      path: "/v1/{parent}/restorePlans",
      operationId: "gkebackup.projects.locations.restorePlans.list",
      inputSchema: listRestorePlansSchema,
      handler: (input) =>
        run(listRestorePlansSchema, input, async (parsed) =>
          client.listRestorePlans(parsed.parent, {
            filter: parsed.filter,
            orderBy: parsed.orderBy,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            ...common(parsed),
          })
        ),
    },
    {
      name: "create_restore_plan",
      description: "Creates a new RestorePlan in a given location (POST /v1/{parent}/restorePlans).",
      method: "POST",
      path: "/v1/{parent}/restorePlans",
      operationId: "gkebackup.projects.locations.restorePlans.create",
      inputSchema: createRestorePlanSchema,
      handler: (input) =>
        run(createRestorePlanSchema, input, async (parsed) =>
          client.createRestorePlan(parsed.parent, body<RestorePlan>(parsed.restorePlan), {
            restorePlanId: parsed.restorePlanId,
            ...common(parsed),
          })
        ),
    },
    {
      name: "list_restores",
      description: "Lists the Restores for a given RestorePlan (GET /v1/{parent}/restores).",
      method: "GET",
      path: "/v1/{parent}/restores",
      operationId: "gkebackup.projects.locations.restorePlans.restores.list",
      inputSchema: listRestoresSchema,
      handler: (input) =>
        run(listRestoresSchema, input, async (parsed) =>
          client.listRestores(parsed.parent, {
            filter: parsed.filter,
            orderBy: parsed.orderBy,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            ...common(parsed),
          })
        ),
    },
    {
      name: "create_restore",
      description: "Creates a new Restore for the given RestorePlan (POST /v1/{parent}/restores).",
      method: "POST",
      path: "/v1/{parent}/restores",
      operationId: "gkebackup.projects.locations.restorePlans.restores.create",
      inputSchema: createRestoreSchema,
      handler: (input) =>
        run(createRestoreSchema, input, async (parsed) =>
          client.createRestore(parsed.parent, body<Restore>(parsed.restore), {
            restoreId: parsed.restoreId,
            ...common(parsed),
          })
        ),
    },
    {
      name: "list_volume_backups",
      description: "Lists the VolumeBackups for a given Backup (GET /v1/{parent}/volumeBackups).",
      method: "GET",
      path: "/v1/{parent}/volumeBackups",
      operationId: "gkebackup.projects.locations.backupPlans.backups.volumeBackups.list",
      inputSchema: listVolumeBackupsSchema,
      handler: (input) =>
        run(listVolumeBackupsSchema, input, async (parsed) =>
          client.listVolumeBackups(parsed.parent, {
            filter: parsed.filter,
            orderBy: parsed.orderBy,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            ...common(parsed),
          })
        ),
    },
    {
      name: "list_volume_restores",
      description: "Lists the VolumeRestores for a given Restore (GET /v1/{parent}/volumeRestores).",
      method: "GET",
      path: "/v1/{parent}/volumeRestores",
      operationId: "gkebackup.projects.locations.restorePlans.restores.volumeRestores.list",
      inputSchema: listVolumeRestoresSchema,
      handler: (input) =>
        run(listVolumeRestoresSchema, input, async (parsed) =>
          client.listVolumeRestores(parsed.parent, {
            filter: parsed.filter,
            orderBy: parsed.orderBy,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            ...common(parsed),
          })
        ),
    },
    {
      name: "get_iam_policy",
      description: "Gets the access control policy for a resource (GET /v1/{resource}:getIamPolicy).",
      method: "GET",
      path: "/v1/{resource}:getIamPolicy",
      operationId: "gkebackup.projects.locations.restorePlans.restores.volumeRestores.getIamPolicy",
      inputSchema: getIamPolicySchema,
      handler: (input) =>
        run(getIamPolicySchema, input, async (parsed) =>
          client.getIamPolicy(parsed.resource, {
            requestedPolicyVersion: parsed.requestedPolicyVersion,
            ...common(parsed),
          })
        ),
    },
    {
      name: "set_iam_policy",
      description: "Sets the access control policy on a resource (POST /v1/{resource}:setIamPolicy).",
      method: "POST",
      path: "/v1/{resource}:setIamPolicy",
      operationId: "gkebackup.projects.locations.restorePlans.restores.volumeRestores.setIamPolicy",
      inputSchema: setIamPolicySchema,
      handler: (input) =>
        run(setIamPolicySchema, input, async (parsed) =>
          client.setIamPolicy(
            parsed.resource,
            { policy: body<Policy>(parsed.policy), updateMask: parsed.updateMask },
            common(parsed)
          )
        ),
    },
    {
      name: "test_iam_permissions",
      description: "Returns permissions the caller has on a resource (POST /v1/{resource}:testIamPermissions).",
      method: "POST",
      path: "/v1/{resource}:testIamPermissions",
      operationId: "gkebackup.projects.locations.restorePlans.restores.volumeRestores.testIamPermissions",
      inputSchema: testIamPermissionsSchema,
      handler: (input) =>
        run(testIamPermissionsSchema, input, async (parsed) =>
          client.testIamPermissions(parsed.resource, { permissions: parsed.permissions }, common(parsed))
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
