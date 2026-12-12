/**
 * Semantic MCP server for the Amazon CloudFront API (2018-06-18).
 *
 * Every OpenAPI operation becomes one MCP tool. The tool list is derived from
 * `SDK_ENDPOINTS`, each tool's Zod schema is generated from the path template
 * of its operation, and every handler dispatches through the SDK client, so
 * the server can never drift from the SDK or the OpenAPI document.
 */
import { z } from "zod";
import {
  CloudFrontClient,
  SDK_ENDPOINTS,
  type JsonObject,
  type QueryParams,
  type RequestBody,
  type RequestOptions,
} from "./client";
import { CLOUDFRONT_ARN, assertSafeJson, redactSecrets } from "./guards";

const CONTROL_OR_BACKSLASH = /[\u0000-\u001F\u007F\\]/;
const CONTROL_ONLY = /[\u0000-\u001F\u007F]/;

const idSchema = z
  .string()
  .min(1)
  .max(255)
  .refine((value) => !CONTROL_OR_BACKSLASH.test(value), "control characters are not allowed")
  .describe("Resource identifier, for example a distribution ID like EDFDVBD632BHDS5.");

const distributionIdSchema = z
  .string()
  .min(1)
  .max(255)
  .refine((value) => !CONTROL_OR_BACKSLASH.test(value), "control characters are not allowed")
  .describe("The distribution's ID, for example EDFDVBD632BHDS5.");

const webACLIdSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("ID of the AWS WAF web ACL, or the literal string null for unassociated distributions.");

const resourceArnSchema = z
  .string()
  .min(1)
  .max(1100)
  .regex(CLOUDFRONT_ARN)
  .describe(
    "ARN of a CloudFront resource, for example arn:aws:cloudfront::123456789012:distribution/EDFDVBD632BHDS5."
  );

const ifMatchSchema = z
  .string()
  .min(1)
  .max(255)
  .refine((value) => !CONTROL_ONLY.test(value), "header injection is not allowed")
  .optional()
  .describe("Value of the ETag header returned by a previous GET or PUT request.");

const markerSchema = z
  .string()
  .max(1024)
  .optional()
  .describe("Pagination cursor: return items that occur after this marker.");

const maxItemsSchema = z
  .string()
  .max(16)
  .optional()
  .describe("Maximum number of items to return in the response body.");

/**
 * Validates the raw (pre-parse) body so `__proto__` keys are seen before Zod
 * copies them onto a fresh object, and so depth/size limits apply to input.
 */
const jsonBodySchema = z.unknown().transform((raw, ctx): Record<string, unknown> => {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "body must be a JSON object" });
    return z.NEVER;
  }
  try {
    assertSafeJson(raw);
  } catch (error) {
    const message = error instanceof Error ? error.message : "unsafe payload";
    ctx.addIssue({ code: z.ZodIssueCode.custom, message });
    return z.NEVER;
  }
  return raw as Record<string, unknown>;
});

const bodySchema = z
  .union([z.string().min(1).max(1_000_000), jsonBodySchema])
  .describe("Request document: an XML string or a JSON object serialized as the request body.");

const PATH_SCHEMAS: Record<string, z.ZodTypeAny> = {
  Id: idSchema,
  DistributionId: distributionIdSchema,
  WebACLId: webACLIdSchema,
};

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

/** Zod issues rendered without echoing the offending input (which may be a secret). */
function validationMessage(error: z.ZodError): string {
  const details = error.issues
    .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
    .join("; ");
  return redactSecrets(`Invalid MCP tool input: ${details}`, []);
}

const TEMPLATE_PARAM = /\{([A-Za-z0-9_]+)\}/g;

function pathParamNames(path: string): string[] {
  return [...path.matchAll(TEMPLATE_PARAM)].map((match) => match[1]!);
}

function isTagging(path: string): boolean {
  return path.includes("tagging");
}

function hasBody(method: string): boolean {
  return method === "POST" || method === "PUT";
}

/** GET operations that list a collection accept the Marker/MaxItems paging pair. */
function hasPaging(method: string, path: string): boolean {
  return method === "GET" && !path.includes("}/{") && !path.endsWith("}");
}

function buildShape(method: string, path: string): Record<string, z.ZodTypeAny> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(path)) {
    shape[name] = PATH_SCHEMAS[name] ?? idSchema;
  }
  if (isTagging(path)) {
    shape.Resource = resourceArnSchema;
    if (method === "POST") {
      shape.Operation = z
        .literal(path.includes("Untag") ? "Untag" : "Tag")
        .describe("Required by the API; always sent as the operation in the path.");
      shape.body = bodySchema;
    }
  } else if (hasPaging(method, path)) {
    shape.Marker = markerSchema;
    shape.MaxItems = maxItemsSchema;
  }
  if (hasBody(method)) {
    shape.body = bodySchema;
  }
  if (path.endsWith("#WithTags")) {
    shape.WithTags = z
      .literal(true)
      .optional()
      .describe("Required by the API; always sent as true when omitted.");
  }
  if (method === "DELETE" || method === "PUT") {
    shape["If-Match"] = ifMatchSchema;
  }
  return shape;
}

function defineTool(index: number): McpTool {
  const endpoint = SDK_ENDPOINTS[index]!;
  const method = endpoint.method;
  const path = endpoint.path;
  const inputSchema = z.object(buildShape(method, path));
  return {
    name: endpoint.operationId,
    description: `${method} ${path} on the Amazon CloudFront API (2018-06-18).`,
    method,
    path,
    inputSchema,
    handler: async (input: unknown, client?: CloudFrontClient): Promise<unknown> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        throw new Error(validationMessage(parsed.error));
      }
      const data = parsed.data as Record<string, unknown>;
      const active = client ?? getSharedClient();
      const params: Record<string, string> = {};
      const query: QueryParams = {};
      let body: RequestBody | undefined;
      let options: RequestOptions | undefined;
      for (const name of pathParamNames(path)) {
        params[name] = String(data[name]);
      }
      if (isTagging(path)) {
        query.Resource = String(data.Resource);
        if (method === "POST") {
          query.Operation = String(data.Operation);
          body = data.body as RequestBody;
        }
      }
      if (data.Marker !== undefined) {
        query.Marker = String(data.Marker);
      }
      if (data.MaxItems !== undefined) {
        query.MaxItems = String(data.MaxItems);
      }
      if (hasBody(method)) {
        body = data.body as RequestBody;
      }
      if (path.endsWith("#WithTags")) {
        query.WithTags = true;
      }
      const ifMatch = data["If-Match"];
      if (typeof ifMatch === "string") {
        options = { headers: { "If-Match": ifMatch } };
      }
      try {
        return await active.send(index, params, body, query, options);
      } catch (error) {
        const message = error instanceof Error ? error.message : "tool execution failed";
        throw new Error(redactSecrets(message, []));
      }
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = SDK_ENDPOINTS.map((_endpoint, index) => defineTool(index));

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
    throw new Error("Unknown MCP tool");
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
