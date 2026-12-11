/**
 * Semantic MCP server for AWS Cloud Map (Service Discovery, 2017-03-14).
 *
 * Every OpenAPI operation is exposed as one MCP tool. Tool metadata and
 * handlers are generated from the endpoint table; each tool's Zod input schema
 * is assembled from the operation's required members and path selector, so no
 * schema is typed out by hand. Every schema is bounded in depth, size and key
 * names so hostile input cannot pollute prototypes or exhaust the process.
 */
import { z } from "zod";
import { ENDPOINT_ROWS, SERVICE_TARGET_PREFIX } from "./endpoint-table";
import {
  ServiceDiscoveryClient,
  type EndpointMethod,
} from "./client";
import { assertSafePayload, inspectPayload } from "./sanitize";
import type { JsonObject } from "./types";

/** Maximum string length accepted for a free-form value. */
const MAX_VALUE_LENGTH = 4096;
/** Maximum nesting depth accepted for a free-form value. */
const MAX_VALUE_DEPTH = 8;
/** Maximum array length accepted for a free-form value. */
const MAX_VALUE_ITEMS = 256;
/** Maximum number of members accepted in a free-form map. */
const MAX_MAP_KEYS = 128;

const resourceIdSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("Identifier of a Cloud Map namespace, service, instance or operation.");

const arnSchema = z
  .string()
  .min(1)
  .max(1011)
  .regex(/^arn:[a-z0-9-]+:[a-z0-9-]*:[a-z0-9-]*:[0-9]*:.+$/)
  .describe("Amazon Resource Name of a Cloud Map resource.");

const nameSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("Name of the namespace or service, e.g. example.com or backend.");

const descriptionSchema = z
  .string()
  .max(1024)
  .describe("Human readable description of the resource.");

const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("Key identifier of the tag."),
    Value: z.string().max(256).describe("Value associated with the tag key."),
  })
  .describe("A custom key-value pair associated with a resource.");

const tagListSchema = z
  .array(tagSchema)
  .max(200)
  .describe("Tags to apply to the resource.");

const tagKeysSchema = z
  .array(z.string().min(1).max(128))
  .max(200)
  .describe("Tag keys to remove from the resource.");

/** Bounded free-form value: no unbounded recursion, arrays or strings. */
const boundedValueSchema: z.ZodTypeAny = z.lazy(() =>
  z.union([
    z.string().max(MAX_VALUE_LENGTH),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(boundedValueSchema).max(MAX_VALUE_ITEMS),
    z.record(z.string().max(256), boundedValueSchema),
  ])
);

/** Bounded string map used for attributes and query parameters. */
const attributesSchema = z
  .record(z.string().max(255), z.string().max(1024))
  .refine((value) => Object.keys(value).length <= MAX_MAP_KEYS, {
    message: "Too many attribute entries",
  })
  .describe("Attribute map for the instance, e.g. AWS_INSTANCE_IPV4 or AWS_INSTANCE_PORT.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(4096)
  .describe("Opaque pagination token returned by a previous call.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of items to return in one page.");

/** Structured object member; depth and prototype keys are checked on parse. */
const jsonObjectSchema = z
  .record(z.string().max(256), boundedValueSchema)
  .superRefine((value, ctx) => {
    const issue = inspectPayload(value);
    if (issue !== null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: issue });
    }
  })
  .describe("Structured Cloud Map object; see the AWS Cloud Map API reference.");

/** Schema of one request member, keyed by its OpenAPI name. */
function fieldSchema(key: string): z.ZodTypeAny {
  switch (key) {
    case "Id":
    case "ServiceId":
    case "InstanceId":
    case "NamespaceId":
    case "CreatorRequestId":
    case "UpdaterRequestId":
    case "OperationId":
    case "Vpc":
      return resourceIdSchema;
    case "ResourceARN":
      return arnSchema;
    case "Name":
    case "ServiceName":
    case "NamespaceName":
      return nameSchema;
    case "Description":
      return descriptionSchema;
    case "Tags":
      return tagListSchema;
    case "TagKeys":
      return tagKeysSchema;
    case "Attributes":
    case "QueryParameters":
    case "OptionalParameters":
      return attributesSchema;
    case "MaxResults":
      return maxResultsSchema;
    case "NextToken":
      return nextTokenSchema;
    case "Status":
      return z.enum(["HEALTHY", "UNHEALTHY"]).describe("New health status of the instance.");
    case "HealthStatus":
      return z.enum(["HEALTHY", "UNHEALTHY", "ALL", "HEALTHY_OR_ELSE_ALL"]);
    case "Instances":
      return z.array(resourceIdSchema).min(1).max(100);
    case "Filters":
      return z.array(jsonObjectSchema).max(10);
    default:
      return jsonObjectSchema;
  }
}

/** Required request members of each operation, straight from the OpenAPI spec. */
const REQUIRED: Record<string, readonly string[]> = {
  CreateHttpNamespace: ["Name"],
  CreatePrivateDnsNamespace: ["Name", "Vpc"],
  CreatePublicDnsNamespace: ["Name"],
  CreateService: ["Name"],
  DeleteNamespace: ["Id"],
  DeleteService: ["Id"],
  DeregisterInstance: ["ServiceId", "InstanceId"],
  DiscoverInstances: ["NamespaceName", "ServiceName"],
  GetInstance: ["ServiceId", "InstanceId"],
  GetInstancesHealthStatus: ["ServiceId"],
  GetNamespace: ["Id"],
  GetOperation: ["OperationId"],
  GetService: ["Id"],
  ListInstances: ["ServiceId"],
  ListTagsForResource: ["ResourceARN"],
  RegisterInstance: ["ServiceId", "InstanceId", "Attributes"],
  TagResource: ["ResourceARN", "Tags"],
  UntagResource: ["ResourceARN", "TagKeys"],
  UpdateHttpNamespace: ["Id", "Namespace"],
  UpdateInstanceCustomHealthStatus: ["ServiceId", "InstanceId", "Status"],
  UpdatePrivateDnsNamespace: ["Id", "Namespace"],
  UpdatePublicDnsNamespace: ["Id", "Namespace"],
  UpdateService: ["Id", "Service"],
};

/** Optional request members that are worth validating strictly. */
const OPTIONAL: Record<string, readonly string[]> = {
  CreateHttpNamespace: ["CreatorRequestId", "Description", "Tags"],
  CreatePrivateDnsNamespace: ["CreatorRequestId", "Description", "Tags", "Properties"],
  CreatePublicDnsNamespace: ["CreatorRequestId", "Description", "Tags", "Properties"],
  CreateService: [
    "NamespaceId",
    "CreatorRequestId",
    "Description",
    "DnsConfig",
    "HealthCheckConfig",
    "HealthCheckCustomConfig",
    "Tags",
    "Type",
  ],
  DiscoverInstances: ["MaxResults", "QueryParameters", "OptionalParameters", "HealthStatus"],
  GetInstancesHealthStatus: ["Instances", "MaxResults", "NextToken"],
  ListInstances: ["NextToken", "MaxResults"],
  ListNamespaces: ["NextToken", "MaxResults", "Filters"],
  ListOperations: ["NextToken", "MaxResults", "Filters"],
  ListServices: ["NextToken", "MaxResults", "Filters"],
  RegisterInstance: ["CreatorRequestId"],
  UpdateHttpNamespace: ["UpdaterRequestId"],
  UpdatePrivateDnsNamespace: ["UpdaterRequestId"],
  UpdatePublicDnsNamespace: ["UpdaterRequestId"],
};

/** Operations whose change object may be sent inline instead of nested. */
const INLINE_CHANGE: Record<string, readonly string[]> = {
  UpdateHttpNamespace: ["Description"],
  UpdatePrivateDnsNamespace: ["Description", "Properties"],
  UpdatePublicDnsNamespace: ["Description", "Properties"],
  UpdateService: ["Description", "DnsConfig", "HealthCheckConfig"],
};

/** Wraps a schema with the shared payload safety check. */
function withSafetyGuard(schema: z.ZodTypeAny): z.ZodTypeAny {
  return schema.superRefine((value, ctx) => {
    const issue = inspectPayload(value);
    if (issue !== null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: issue });
    }
  });
}

/** Builds the strict Zod object schema of one operation. */
function inputSchemaFor(operationId: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const key of REQUIRED[operationId] ?? []) {
    shape[key] = fieldSchema(key);
  }
  for (const key of OPTIONAL[operationId] ?? []) {
    shape[key] = fieldSchema(key).optional();
  }
  const nested = z.object(shape).describe(`Input of the ${operationId} Cloud Map operation.`);
  const inlineKeys = INLINE_CHANGE[operationId];
  if (inlineKeys === undefined) {
    return withSafetyGuard(nested);
  }
  const flatShape: Record<string, z.ZodTypeAny> = {};
  for (const key of inlineKeys) {
    flatShape[key] = fieldSchema(key).optional();
  }
  const flat = z
    .object(flatShape)
    .describe(`Input of the ${operationId} Cloud Map operation, with the change sent inline.`);
  return withSafetyGuard(z.union([nested, flat]));
}

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ServiceDiscoveryClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ServiceDiscoveryClient) => Promise<unknown>;
}

let sharedClient: ServiceDiscoveryClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ServiceDiscoveryClient {
  if (sharedClient === null) {
    sharedClient = new ServiceDiscoveryClient();
  }
  return sharedClient;
}

function methodName(operationId: string): string {
  return operationId.charAt(0).toLowerCase() + operationId.slice(1);
}

function defineTool(operationId: string, method: string, path: string): McpTool {
  const inputSchema = inputSchemaFor(operationId);
  return {
    name: operationId,
    description: `Runs the ${operationId} operation of AWS Cloud Map (${path}).`,
    method,
    path,
    inputSchema,
    handler: (input: unknown, client?: ServiceDiscoveryClient): Promise<unknown> => {
      const parsed = inputSchema.parse(input) as JsonObject;
      assertSafePayload(parsed);
      const active = client ?? getSharedClient();
      const table = active as unknown as Record<string, EndpointMethod>;
      const fn = table[methodName(operationId)];
      if (typeof fn !== "function") {
        throw new Error(`Unsupported Cloud Map operation: ${operationId}`);
      }
      return fn.call(active, parsed);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = ENDPOINT_ROWS.map((row) =>
  defineTool(row.operationId, row.method, row.path)
);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Tool names are short identifiers; anything else is rejected up front. */
const TOOL_NAME = /^[A-Za-z][A-Za-z0-9]{0,63}$/;

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: ServiceDiscoveryClient
): Promise<unknown> {
  if (!TOOL_NAME.test(name)) {
    throw new Error("Unknown MCP tool");
  }
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
