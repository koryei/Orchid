/**
 * Semantic MCP server over the Service Fabric Mesh SDK.
 *
 * Every tool is generated from the operation table: the tool name is the
 * snake_case operationId, the Zod input schema is assembled from the path
 * placeholders of the row (plus the optional `tail` query and JSON body), and
 * the handler forwards the split input to the generic SDK request method.
 */
import { z } from "zod";
import { BY_OPERATION, OPERATIONS, SDK_ENDPOINTS, toolName, type Operation } from "./table";
import { paramNames } from "./security";
import { ApiError, ServiceFabricMeshClient } from "./transport";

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

/** Semantic MCP server exposing every operation of the Service Fabric Mesh API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-servicefabricmesh-2018-09-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

/** Maximum accepted length of any identifier or free-form string input. */
const MAX_STRING_LENGTH = 512;
/** Maximum accepted depth of a JSON body value. */
const MAX_BODY_DEPTH = 16;
/** Maximum accepted number of keys in a body record. */
const MAX_BODY_KEYS = 256;

/** Keys that could pollute an object prototype when parsed blindly. */
const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** True when `value` (or anything nested inside it) carries a polluting key. */
function containsUnsafeKey(value: unknown, depth = 0): boolean {
  if (depth > 64 || value === null || typeof value !== "object") {
    return false;
  }
  if (Array.isArray(value)) {
    return value.some((item) => containsUnsafeKey(item, depth + 1));
  }
  for (const key of Object.keys(value)) {
    if (UNSAFE_KEYS.has(key)) {
      return true;
    }
    if (containsUnsafeKey((value as Record<string, unknown>)[key], depth + 1)) {
      return true;
    }
  }
  return false;
}

/**
 * Decode a value up to three times; true when any decoding reveals a path
 * separator, a traversal segment or a control character.
 */
function isUnsafeIdentifier(value: string): boolean {
  let decoded = value;
  for (let round = 0; round < 3; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      break;
    }
    if (next === decoded) {
      break;
    }
    decoded = next;
  }
  return (
    decoded === "." ||
    decoded === ".." ||
    /[\\/]/.test(decoded) ||
    /[\u0000-\u001f\u007f]/.test(decoded)
  );
}

/**
 * Identifier schema: bounded length, no control characters, no path separators
 * and no traversal segments (including encoded ones). This blocks traversal
 * (`../`, `%2e%2e`, encoded slashes), CRLF header injection and oversized
 * payloads at the schema boundary before any request is built.
 */
const identifier = z
  .string()
  .min(1)
  .max(MAX_STRING_LENGTH)
  .refine(
    (value) => !isUnsafeIdentifier(value),
    "Unsafe identifier: path separators, traversal segments and control characters are rejected"
  );

/** Schema and description of every path parameter used by the API. */
const PATH_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  subscriptionId: identifier.describe("The customer subscription identifier."),
  resourceGroupName: identifier.describe("Azure resource group name."),
  applicationResourceName: identifier.describe("The identity of the application."),
  serviceResourceName: identifier.describe("The identity of the service."),
  replicaName: identifier.describe("Service Fabric replica name."),
  codePackageName: identifier.describe("The name of the code package of the service."),
  gatewayResourceName: identifier.describe("The identity of the gateway."),
  networkResourceName: identifier.describe("The identity of the network."),
  secretResourceName: identifier.describe("The name of the secret resource."),
  secretValueResourceName: identifier.describe(
    "The name of the secret resource value, typically the version identifier."
  ),
  volumeResourceName: identifier.describe("The identity of the volume."),
};

/** Schema of the optional `tail` query parameter of the container log call. */
const tail = z
  .number()
  .int()
  .min(0)
  .max(100_000)
  .optional()
  .describe("Number of lines to show from the end of the logs. Default is 100.");

const QUERY_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = { tail };

/** JSON value schema factory bounded by nesting depth. */
function jsonValueAt(depth: number): z.ZodType<unknown> {
  const scalar = z.union([z.string().max(MAX_STRING_LENGTH), z.number().finite(), z.boolean(), z.null()]);
  if (depth <= 0) {
    return scalar;
  }
  const nestedValue = jsonValueAt(depth - 1);
  return z.union([
    scalar,
    z.array(nestedValue).max(MAX_BODY_KEYS),
    z.record(z.string().max(MAX_STRING_LENGTH), nestedValue).refine(
      (record) => Object.keys(record).length <= MAX_BODY_KEYS,
      "Too many keys"
    ),
  ]);
}

/** JSON value schema with bounded depth and bounded key counts. */
const jsonValue: z.ZodType<unknown> = jsonValueAt(MAX_BODY_DEPTH);

const tagRecord = z
  .record(z.string().max(128), z.string().max(MAX_STRING_LENGTH))
  .refine((record) => Object.keys(record).length <= MAX_BODY_KEYS, "Too many tags");

/**
 * Strict request-body schema for a tracked Azure resource: bounded strings,
 * bounded JSON properties and an optional tag record, with unknown keys
 * rejected.
 */
const resourceBody = z
  .object({
    location: z.string().min(1).max(MAX_STRING_LENGTH).describe("The geo-location where the resource lives."),
    properties: z
      .record(z.string().max(MAX_STRING_LENGTH), jsonValue)
      .refine((record) => Object.keys(record).length <= MAX_BODY_KEYS, "Too many properties")
      .describe("Resource specific properties payload."),
    tags: tagRecord.optional().describe("Resource tags."),
  })
  .strict();

/** Human description of every operation, keyed by SDK operationId. */
const DESCRIPTIONS: Readonly<Record<string, string>> = {
  operationsList: "Lists all of the available operations provided by the Service Fabric Mesh resource provider.",
  applicationListBySubscription: "Gets all the application resources in a given subscription.",
  gatewayListBySubscription: "Gets all the gateway resources in a given subscription.",
  networkListBySubscription: "Gets all the network resources in a given subscription.",
  secretListBySubscription: "Gets all the secret resources in a given subscription.",
  volumeListBySubscription: "Gets all the volume resources in a given subscription.",
  applicationListByResourceGroup: "Gets all the application resources in a given resource group.",
  applicationDelete: "Deletes the application resource identified by the name.",
  applicationGet: "Gets the application resource with the given name.",
  applicationCreate: "Creates or updates an application resource with the specified name and properties.",
  serviceList: "Lists all the service resources of an application.",
  serviceGet: "Gets the service resource with the given name.",
  serviceReplicaList: "Gets the replicas of a given service.",
  serviceReplicaGet: "Gets the given replica of the service of an application.",
  codePackageGetContainerLogs: "Gets the logs for the container of the specified code package of the service replica.",
  gatewayListByResourceGroup: "Gets all the gateway resources in a given resource group.",
  gatewayDelete: "Deletes the gateway resource identified by the name.",
  gatewayGet: "Gets the gateway resource with the given name.",
  gatewayCreate: "Creates or updates a gateway resource with the specified name and properties.",
  networkListByResourceGroup: "Gets all the network resources in a given resource group.",
  networkDelete: "Deletes the network resource identified by the name.",
  networkGet: "Gets the network resource with the given name.",
  networkCreate: "Creates or updates a network resource with the specified name and properties.",
  secretListByResourceGroup: "Gets all the secret resources in a given resource group.",
  secretDelete: "Deletes the secret resource identified by the name.",
  secretGet: "Gets the secret resource with the given name.",
  secretCreate: "Creates or updates a secret resource with the specified name and properties.",
  secretValueList: "Lists the names of all values of the specified secret resource.",
  secretValueDelete: "Deletes the specified value of the named secret resource.",
  secretValueGet: "Gets the specified secret value resource without revealing the secret value.",
  secretValueCreate: "Adds the specified value as a new version of the specified secret resource.",
  secretValueListValue: "Lists the decrypted value of the specified named value of the secret resource.",
  volumeListByResourceGroup: "Gets all the volume resources in a given resource group.",
  volumeDelete: "Deletes the volume resource identified by the name.",
  volumeGet: "Gets the volume resource with the given name.",
  volumeCreate: "Creates or updates a volume resource with the specified name and properties.",
};

function textResult(data: unknown): McpToolResult {
  return { content: [{ type: "text", text: JSON.stringify(data ?? null) }] };
}

/** Error result that never echoes credentials or request headers. */
function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const safeMessage = message.replace(/Bearer\s+\S+/gi, "Bearer [REDACTED]");
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safeMessage}` : safeMessage }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  if (containsUnsafeKey(input)) {
    return errorResult(new Error("Unsafe key: prototype-polluting keys are rejected"));
  }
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

/** Build the input schema of one row from its path, query and body markers. */
function schemaFor(names: readonly string[], extra: string | undefined, queryNames: readonly string[]): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of names) {
    const schema = PATH_SCHEMAS[name];
    if (schema === undefined) {
      throw new Error(`Unknown path parameter: ${name}`);
    }
    shape[name] = schema;
  }
  for (const name of queryNames) {
    const schema = QUERY_SCHEMAS[name];
    if (schema === undefined) {
      throw new Error(`Unknown query parameter: ${name}`);
    }
    shape[name] = schema;
  }
  if (extra === "b") {
    shape.body = resourceBody;
  }
  return z.object(shape).strict();
}

function buildTool(client: ServiceFabricMeshClient, row: Operation): McpTool {
  const [operationId, , path, extra] = row;
  const endpoint = BY_OPERATION.get(operationId);
  if (endpoint === undefined) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  const names = paramNames(path);
  const queryNames = extra === "q" ? ["tail"] : [];
  const schema = schemaFor(names, extra, queryNames);
  const description = DESCRIPTIONS[operationId] ?? `Calls ${operationId}.`;
  return {
    name: toolName(operationId),
    description,
    method: endpoint.method,
    path: endpoint.path,
    operationId,
    inputSchema: schema,
    handler: (input) =>
      run(schema, input, async (parsed) => {
        const values = parsed as Record<string, unknown>;
        const pathParams: Record<string, string> = {};
        for (const name of names) {
          pathParams[name] = String(values[name]);
        }
        const query: Record<string, string | number> = {};
        for (const name of queryNames) {
          const value = values[name];
          if (typeof value === "string" || typeof value === "number") {
            query[name] = value;
          }
        }
        const body = values.body;
        return client.request(endpoint.method, endpoint.path, { pathParams, query, body });
      }),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ServiceFabricMeshClient): readonly McpTool[] {
  return OPERATIONS.map((row) => buildTool(client, row));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ServiceFabricMeshClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const entry = tools.find((candidate) => candidate.name === name);
      if (!entry) {
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
      }
      return entry.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ServiceFabricMeshClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ServiceFabricMeshClient());

export { SDK_ENDPOINTS };
