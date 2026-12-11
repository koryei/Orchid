import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";
import {
  MAX_PAYLOAD_BYTES,
  MAX_SEGMENT_LENGTH,
  assertSafeSegment,
  hasControlChars,
  inspectPayload,
  isDangerousKey,
} from "./security";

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

/** Semantic MCP server exposing every operation of the NetApp API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-netapp-2019-05-01-swagger";
const SERVER_VERSION = "0.0.1";
const MAX_COLLECTION_ITEMS = 64;
const MAX_TAG_KEY = 256;

/** A bounded, control-character-free string. */
function safeText(max: number, description: string): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(max)
    .refine((value) => !hasControlChars(value), "Control characters are not allowed")
    .describe(description);
}

/** A path parameter that cannot traverse or escape its URL segment. */
function safeSegment(name: string): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(MAX_SEGMENT_LENGTH)
    .superRefine((value, ctx) => {
      try {
        assertSafeSegment(name, value);
      } catch (error) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: error instanceof Error ? error.message : `Invalid path parameter: ${name}`,
        });
      }
    });
}

const serviceLevel = z.enum(["Standard", "Premium", "Ultra"]).describe("Service level of the file system");

/**
 * Azure tags. Validated as a raw record so that hostile own keys such as
 * `__proto__` are rejected before any object is rebuilt.
 */
const tags: z.ZodType<Record<string, string>> = z
  .custom<Record<string, string>>(
    (value) => value !== null && typeof value === "object" && !Array.isArray(value),
    "Tags must be an object"
  )
  .superRefine((record, ctx) => {
    const keys = Object.keys(record);
    if (keys.length > MAX_COLLECTION_ITEMS) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Too many tag entries" });
      return;
    }
    for (const key of keys) {
      if (isDangerousKey(key)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Prototype-polluting key is not allowed: ${key}` });
        return;
      }
      if (key.length > MAX_TAG_KEY) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Tag key is too long" });
        return;
      }
      const value = record[key];
      if (typeof value !== "string") {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Tag value must be a string: ${key}` });
        return;
      }
      if (hasControlChars(value)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Control characters are not allowed in tag: ${key}` });
        return;
      }
    }
  })
  .describe("Azure resource tags");

const subscriptionId = safeSegment("subscriptionId")
  .optional()
  .describe("Azure subscription id; falls back to the client default");
const apiVersion = safeText(64, "API version, defaults to 2019-05-01").optional();
const resourceGroupName = safeSegment("resourceGroupName").describe("The name of the resource group");
const accountName = safeSegment("accountName").describe("The name of the NetApp account");
const poolName = safeSegment("poolName").describe("The name of the capacity pool");
const volumeName = safeSegment("volumeName").describe("The name of the volume");
const snapshotName = safeSegment("snapshotName").describe("The name of the snapshot");
const location = safeSegment("location").describe("The Azure location, e.g. eastus");
const optionalLocation = safeSegment("location").optional();

const exportPolicyRule = z
  .object({
    allowedClients: z.string().max(1024).optional(),
    cifs: z.boolean().optional(),
    nfsv3: z.boolean().optional(),
    nfsv4: z.boolean().optional(),
    ruleIndex: z.number().int().optional(),
    unixReadOnly: z.boolean().optional(),
    unixReadWrite: z.boolean().optional(),
  })
  .strict();

const exportPolicy = z
  .object({ rules: z.array(exportPolicyRule).max(MAX_COLLECTION_ITEMS).optional() })
  .strict();

const activeDirectory = z
  .object({
    activeDirectoryId: z.string().max(1024).optional(),
    dns: z.string().max(1024).optional(),
    domain: z.string().max(1024).optional(),
    organizationalUnit: z.string().max(1024).optional(),
    password: z.string().max(1024).optional(),
    smbServerName: z.string().max(256).optional(),
    status: z.string().max(64).optional(),
    username: z.string().max(256).optional(),
  })
  .strict();

const accountProperties = z
  .object({
    activeDirectories: z.array(activeDirectory).max(MAX_COLLECTION_ITEMS).optional(),
    provisioningState: z.string().max(64).optional(),
  })
  .strict();

const accountBody = z
  .object({ location, properties: accountProperties.optional(), tags: tags.optional() })
  .strict();

const accountPatchBody = z
  .object({
    location: optionalLocation,
    properties: accountProperties.optional(),
    tags: tags.optional(),
  })
  .strict();

const poolProperties = z.object({ serviceLevel, size: z.number().int().positive() }).strict();

const poolBody = z.object({ location, properties: poolProperties, tags: tags.optional() }).strict();

const poolPatchBody = z
  .object({
    location: optionalLocation,
    properties: z
      .object({ serviceLevel: serviceLevel.optional(), size: z.number().int().positive().optional() })
      .strict()
      .optional(),
    tags: tags.optional(),
  })
  .strict();

const volumeProperties = z
  .object({
    creationToken: z.string().min(16).max(40),
    exportPolicy: exportPolicy.optional(),
    protocolTypes: z.array(z.string().max(64)).max(16).optional(),
    serviceLevel: serviceLevel.optional(),
    snapshotId: z.string().max(1024).optional(),
    subnetId: z.string().min(1).max(1024),
    usageThreshold: z.number().int().positive(),
  })
  .strict();

const volumeBody = z.object({ location, properties: volumeProperties, tags: tags.optional() }).strict();

const volumePatchBody = z
  .object({
    location: optionalLocation,
    properties: z
      .object({
        exportPolicy: exportPolicy.optional(),
        serviceLevel: serviceLevel.optional(),
        usageThreshold: z.number().int().positive().optional(),
      })
      .strict()
      .optional(),
    tags: tags.optional(),
  })
  .strict();

const snapshotBody = z
  .object({
    location,
    properties: z.object({ fileSystemId: z.string().max(1024).optional() }).strict().optional(),
    tags: tags.optional(),
  })
  .strict();

const snapshotPatchBody = z.object({ tags: tags.optional() }).strict();

const nameAvailabilityBody = z
  .object({
    name: safeText(256, "The resource name to check"),
    resourceGroup: safeText(256, "The resource group name"),
    type: z.enum([
      "Microsoft.NetApp/netAppAccounts",
      "Microsoft.NetApp/netAppAccounts/capacityPools",
      "Microsoft.NetApp/netAppAccounts/capacityPools/volumes",
      "Microsoft.NetApp/netAppAccounts/capacityPools/volumes/snapshots",
    ]),
  })
  .strict();

const jsonBody = z
  .record(z.unknown())
  .superRefine((value, ctx) => {
    const problem = inspectPayload(value);
    if (problem !== null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: problem });
      return;
    }
    let encoded: string;
    try {
      encoded = JSON.stringify(value);
    } catch {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Payload must be JSON serializable" });
      return;
    }
    if (encoded.length > MAX_PAYLOAD_BYTES) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Payload is too large" });
    }
  })
  .describe("Free-form JSON request body");

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "ok" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown, redact: (text: string) => string = (text) => text): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redact(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>,
  redact: (text: string) => string
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(
      new Error(`Invalid input: ${parsed.error.issues.map((issue) => issue.message).join("; ")}`),
      redact
    );
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error, redact);
  }
}

interface ToolMeta {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const redact = (text: string): string => client.redact(text);

  function tool<Schema extends z.ZodTypeAny>(
    meta: ToolMeta,
    schema: Schema,
    execute: (parsed: z.infer<Schema>) => Promise<unknown>
  ): McpTool {
    return {
      name: meta.name,
      description: meta.description,
      method: meta.method,
      path: meta.path,
      operationId: meta.operationId,
      inputSchema: schema,
      handler: (input) => run(schema, input, execute, redact),
    };
  }

  const accountScope = { accountName, apiVersion, resourceGroupName, subscriptionId };
  const poolScope = { ...accountScope, poolName };
  const volumeScope = { ...poolScope, volumeName };
  const snapshotScope = { ...volumeScope, snapshotName };

  const accountsBase =
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts";
  const poolsBase = `${accountsBase}/{accountName}/capacityPools`;
  const volumesBase = `${poolsBase}/{poolName}/volumes`;
  const snapshotsBase = `${volumesBase}/{volumeName}/snapshots`;

  return [
    tool(
      {
        name: "operations_list",
        description: "List all operations available on the Microsoft.NetApp resource provider.",
        method: "GET",
        path: "/providers/Microsoft.NetApp/operations",
        operationId: "Operations_List",
      },
      z.object({ apiVersion, subscriptionId }).strict(),
      (parsed) => client.operationsList(parsed)
    ),
    tool(
      {
        name: "check_file_path_availability",
        description: "Check whether a volume file path is available in a location.",
        method: "POST",
        path: "/subscriptions/{subscriptionId}/providers/Microsoft.NetApp/locations/{location}/checkFilePathAvailability",
        operationId: "CheckFilePathAvailability",
      },
      z.object({ apiVersion, body: jsonBody.optional(), location, subscriptionId }).strict(),
      (parsed) =>
        client.checkFilePathAvailability({
          apiVersion: parsed.apiVersion,
          body: parsed.body ?? {},
          location: parsed.location,
          subscriptionId: parsed.subscriptionId,
        })
    ),
    tool(
      {
        name: "check_name_availability",
        description: "Check whether a NetApp resource name is available in a location.",
        method: "POST",
        path: "/subscriptions/{subscriptionId}/providers/Microsoft.NetApp/locations/{location}/checkNameAvailability",
        operationId: "CheckNameAvailability",
      },
      z.object({ apiVersion, body: nameAvailabilityBody, location, subscriptionId }).strict(),
      (parsed) =>
        client.checkNameAvailability({
          apiVersion: parsed.apiVersion,
          body: parsed.body,
          location: parsed.location,
          subscriptionId: parsed.subscriptionId,
        })
    ),
    tool(
      {
        name: "accounts_list",
        description: "List and describe all NetApp accounts in a resource group.",
        method: "GET",
        path: accountsBase,
        operationId: "Accounts_List",
      },
      z.object({ apiVersion, resourceGroupName, subscriptionId }).strict(),
      (parsed) => client.accountsList(parsed)
    ),
    tool(
      {
        name: "accounts_create_or_update",
        description: "Create or update a NetApp account in a resource group.",
        method: "PUT",
        path: `${accountsBase}/{accountName}`,
        operationId: "Accounts_CreateOrUpdate",
      },
      z.object({ ...accountScope, body: accountBody }).strict(),
      (parsed) => client.accountsCreateOrUpdate({ ...parsed })
    ),
    tool(
      {
        name: "accounts_get",
        description: "Get a single NetApp account.",
        method: "GET",
        path: `${accountsBase}/{accountName}`,
        operationId: "Accounts_Get",
      },
      z.object(accountScope).strict(),
      (parsed) => client.accountsGet(parsed)
    ),
    tool(
      {
        name: "accounts_delete",
        description: "Delete a NetApp account and all resources it contains.",
        method: "DELETE",
        path: `${accountsBase}/{accountName}`,
        operationId: "Accounts_Delete",
      },
      z.object(accountScope).strict(),
      (parsed) => client.accountsDelete(parsed)
    ),
    tool(
      {
        name: "accounts_update",
        description: "Patch the tags or properties of a NetApp account.",
        method: "PATCH",
        path: `${accountsBase}/{accountName}`,
        operationId: "Accounts_Update",
      },
      z.object({ ...accountScope, body: accountPatchBody }).strict(),
      (parsed) => client.accountsUpdate({ ...parsed })
    ),
    tool(
      {
        name: "pools_list",
        description: "List all capacity pools in a NetApp account.",
        method: "GET",
        path: poolsBase,
        operationId: "Pools_List",
      },
      z.object(accountScope).strict(),
      (parsed) => client.poolsList(parsed)
    ),
    tool(
      {
        name: "pools_create_or_update",
        description: "Create or update a capacity pool within a NetApp account.",
        method: "PUT",
        path: `${poolsBase}/{poolName}`,
        operationId: "Pools_CreateOrUpdate",
      },
      z.object({ ...poolScope, body: poolBody }).strict(),
      (parsed) => client.poolsCreateOrUpdate({ ...parsed })
    ),
    tool(
      {
        name: "pools_get",
        description: "Get the details of a capacity pool.",
        method: "GET",
        path: `${poolsBase}/{poolName}`,
        operationId: "Pools_Get",
      },
      z.object(poolScope).strict(),
      (parsed) => client.poolsGet(parsed)
    ),
    tool(
      {
        name: "pools_delete",
        description: "Delete a capacity pool.",
        method: "DELETE",
        path: `${poolsBase}/{poolName}`,
        operationId: "Pools_Delete",
      },
      z.object(poolScope).strict(),
      (parsed) => client.poolsDelete(parsed)
    ),
    tool(
      {
        name: "pools_update",
        description: "Patch the service level or size of a capacity pool.",
        method: "PATCH",
        path: `${poolsBase}/{poolName}`,
        operationId: "Pools_Update",
      },
      z.object({ ...poolScope, body: poolPatchBody }).strict(),
      (parsed) => client.poolsUpdate({ ...parsed })
    ),
    tool(
      {
        name: "volumes_list",
        description: "List all volumes within a capacity pool.",
        method: "GET",
        path: volumesBase,
        operationId: "Volumes_List",
      },
      z.object(poolScope).strict(),
      (parsed) => client.volumesList(parsed)
    ),
    tool(
      {
        name: "volumes_create_or_update",
        description: "Create or update a volume within a capacity pool.",
        method: "PUT",
        path: `${volumesBase}/{volumeName}`,
        operationId: "Volumes_CreateOrUpdate",
      },
      z.object({ ...volumeScope, body: volumeBody }).strict(),
      (parsed) => client.volumesCreateOrUpdate({ ...parsed })
    ),
    tool(
      {
        name: "volumes_get",
        description: "Get the details of a volume.",
        method: "GET",
        path: `${volumesBase}/{volumeName}`,
        operationId: "Volumes_Get",
      },
      z.object(volumeScope).strict(),
      (parsed) => client.volumesGet(parsed)
    ),
    tool(
      {
        name: "volumes_delete",
        description: "Delete a volume.",
        method: "DELETE",
        path: `${volumesBase}/{volumeName}`,
        operationId: "Volumes_Delete",
      },
      z.object(volumeScope).strict(),
      (parsed) => client.volumesDelete(parsed)
    ),
    tool(
      {
        name: "volumes_update",
        description: "Patch the export policy, service level or quota of a volume.",
        method: "PATCH",
        path: `${volumesBase}/{volumeName}`,
        operationId: "Volumes_Update",
      },
      z.object({ ...volumeScope, body: volumePatchBody }).strict(),
      (parsed) => client.volumesUpdate({ ...parsed })
    ),
    tool(
      {
        name: "mount_targets_list",
        description: "List all mount targets associated with a volume.",
        method: "GET",
        path: `${volumesBase}/{volumeName}/mountTargets`,
        operationId: "MountTargets_List",
      },
      z.object(volumeScope).strict(),
      (parsed) => client.mountTargetsList(parsed)
    ),
    tool(
      {
        name: "snapshots_list",
        description: "List all snapshots associated with a volume.",
        method: "GET",
        path: snapshotsBase,
        operationId: "Snapshots_List",
      },
      z.object(volumeScope).strict(),
      (parsed) => client.snapshotsList(parsed)
    ),
    tool(
      {
        name: "snapshots_create",
        description: "Create a snapshot within a volume.",
        method: "PUT",
        path: `${snapshotsBase}/{snapshotName}`,
        operationId: "Snapshots_Create",
      },
      z.object({ ...snapshotScope, body: snapshotBody }).strict(),
      (parsed) => client.snapshotsCreate({ ...parsed })
    ),
    tool(
      {
        name: "snapshots_get",
        description: "Get the details of a snapshot.",
        method: "GET",
        path: `${snapshotsBase}/{snapshotName}`,
        operationId: "Snapshots_Get",
      },
      z.object(snapshotScope).strict(),
      (parsed) => client.snapshotsGet(parsed)
    ),
    tool(
      {
        name: "snapshots_delete",
        description: "Delete a snapshot.",
        method: "DELETE",
        path: `${snapshotsBase}/{snapshotName}`,
        operationId: "Snapshots_Delete",
      },
      z.object(snapshotScope).strict(),
      (parsed) => client.snapshotsDelete(parsed)
    ),
    tool(
      {
        name: "snapshots_update",
        description: "Patch the tags of a snapshot.",
        method: "PATCH",
        path: `${snapshotsBase}/{snapshotName}`,
        operationId: "Snapshots_Update",
      },
      z.object({ ...snapshotScope, body: snapshotPatchBody }).strict(),
      (parsed) => client.snapshotsUpdate({ ...parsed })
    ),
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
        return { content: [{ type: "text", text: client.redact(`Unknown tool: ${name}`) }], isError: true };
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
