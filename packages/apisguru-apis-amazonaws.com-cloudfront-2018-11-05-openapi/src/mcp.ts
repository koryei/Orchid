/**
 * Semantic MCP server for the Amazon CloudFront API (2018-11-05).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * The tools are generated from the SDK endpoint table, so a new operation only
 * has to be declared once in `client.ts`.
 */
import { z } from "zod";
import {
  CloudFrontClient,
  SDK_ENDPOINTS,
  type EndpointSpec,
  type JsonObject,
  type QueryParams,
  type RequestOptions,
} from "./client";

const idSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("Resource identifier, for example E74FTE3AJFJ256A or EDFDVBD632BHDS5.");

const webAclIdSchema = z
  .string()
  .min(1)
  .max(255)
  .describe('ID of the AWS WAF web ACL, or "null" for distributions without a web ACL.');

const ifMatchSchema = z
  .string()
  .min(1)
  .max(255)
  .optional()
  .describe("ETag returned by a previous GET or PUT request, sent as the If-Match header.");

const markerSchema = z
  .string()
  .optional()
  .describe("Pagination marker: the value of NextMarker from the previous response.");

const maxItemsSchema = z
  .string()
  .optional()
  .describe("Maximum number of items to return in the response body.");

const resourceArnSchema = z
  .string()
  .regex(/^arn:aws:cloudfront::[0-9]+:.*/)
  .max(2048)
  .describe(
    "ARN of a CloudFront resource, e.g. arn:aws:cloudfront::123456789012:distribution/EDFDVBD632BHDS5."
  );

const tagsSchema = z
  .object({
    Items: z
      .array(z.object({ Key: z.string().min(1).max(128), Value: z.string().max(256) }))
      .optional()
      .describe("Tag elements to apply to the resource."),
  })
  .describe("A complex type that contains zero or more Tag elements.");

const tagKeysSchema = z
  .object({
    Items: z
      .array(z.string().min(1).max(128))
      .min(1)
      .describe("Tag keys to remove from the resource."),
  })
  .describe("A complex type that contains zero or more tag key elements.");

const xmlBodySchema = z
  .record(z.unknown())
  .describe(
    "Request document as a JSON object mirroring the CloudFront XML payload, e.g. { DistributionConfig: { ... } }."
  );

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: CloudFrontClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: CloudFrontClient) => Promise<unknown>;
}

let sharedClient: CloudFrontClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): CloudFrontClient {
  if (sharedClient === null) {
    sharedClient = new CloudFrontClient();
  }
  return sharedClient;
}

const TEMPLATE_PARAM = /\{([A-Za-z0-9_]+)\}/g;
const TAGGING_PREFIX = "/2018-11-05/tagging";

function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(TEMPLATE_PARAM)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}

function paramSchema(name: string): z.ZodTypeAny {
  return name === "WebACLId" ? webAclIdSchema : idSchema;
}

/** Builds the strict input schema of one operation from its path and method. */
function schemaFor(endpoint: EndpointSpec, tagging: boolean): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParamNames(endpoint.path)) {
    shape[name] = paramSchema(name);
  }
  if (tagging) {
    shape.Resource = resourceArnSchema;
    if (endpoint.method === "POST") {
      if (endpoint.path.includes("Operation=Tag")) {
        shape.Tags = tagsSchema;
      } else {
        shape.TagKeys = tagKeysSchema;
      }
    }
    return z.object(shape);
  }
  if (endpoint.method === "POST" || endpoint.method === "PUT") {
    shape.body = xmlBodySchema;
  }
  if (endpoint.method === "PUT" || endpoint.method === "DELETE") {
    shape["If-Match"] = ifMatchSchema;
  }
  if (endpoint.method === "GET") {
    shape.Marker = markerSchema;
    shape.MaxItems = maxItemsSchema;
  }
  return z.object(shape);
}

function str(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

/** Runs one operation through the SDK dispatcher with validated MCP input. */
function run(
  endpoint: EndpointSpec,
  input: Record<string, unknown>,
  client: CloudFrontClient
): Promise<string> {
  const pathParams: Record<string, string> = {};
  for (const name of pathParamNames(endpoint.path)) {
    pathParams[name] = str(input[name]) ?? "";
  }
  const tagging = endpoint.path.startsWith(TAGGING_PREFIX);
  let query: QueryParams = {};
  let body: JsonObject | undefined;
  let options: RequestOptions | undefined;
  const ifMatch = str(input["If-Match"]);
  if (ifMatch !== undefined) {
    options = { headers: { "If-Match": ifMatch } };
  }

  if (tagging) {
    query.Resource = str(input.Resource);
    if (endpoint.method === "POST") {
      if (endpoint.path.includes("Operation=Tag")) {
        query.Operation = "Tag";
        body = { Tags: input.Tags };
      } else {
        query.Operation = "Untag";
        body = { TagKeys: input.TagKeys };
      }
    }
  } else {
    query = { Marker: str(input.Marker), MaxItems: str(input.MaxItems) };
    const payload = input.body;
    if (payload !== undefined && payload !== null && typeof payload === "object") {
      body = payload as JsonObject;
    }
  }

  return client.dispatch(endpoint.method, endpoint.path, pathParams, query, body, options);
}

function describeEndpoint(endpoint: EndpointSpec): string {
  return `CloudFront ${endpoint.operationId}: ${endpoint.method} ${endpoint.path}.`;
}

function buildTool(endpoint: EndpointSpec): McpTool {
  const tagging = endpoint.path.startsWith(TAGGING_PREFIX);
  const inputSchema = schemaFor(endpoint, tagging);
  return {
    name: endpoint.operationId,
    description: describeEndpoint(endpoint),
    method: endpoint.method,
    path: endpoint.path,
    inputSchema,
    handler: (input: unknown, client?: CloudFrontClient): Promise<unknown> => {
      const parsed = inputSchema.parse(input) as Record<string, unknown>;
      return run(endpoint, parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = SDK_ENDPOINTS.map(buildTool);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: CloudFrontClient
): Promise<unknown> {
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
