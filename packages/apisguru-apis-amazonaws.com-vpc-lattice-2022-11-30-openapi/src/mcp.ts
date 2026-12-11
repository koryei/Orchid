/**
 * Semantic MCP server for Amazon VPC Lattice (2022-11-30).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool. Tools are built
 * from the {@link SDK_ENDPOINTS} table: each tool's Zod input schema is derived
 * from the path parameters of its row plus a compact body-field table, and its
 * handler is wired to the zero-dependency SDK client.
 *
 * Handlers harden untrusted input before validation: prototype-polluting keys,
 * control characters, oversized payloads and deeply nested JSON are rejected
 * up front, and errors are redacted so credentials never leak to the caller.
 */
import { z } from "zod";
import {
  SDK_ENDPOINTS,
  VpcLatticeClient,
  type EndpointSpec,
  type JsonObject,
} from "./client";
import { assertSafeJsonInput, safeCopy, toSafeError } from "./security";

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: VpcLatticeClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: VpcLatticeClient) => Promise<unknown>;
}

let sharedClient: VpcLatticeClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): VpcLatticeClient {
  if (sharedClient === null) {
    sharedClient = new VpcLatticeClient();
  }
  return sharedClient;
}

/**
 * Body fields per operation, `?` prefixed when optional. Everything else in an
 * operation's input is a path or query parameter.
 */
const BODY_FIELDS: Record<string, string> = {
  BatchUpdateRule: "rules",
  CreateRule: "name priority action match ?clientToken ?tags",
  CreateAccessLogSubscription: "destinationArn resourceIdentifier ?clientToken ?tags",
  CreateListener: "name protocol defaultAction ?clientToken ?port ?tags",
  CreateService: "name ?authType ?certificateArn ?clientToken ?customDomainName ?tags",
  CreateServiceNetwork: "name ?authType ?clientToken ?tags",
  CreateServiceNetworkServiceAssociation:
    "serviceIdentifier serviceNetworkIdentifier ?clientToken ?tags",
  CreateServiceNetworkVpcAssociation:
    "serviceNetworkIdentifier vpcIdentifier ?clientToken ?securityGroupIds ?tags",
  CreateTargetGroup: "name type ?clientToken ?config ?tags",
  UpdateAccessLogSubscription: "destinationArn",
  PutAuthPolicy: "policy",
  PutResourcePolicy: "policy",
  UpdateListener: "defaultAction",
  UpdateRule: "?action ?match ?priority",
  UpdateService: "?authType ?certificateArn",
  UpdateServiceNetwork: "authType",
  UpdateServiceNetworkVpcAssociation: "securityGroupIds",
  UpdateTargetGroup: "healthCheck",
  DeregisterTargets: "targets",
  TagResource: "tags",
  ListTargets: "?targets",
  RegisterTargets: "targets",
};

/** Query parameters accepted by the paginated operations. */
const PAGED = new Set([
  "ListRules",
  "ListListeners",
  "ListServices",
  "ListServiceNetworks",
  "ListServiceNetworkServiceAssociations",
  "ListServiceNetworkVpcAssociations",
  "ListTargetGroups",
  "ListAccessLogSubscriptions",
  "ListTargets",
]);

/** Zod schema for one field name shared by the tool schemas. */
function fieldSchema(name: string): z.ZodTypeAny {
  switch (name) {
    case "name":
      return z.string().min(3).max(128);
    case "authType":
      return z.enum(["NONE", "AWS_IAM"]);
    case "protocol":
      return z.enum(["HTTP", "HTTPS"]);
    case "type":
      return z.enum(["IP", "LAMBDA", "INSTANCE", "ALB"]);
    case "certificateArn":
    case "destinationArn":
    case "policy":
      return z.string().min(1).max(10000);
    case "clientToken":
      return z.string().min(1).max(64);
    case "customDomainName":
      return z.string().min(3).max(255);
    case "tags":
      return z.record(z.string());
    case "maxResults":
      return z.number().int().min(1).max(100);
    case "nextToken":
      return z.string().min(1).max(2048);
    case "port":
      return z.number().int().min(1).max(65535);
    case "priority":
      return z.number().int().min(1).max(100);
    case "tagKeys":
      return z.array(z.string().min(1).max(128));
    case "securityGroupIds":
      return z.array(z.string().min(5).max(200));
    case "action":
    case "match":
    case "defaultAction":
    case "healthCheck":
    case "config":
      return z.record(z.unknown());
    case "rules":
    case "targets":
      return z.array(z.record(z.unknown()));
    default:
      return z.string().min(1).max(2048);
  }
}

function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([A-Za-z0-9_]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}

function bodyKeysOf(operationId: string): string[] {
  const spec = BODY_FIELDS[operationId];
  if (spec === undefined) {
    return [];
  }
  return spec
    .split(" ")
    .filter((field) => field.length > 0)
    .map((field) => (field.startsWith("?") ? field.slice(1) : field));
}

function schemaFor(endpoint: EndpointSpec): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(endpoint.path)) {
    shape[name] = fieldSchema(name);
  }
  if (PAGED.has(endpoint.operationId)) {
    shape.maxResults = fieldSchema("maxResults").optional();
    shape.nextToken = fieldSchema("nextToken").optional();
  }
  const spec = BODY_FIELDS[endpoint.operationId];
  for (const field of (spec ?? "").split(" ").filter((entry) => entry.length > 0)) {
    const optional = field.startsWith("?");
    const name = optional ? field.slice(1) : field;
    const schema = fieldSchema(name);
    shape[name] = optional ? schema.optional() : schema;
  }
  return z.object(shape);
}

/** Narrows an unknown value to a plain JSON object, dropping unsafe keys. */
function toJsonObject(value: unknown): JsonObject {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error("MCP tool input must be a JSON object");
  }
  return safeCopy(value as Record<string, unknown>) as JsonObject;
}

/**
 * Splits validated input into path/query parameters and the request body:
 * keys listed in `bodyKeys` are grouped under `body`, everything else stays
 * top-level where the SDK routes it to a path placeholder or the query string.
 */
function callInput(input: JsonObject, bodyKeys: readonly string[]): JsonObject {
  const out: JsonObject = {};
  const body: JsonObject = {};
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined) {
      continue;
    }
    if (bodyKeys.includes(key)) {
      body[key] = value;
    } else {
      out[key] = value;
    }
  }
  if (Object.keys(body).length > 0) {
    out.body = body;
  }
  return out;
}

function defineTool(endpoint: EndpointSpec): McpTool {
  const schema = schemaFor(endpoint);
  const bodyKeys = bodyKeysOf(endpoint.operationId);
  const operationId = endpoint.operationId;
  return {
    name: operationId,
    description: `Amazon VPC Lattice ${operationId}: ${endpoint.method} ${endpoint.path.split("#")[0] ?? endpoint.path}`,
    method: endpoint.method,
    path: endpoint.path,
    inputSchema: schema,
    handler: async (input: unknown, client?: VpcLatticeClient): Promise<unknown> => {
      try {
        assertSafeJsonInput(input);
        const parsed = schema.parse(input);
        const active = client ?? getSharedClient();
        return await active.call(operationId, callInput(toJsonObject(parsed), bodyKeys));
      } catch (error) {
        throw toSafeError(error);
      }
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = SDK_ENDPOINTS.map(defineTool);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: VpcLatticeClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{
  name: string;
  description: string;
  inputSchema: z.ZodTypeAny;
}> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
