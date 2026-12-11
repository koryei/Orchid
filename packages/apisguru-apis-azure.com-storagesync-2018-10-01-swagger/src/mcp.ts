import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  assertNoPrototypePollution,
  fillPath,
  redactSecrets,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of Microsoft Storage Sync. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-storagesync-2018-10-01-swagger";
const SERVER_VERSION = "0.0.1";

/* ------------------------------------------------------------------ */
/* Hardened schema primitives                                          */
/* ------------------------------------------------------------------ */

const CTRL = /[\r\n\u0000]/;
const UNSAFE = /\.\.|%2e|%2f|%5c|[\\/]/i;
const MAX_SEGMENT = 256;
const MAX_URI = 4096;
const MAX_DEPTH = 16;
const MAX_BYTES = 65_536;

/** Single URL segment: bounded, no CRLF, no traversal, no separators. */
const segment = (label: string, max = MAX_SEGMENT) =>
  z
    .string()
    .min(1)
    .max(max)
    .refine((value) => !CTRL.test(value), { message: `${label} must not contain CR/LF/NUL characters` })
    .refine((value) => !UNSAFE.test(value), { message: `${label} must not contain traversal or separators` })
    .describe(label);

/** Bounded free-form string without control characters. */
const text = (label: string, max: number) =>
  z
    .string()
    .max(max)
    .refine((value) => !CTRL.test(value), { message: `${label} must not contain CR/LF/NUL characters` })
    .describe(label);

const depthOf = (value: unknown, depth = 0): number => {
  if (depth > MAX_DEPTH || value === null || typeof value !== "object") {
    return depth;
  }
  if (Array.isArray(value)) {
    return value.reduce((max, item) => Math.max(max, depthOf(item, depth + 1)), depth);
  }
  return Object.keys(value).reduce(
    (max, key) => Math.max(max, depthOf((value as Record<string, unknown>)[key], depth + 1)),
    depth
  );
};

const jsonSize = (value: unknown): number => {
  try {
    return JSON.stringify(value)?.length ?? 0;
  } catch {
    return Number.MAX_SAFE_INTEGER;
  }
};

/** Depth, size and pollution guard applied before any record parse. */
function guard(value: unknown): unknown {
  if (value === undefined) {
    return value;
  }
  if (depthOf(value) > MAX_DEPTH) {
    throw new Error(`properties must not nest deeper than ${MAX_DEPTH} levels`);
  }
  if (jsonSize(value) > MAX_BYTES) {
    throw new Error(`properties must not exceed ${MAX_BYTES} bytes`);
  }
  assertNoPrototypePollution(value);
  return value;
}

const apiVersion = z
  .string()
  .min(1)
  .max(32)
  .refine((value) => !CTRL.test(value), { message: "apiVersion must not contain CR/LF/NUL characters" })
  .optional()
  .describe("The API version to use for this operation (defaults to 2018-10-01)");

/** One Zod field per path parameter name used by the route table. */
const PARAMS: Record<string, z.ZodTypeAny> = {
  subscriptionId: segment("The ID of the target subscription", 128),
  resourceGroupName: segment("The name of the resource group. The name is case insensitive", 90),
  storageSyncServiceName: segment("Name of Storage Sync Service resource"),
  serverId: segment("GUID identifying the on-premises server"),
  syncGroupName: segment("Name of Sync Group resource"),
  cloudEndpointName: segment("Name of Cloud Endpoint object"),
  serverEndpointName: segment("Name of Server Endpoint object"),
  workflowId: segment("Workflow Id"),
  locationName: segment("The desired region for the name check"),
};

/** Arbitrary JSON object body, hardened by {@link guard}. */
const jsonObject = z.preprocess(guard, z.record(z.unknown()));

const stringMap = z.record(z.string().max(1024)).refine((value) => Object.keys(value).length <= 64, {
  message: "tags must not contain more than 64 entries",
});

const restoreFields = {
  azureFileShareUri: text("Azure file share URI", MAX_URI).optional(),
  partition: text("Partition", 128).optional(),
  replicaGroup: text("Replica group", 128).optional(),
  requestId: text("Request id", 128).optional(),
  restoreFileSpec: z
    .array(z.object({ path: text("Restore file path", 1024).optional(), isdir: z.boolean().optional() }).strict())
    .max(256)
    .optional(),
  sourceAzureFileShareUri: text("Source Azure file share URI", MAX_URI).optional(),
  status: text("Status", 128).optional(),
};

const tiering = {
  cloudTiering: z.enum(["on", "off"]).optional(),
  offlineDataTransfer: z.enum(["on", "off"]).optional(),
  offlineDataTransferShareName: text("Offline data transfer share name", 256).optional(),
  tierFilesOlderThanDays: z.number().int().min(0).max(36_500).optional(),
  volumeFreeSpacePercent: z.number().int().min(0).max(100).optional(),
};

/** Request body schema per operation that carries a body. */
const BODIES: Record<string, z.ZodTypeAny> = {
  StorageSyncServices_CheckNameAvailability: z
    .object({ name: z.string().min(1).max(260), type: z.literal("Microsoft.StorageSync/storageSyncServices") })
    .strict(),
  StorageSyncServices_Update: z
    .object({ tags: stringMap.optional(), properties: jsonObject.optional() })
    .strict()
    .optional(),
  StorageSyncServices_Create: z
    .object({ location: z.string().min(1).max(64), tags: stringMap.optional(), properties: jsonObject.optional() })
    .strict(),
  RegisteredServers_Create: z.object({ properties: jsonObject.optional() }).strict().optional(),
  RegisteredServers_triggerRollover: z
    .object({ serverCertificate: text("Server certificate", 16_384).optional() })
    .strict()
    .optional(),
  SyncGroups_Create: z.object({ properties: jsonObject.optional() }).strict().optional(),
  CloudEndpoints_Create: z
    .object({
      properties: z
        .object({
          storageAccountResourceId: text("Storage account resource id", 1024).optional(),
          storageAccountShareName: text("Storage account share name", 256).optional(),
          storageAccountTenantId: text("Storage account tenant id", 128).optional(),
        })
        .strict()
        .optional(),
    })
    .strict()
    .optional(),
  CloudEndpoints_PostBackup: z
    .object({ azureFileShare: text("Azure file share", 1024).optional() })
    .strict()
    .optional(),
  CloudEndpoints_PreBackup: z
    .object({ azureFileShare: text("Azure file share", 1024).optional() })
    .strict()
    .optional(),
  CloudEndpoints_PostRestore: z
    .object({ ...restoreFields, failedFileList: text("Failed file list", MAX_BYTES).optional() })
    .strict()
    .optional(),
  CloudEndpoints_PreRestore: z
    .object({
      ...restoreFields,
      backupMetadataPropertyBag: text("Backup metadata property bag", MAX_BYTES).optional(),
      pauseWaitForSyncDrainTimePeriodInSeconds: z.number().int().min(0).max(86_400).optional(),
    })
    .strict()
    .optional(),
  ServerEndpoints_Create: z
    .object({
      properties: z
        .object({
          ...tiering,
          friendlyName: text("Friendly name", 256).optional(),
          serverLocalPath: text("Server local path", 1024).optional(),
          serverResourceId: text("Server resource id", 1024).optional(),
        })
        .strict()
        .optional(),
    })
    .strict()
    .optional(),
  ServerEndpoints_Update: z
    .object({ properties: z.object(tiering).strict().optional() })
    .strict()
    .optional(),
  ServerEndpoints_recallAction: z
    .object({ pattern: text("Pattern", 256).optional(), recallPath: text("Recall path", 1024).optional() })
    .strict()
    .optional(),
};

/* ------------------------------------------------------------------ */
/* Naming and result helpers                                           */
/* ------------------------------------------------------------------ */

/** `Operations_List` -> `operations_list`. */
const snake = (id: string): string => id.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();

function textResult(data: unknown): McpToolResult {
  let out: string;
  if (data === undefined) {
    out = "null";
  } else if (typeof data === "string") {
    out = data;
  } else {
    out = JSON.stringify(data);
  }
  return { content: [{ type: "text", text: out }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
  const message = redactSecrets(error instanceof Error ? error.message : "Unknown error");
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/* ------------------------------------------------------------------ */
/* Tool catalogue                                                      */
/* ------------------------------------------------------------------ */

/** Path parameter names of one path template. */
const pathParams = (path: string): string[] => [...path.matchAll(/\{([^}]+)\}/g)].map((m) => String(m[1]));

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const fields: Record<string, z.ZodTypeAny> = { apiVersion };
    for (const name of pathParams(endpoint.path)) {
      const field = PARAMS[name];
      if (field) {
        fields[name] = field;
      }
    }
    const body = BODIES[endpoint.operationId];
    const inputSchema = z.object(body ? { ...fields, body } : fields).strict();
    return {
      name: snake(endpoint.operationId),
      description: `Microsoft Storage Sync: ${endpoint.operationId} (${endpoint.method} ${endpoint.path}).`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        let parsed: Record<string, unknown>;
        try {
          parsed = inputSchema.parse(input) as Record<string, unknown>;
        } catch (error) {
          return errorResult(error);
        }
        const { body: payload, ...params } = parsed;
        try {
          const data = await client.req(
            endpoint.method,
            fillPath(endpoint.path, params),
            params as { apiVersion?: string },
            undefined,
            payload
          );
          return textResult(data);
        } catch (error) {
          return errorResult(error);
        }
      },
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
