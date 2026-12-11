/**
 * Semantic MCP server for the AWS App Mesh API (2019-01-25).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * Schemas are generated from the endpoint table so no operation is hand-typed,
 * and every pattern is bounded so hostile input cannot trigger ReDoS.
 */
import { z } from "zod";
import {
  AppMeshClient,
  SDK_ENDPOINTS,
  type JsonObject,
  type PathParams,
  type QueryValue,
  type RequestOptions,
} from "./client";
import { jsonObjectSchema, payloadProblem } from "./payload";
import { boundedNamePattern, SecurityError } from "./security";

const nameMessage = "Must be 1-255 characters without control characters or path separators.";

const resourceNameSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(boundedNamePattern(""), { message: nameMessage })
  .describe("Name of the App Mesh resource (1-255 characters).");

const virtualServiceNameSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(boundedNamePattern(""), { message: nameMessage })
  .describe("Name of the virtual service.");

const accountIdSchema = z
  .string()
  .regex(/^[0-9]{12}$/)
  .describe("12-digit Amazon Web Services IAM account ID of the service mesh owner.");

const resourceArnSchema = z
  .string()
  .min(1)
  .max(2048)
  .regex(/^arn:[a-z-]{1,20}:[a-z0-9-]{1,20}:[a-z0-9-]{0,20}:[0-9]{0,12}:[^\s]{1,1024}$/, {
    message: "Must be an Amazon Resource Name without whitespace.",
  })
  .describe("Amazon Resource Name (ARN) that identifies the App Mesh resource.");

const limitSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of results returned in a single page (1-100).");

const nextTokenSchema = z
  .string()
  .max(4096)
  .describe("Opaque pagination token returned by a previous list call.");

const tagRefSchema = z.object({
  key: z.string().min(1).max(128).describe("Tag key, up to 128 characters."),
  value: z.string().max(256).describe("Tag value, up to 256 characters."),
});

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: AppMeshClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: AppMeshClient) => Promise<unknown>;
}

/**
 * Structural view of the client's shared request pipeline: the MCP server
 * dispatches through exactly the same origin pinning, header validation and
 * payload sanitising as the typed SDK methods.
 */
interface EndpointDispatcher {
  send<T>(
    method: string,
    template: string,
    params: PathParams,
    body: JsonObject | undefined,
    query?: object,
    options?: RequestOptions
  ): Promise<T>;
}

function dispatcher(client: AppMeshClient): EndpointDispatcher {
  return client as unknown as EndpointDispatcher;
}

/** Short semantic summary for every operation, keyed by operationId. */
const DESCRIPTIONS: Record<string, string> = {
  CreateGatewayRoute: "Creates a gateway route attached to a virtual gateway in a service mesh.",
  ListGatewayRoutes: "Lists the gateway routes associated to a virtual gateway.",
  CreateMesh: "Creates a service mesh, the logical boundary for traffic between services.",
  ListMeshes: "Returns a list of existing service meshes.",
  CreateRoute: "Creates a route that is associated with a virtual router.",
  ListRoutes: "Returns a list of existing routes in a service mesh.",
  CreateVirtualGateway: "Creates a virtual gateway that lets outside resources reach a mesh.",
  ListVirtualGateways: "Returns a list of existing virtual gateways in a service mesh.",
  CreateVirtualNode: "Creates a virtual node, a logical pointer to a task group.",
  ListVirtualNodes: "Returns a list of existing virtual nodes.",
  CreateVirtualRouter: "Creates a virtual router within a service mesh.",
  ListVirtualRouters: "Returns a list of existing virtual routers in a service mesh.",
  CreateVirtualService: "Creates a virtual service abstraction within a service mesh.",
  ListVirtualServices: "Returns a list of existing virtual services in a service mesh.",
  DeleteGatewayRoute: "Deletes an existing gateway route.",
  DescribeGatewayRoute: "Describes an existing gateway route.",
  UpdateGatewayRoute: "Updates an existing gateway route for a virtual gateway.",
  DeleteMesh: "Deletes an existing service mesh that has no remaining resources.",
  DescribeMesh: "Describes an existing service mesh.",
  UpdateMesh: "Updates an existing service mesh.",
  DeleteRoute: "Deletes an existing route from a virtual router.",
  DescribeRoute: "Describes an existing route.",
  UpdateRoute: "Updates an existing route for a service mesh and virtual router.",
  DeleteVirtualGateway: "Deletes an existing virtual gateway that has no gateway routes.",
  DescribeVirtualGateway: "Describes an existing virtual gateway.",
  UpdateVirtualGateway: "Updates an existing virtual gateway in a specified service mesh.",
  DeleteVirtualNode: "Deletes an existing virtual node.",
  DescribeVirtualNode: "Describes an existing virtual node.",
  UpdateVirtualNode: "Updates an existing virtual node in a specified service mesh.",
  DeleteVirtualRouter: "Deletes an existing virtual router that has no routes.",
  DescribeVirtualRouter: "Describes an existing virtual router.",
  UpdateVirtualRouter: "Updates an existing virtual router in a specified service mesh.",
  DeleteVirtualService: "Deletes an existing virtual service.",
  DescribeVirtualService: "Describes an existing virtual service.",
  UpdateVirtualService: "Updates an existing virtual service in a specified service mesh.",
  ListTagsForResource: "Lists the tags for an App Mesh resource.",
  TagResource: "Associates the specified tags to a resource with the specified ARN.",
  UntagResource: "Deletes specified tags from a resource.",
};

const PLACEHOLDER = /\{([A-Za-z0-9_]+)\}/g;

/** Names of the path placeholders used by a template. */
function pathParamNames(path: string): string[] {
  return [...path.matchAll(PLACEHOLDER)].map((match) => match[1] ?? "");
}

function paramSchema(name: string): z.ZodTypeAny {
  return name === "virtualServiceName" ? virtualServiceNameSchema : resourceNameSchema;
}

/** Builds the strict input schema for one endpoint row. */
function buildSchema(path: string, method: string, isList: boolean): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(path)) {
    shape[name] = paramSchema(name);
  }
  if (path.includes("{meshName}")) {
    shape.meshOwner = accountIdSchema.optional();
  }
  if (path.includes("#resourceArn")) {
    shape.resourceArn = resourceArnSchema;
  }
  if (isList) {
    shape.limit = limitSchema.optional();
    shape.nextToken = nextTokenSchema.optional();
  }
  if (method === "PUT") {
    shape.body = jsonObjectSchema;
  }
  return z.object(shape);
}

/** Builds the handler for one endpoint row from its path and method. */
function buildHandler(
  path: string,
  method: string,
  isList: boolean
): (input: Record<string, unknown>, client: AppMeshClient) => Promise<unknown> {
  return (input, client) => {
    const params: PathParams = {};
    for (const name of pathParamNames(path)) {
      params[name] = String(input[name]);
    }
    const query: Record<string, QueryValue> = {};
    if (typeof input.meshOwner === "string") {
      query.meshOwner = input.meshOwner;
    }
    if (typeof input.resourceArn === "string") {
      query.resourceArn = input.resourceArn;
    }
    if (isList) {
      if (typeof input.limit === "number") {
        query.limit = input.limit;
      }
      if (typeof input.nextToken === "string") {
        query.nextToken = input.nextToken;
      }
    }
    const body = method === "PUT" ? (input.body as JsonObject) : undefined;
    return dispatcher(client).send(method, path, params, body, query);
  };
}

let sharedClient: AppMeshClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): AppMeshClient {
  if (sharedClient === null) {
    sharedClient = new AppMeshClient();
  }
  return sharedClient;
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = SDK_ENDPOINTS.map((endpoint) => {
  const isList = endpoint.operationId.startsWith("List");
  const inputSchema = buildSchema(endpoint.path, endpoint.method, isList);
  const run = buildHandler(endpoint.path, endpoint.method, isList);
  return {
    name: endpoint.operationId,
    description: DESCRIPTIONS[endpoint.operationId] ?? `Calls ${endpoint.operationId}.`,
    method: endpoint.method,
    path: endpoint.path,
    inputSchema,
    handler: (input: unknown, client?: AppMeshClient): Promise<unknown> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        throw new SecurityError("mcp-input", `Invalid input for MCP tool ${endpoint.operationId}`);
      }
      return run(parsed.data as Record<string, unknown>, client ?? getSharedClient());
    },
  };
});

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: AppMeshClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new SecurityError("mcp-tool", "Unknown MCP tool");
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

export { payloadProblem };

/** Tag payload schema re-exported for hosts that validate tags themselves. */
export const TAG_REF_SCHEMA = tagRefSchema;
