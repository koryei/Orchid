import { z } from "zod";
import {
  ApiError,
  SDK_ENDPOINTS,
  ServiceFabricMeshClient,
  type ApplicationResourceDescription,
  type EndpointSpec,
  type GatewayResourceDescription,
  type NetworkResourceDescription,
  type SecretResourceDescription,
  type SecretValueResourceDescription,
  type VolumeResourceDescription,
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

const subscriptionId = identifier.describe("The customer subscription identifier.");
const resourceGroupName = identifier.describe("Azure resource group name.");
const applicationResourceName = identifier.describe("The identity of the application.");
const serviceResourceName = identifier.describe("The identity of the service.");
const replicaName = identifier.describe("Service Fabric replica name.");
const codePackageName = identifier.describe("The name of the code package of the service.");
const gatewayResourceName = identifier.describe("The identity of the gateway.");
const networkResourceName = identifier.describe("The identity of the network.");
const secretResourceName = identifier.describe("The name of the secret resource.");
const secretValueResourceName = identifier.describe(
  "The name of the secret resource value, typically the version identifier."
);
const volumeResourceName = identifier.describe("The identity of the volume.");
const tail = z
  .number()
  .int()
  .min(0)
  .max(100_000)
  .optional()
  .describe("Number of lines to show from the end of the logs. Default is 100.");

const applicationScope = {
  subscriptionId,
  resourceGroupName,
  applicationResourceName,
} as const;

const serviceScope = { ...applicationScope, serviceResourceName } as const;
const secretValueScope = {
  subscriptionId,
  resourceGroupName,
  secretResourceName,
  secretValueResourceName,
} as const;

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
 * Strict request-body schema for a tracked Azure resource.
 *
 * The runtime shape is fully validated (`strict()` rejects unknown keys); the
 * declared type is the SDK interface consumed by the client method.
 */
function resourceBody<T>(description: string): z.ZodType<T> {
  const schema = z
    .object({
      location: z.string().min(1).max(MAX_STRING_LENGTH).describe("The geo-location where the resource lives."),
      properties: z
        .record(z.string().max(MAX_STRING_LENGTH), jsonValue)
        .refine((record) => Object.keys(record).length <= MAX_BODY_KEYS, "Too many properties")
        .describe("Resource specific properties payload."),
      tags: tagRecord.optional().describe("Resource tags."),
    })
    .strict()
    .describe(description);
  return schema as unknown as z.ZodType<T>;
}

/**
 * Resolve an SDK endpoint from an OpenAPI `operationId` such as
 * `CodePackage_GetContainerLogs`. The SDK names each operation after its
 * camel-cased operationId, so the lookup is derived instead of duplicated.
 */
function findEndpoint(operationId: string): EndpointSpec {
  const parts = operationId.split("_");
  const head = parts[0] ?? "";
  const name =
    head.charAt(0).toLowerCase() +
    head.slice(1) +
    parts
      .slice(1)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join("");
  for (const entry of SDK_ENDPOINTS) {
    if (entry.operationId === name) {
      return entry;
    }
  }
  throw new Error(`Unknown operationId: ${operationId}`);
}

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

interface ToolMeta {
  readonly name: string;
  readonly operationId: string;
  readonly description: string;
}

function meta(name: string, operationId: string, description: string): ToolMeta {
  return { name, operationId, description };
}

function tool<Schema extends z.ZodTypeAny>(
  client: ServiceFabricMeshClient,
  schema: Schema,
  info: ToolMeta,
  request: (client: ServiceFabricMeshClient, input: z.infer<Schema>) => Promise<unknown>
): McpTool<Schema> {
  const endpoint = findEndpoint(info.operationId);
  return {
    name: info.name,
    description: info.description,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: schema,
    handler: (input) => run(schema, input, (parsed) => request(client, parsed)),
  };
}

function buildTools(client: ServiceFabricMeshClient): readonly McpTool[] {
  const subscriptionOnly = z.object({ subscriptionId }).strict();
  const resourceGroupScope = z.object({ subscriptionId, resourceGroupName }).strict();
  const applicationInput = z.object(applicationScope).strict();
  const serviceInput = z.object(serviceScope).strict();
  const secretValueInput = z.object(secretValueScope).strict();

  return [
    tool(client, z.object({}).strict(), meta("operations_list", "Operations_List",
      "Lists all of the available operations provided by the Service Fabric Mesh resource provider."),
      (c) => c.operationsList()),

    tool(client, subscriptionOnly, meta("application_list_by_subscription", "Application_ListBySubscription",
      "Gets all the application resources in a given subscription."),
      (c, i) => c.applicationListBySubscription(i.subscriptionId)),

    tool(client, subscriptionOnly, meta("gateway_list_by_subscription", "Gateway_ListBySubscription",
      "Gets all the gateway resources in a given subscription."),
      (c, i) => c.gatewayListBySubscription(i.subscriptionId)),

    tool(client, subscriptionOnly, meta("network_list_by_subscription", "Network_ListBySubscription",
      "Gets all the network resources in a given subscription."),
      (c, i) => c.networkListBySubscription(i.subscriptionId)),

    tool(client, subscriptionOnly, meta("secret_list_by_subscription", "Secret_ListBySubscription",
      "Gets all the secret resources in a given subscription."),
      (c, i) => c.secretListBySubscription(i.subscriptionId)),

    tool(client, subscriptionOnly, meta("volume_list_by_subscription", "Volume_ListBySubscription",
      "Gets all the volume resources in a given subscription."),
      (c, i) => c.volumeListBySubscription(i.subscriptionId)),

    tool(client, resourceGroupScope, meta("application_list_by_resource_group", "Application_ListByResourceGroup",
      "Gets all the application resources in a given resource group."),
      (c, i) => c.applicationListByResourceGroup(i.subscriptionId, i.resourceGroupName)),

    tool(client, applicationInput, meta("application_delete", "Application_Delete",
      "Deletes the application resource identified by the name."),
      (c, i) => c.applicationDelete(i.subscriptionId, i.resourceGroupName, i.applicationResourceName)),

    tool(client, applicationInput, meta("application_get", "Application_Get",
      "Gets the application resource with the given name."),
      (c, i) => c.applicationGet(i.subscriptionId, i.resourceGroupName, i.applicationResourceName)),

    tool(client, z.object({
      ...applicationScope,
      body: resourceBody<ApplicationResourceDescription>("Description for creating an application resource."),
    }).strict(), meta("application_create", "Application_Create",
      "Creates or updates an application resource with the specified name and properties."),
      (c, i) => c.applicationCreate(i.subscriptionId, i.resourceGroupName, i.applicationResourceName, i.body)),

    tool(client, applicationInput, meta("service_list", "Service_List",
      "Lists all the service resources of an application."),
      (c, i) => c.serviceList(i.subscriptionId, i.resourceGroupName, i.applicationResourceName)),

    tool(client, serviceInput, meta("service_get", "Service_Get",
      "Gets the service resource with the given name."),
      (c, i) => c.serviceGet(i.subscriptionId, i.resourceGroupName, i.applicationResourceName, i.serviceResourceName)),

    tool(client, serviceInput, meta("service_replica_list", "ServiceReplica_List",
      "Gets the replicas of a given service."),
      (c, i) => c.serviceReplicaList(
        i.subscriptionId, i.resourceGroupName, i.applicationResourceName, i.serviceResourceName)),

    tool(client, z.object({ ...serviceScope, replicaName }).strict(), meta("service_replica_get", "ServiceReplica_Get",
      "Gets the given replica of the service of an application."),
      (c, i) => c.serviceReplicaGet(
        i.subscriptionId, i.resourceGroupName, i.applicationResourceName, i.serviceResourceName, i.replicaName)),

    tool(client, z.object({
      ...serviceScope,
      replicaName,
      codePackageName,
      tail,
    }).strict(), meta("code_package_get_container_logs", "CodePackage_GetContainerLogs",
      "Gets the logs for the container of the specified code package of the service replica."),
      (c, i) => c.codePackageGetContainerLogs(
        i.subscriptionId, i.resourceGroupName, i.applicationResourceName,
        i.serviceResourceName, i.replicaName, i.codePackageName, i.tail)),

    tool(client, resourceGroupScope, meta("gateway_list_by_resource_group", "Gateway_ListByResourceGroup",
      "Gets all the gateway resources in a given resource group."),
      (c, i) => c.gatewayListByResourceGroup(i.subscriptionId, i.resourceGroupName)),

    tool(client, z.object({ subscriptionId, resourceGroupName, gatewayResourceName }).strict(),
      meta("gateway_delete", "Gateway_Delete", "Deletes the gateway resource identified by the name."),
      (c, i) => c.gatewayDelete(i.subscriptionId, i.resourceGroupName, i.gatewayResourceName)),

    tool(client, z.object({ subscriptionId, resourceGroupName, gatewayResourceName }).strict(),
      meta("gateway_get", "Gateway_Get", "Gets the gateway resource with the given name."),
      (c, i) => c.gatewayGet(i.subscriptionId, i.resourceGroupName, i.gatewayResourceName)),

    tool(client, z.object({
      subscriptionId,
      resourceGroupName,
      gatewayResourceName,
      body: resourceBody<GatewayResourceDescription>("Description for creating a gateway resource."),
    }).strict(), meta("gateway_create", "Gateway_Create",
      "Creates or updates a gateway resource with the specified name and properties."),
      (c, i) => c.gatewayCreate(i.subscriptionId, i.resourceGroupName, i.gatewayResourceName, i.body)),

    tool(client, resourceGroupScope, meta("network_list_by_resource_group", "Network_ListByResourceGroup",
      "Gets all the network resources in a given resource group."),
      (c, i) => c.networkListByResourceGroup(i.subscriptionId, i.resourceGroupName)),

    tool(client, z.object({ subscriptionId, resourceGroupName, networkResourceName }).strict(),
      meta("network_delete", "Network_Delete", "Deletes the network resource identified by the name."),
      (c, i) => c.networkDelete(i.subscriptionId, i.resourceGroupName, i.networkResourceName)),

    tool(client, z.object({ subscriptionId, resourceGroupName, networkResourceName }).strict(),
      meta("network_get", "Network_Get", "Gets the network resource with the given name."),
      (c, i) => c.networkGet(i.subscriptionId, i.resourceGroupName, i.networkResourceName)),

    tool(client, z.object({
      subscriptionId,
      resourceGroupName,
      networkResourceName,
      body: resourceBody<NetworkResourceDescription>("Description for creating a network resource."),
    }).strict(), meta("network_create", "Network_Create",
      "Creates or updates a network resource with the specified name and properties."),
      (c, i) => c.networkCreate(i.subscriptionId, i.resourceGroupName, i.networkResourceName, i.body)),

    tool(client, resourceGroupScope, meta("secret_list_by_resource_group", "Secret_ListByResourceGroup",
      "Gets all the secret resources in a given resource group."),
      (c, i) => c.secretListByResourceGroup(i.subscriptionId, i.resourceGroupName)),

    tool(client, z.object({ subscriptionId, resourceGroupName, secretResourceName }).strict(),
      meta("secret_delete", "Secret_Delete", "Deletes the secret resource identified by the name."),
      (c, i) => c.secretDelete(i.subscriptionId, i.resourceGroupName, i.secretResourceName)),

    tool(client, z.object({ subscriptionId, resourceGroupName, secretResourceName }).strict(),
      meta("secret_get", "Secret_Get", "Gets the secret resource with the given name."),
      (c, i) => c.secretGet(i.subscriptionId, i.resourceGroupName, i.secretResourceName)),

    tool(client, z.object({
      subscriptionId,
      resourceGroupName,
      secretResourceName,
      body: resourceBody<SecretResourceDescription>("Description for creating a secret resource."),
    }).strict(), meta("secret_create", "Secret_Create",
      "Creates or updates a secret resource with the specified name and properties."),
      (c, i) => c.secretCreate(i.subscriptionId, i.resourceGroupName, i.secretResourceName, i.body)),

    tool(client, z.object({ subscriptionId, resourceGroupName, secretResourceName }).strict(),
      meta("secret_value_list", "SecretValue_List",
        "Lists the names of all values of the specified secret resource."),
      (c, i) => c.secretValueList(i.subscriptionId, i.resourceGroupName, i.secretResourceName)),

    tool(client, secretValueInput, meta("secret_value_delete", "SecretValue_Delete",
      "Deletes the specified value of the named secret resource."),
      (c, i) => c.secretValueDelete(
        i.subscriptionId, i.resourceGroupName, i.secretResourceName, i.secretValueResourceName)),

    tool(client, secretValueInput, meta("secret_value_get", "SecretValue_Get",
      "Gets the specified secret value resource without revealing the secret value."),
      (c, i) => c.secretValueGet(
        i.subscriptionId, i.resourceGroupName, i.secretResourceName, i.secretValueResourceName)),

    tool(client, z.object({
      ...secretValueScope,
      body: resourceBody<SecretValueResourceDescription>("Description for creating a value of a secret resource."),
    }).strict(), meta("secret_value_create", "SecretValue_Create",
      "Adds the specified value as a new version of the specified secret resource."),
      (c, i) => c.secretValueCreate(
        i.subscriptionId, i.resourceGroupName, i.secretResourceName, i.secretValueResourceName, i.body)),

    tool(client, secretValueInput, meta("secret_value_list_value", "SecretValue_ListValue",
      "Lists the decrypted value of the specified named value of the secret resource."),
      (c, i) => c.secretValueListValue(
        i.subscriptionId, i.resourceGroupName, i.secretResourceName, i.secretValueResourceName)),

    tool(client, resourceGroupScope, meta("volume_list_by_resource_group", "Volume_ListByResourceGroup",
      "Gets all the volume resources in a given resource group."),
      (c, i) => c.volumeListByResourceGroup(i.subscriptionId, i.resourceGroupName)),

    tool(client, z.object({ subscriptionId, resourceGroupName, volumeResourceName }).strict(),
      meta("volume_delete", "Volume_Delete", "Deletes the volume resource identified by the name."),
      (c, i) => c.volumeDelete(i.subscriptionId, i.resourceGroupName, i.volumeResourceName)),

    tool(client, z.object({ subscriptionId, resourceGroupName, volumeResourceName }).strict(),
      meta("volume_get", "Volume_Get", "Gets the volume resource with the given name."),
      (c, i) => c.volumeGet(i.subscriptionId, i.resourceGroupName, i.volumeResourceName)),

    tool(client, z.object({
      subscriptionId,
      resourceGroupName,
      volumeResourceName,
      body: resourceBody<VolumeResourceDescription>("Description for creating a volume resource."),
    }).strict(), meta("volume_create", "Volume_Create",
      "Creates or updates a volume resource with the specified name and properties."),
      (c, i) => c.volumeCreate(i.subscriptionId, i.resourceGroupName, i.volumeResourceName, i.body)),
  ];
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ServiceFabricMeshClient): readonly McpTool[] {
  return buildTools(client);
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ServiceFabricMeshClient): McpServer {
  const tools = buildTools(client);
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
export const MCP_TOOLS: readonly McpTool[] = buildTools(new ServiceFabricMeshClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ServiceFabricMeshClient());
