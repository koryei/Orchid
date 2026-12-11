import { z } from "zod";
import {
  API_OPS,
  ApiError,
  CdnClient,
  type CallOptions,
  type JsonObject,
  type OpDef,
  type QueryValue,
} from "./client";
import { MAX_PATH_PARAM_LENGTH, encodePathParam, isBoundedJson, isForbiddenKey } from "./security";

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

/** Semantic MCP server exposing every operation of the Azure CDN Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Flat map of extra query-string parameters. */
export type McpQueryParams = Record<string, string | number | boolean>;

const SERVER_NAME = "apisguru-apis-azure.com-cdn-2019-06-15-preview-swagger";
const SERVER_VERSION = "2019-06-15-preview";
const MAX_ERROR_TEXT = 500;
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;

const SAFE_PATH_PARAM = z
  .string()
  .min(1)
  .max(MAX_PATH_PARAM_LENGTH)
  .refine(
    (value) => {
      try {
        encodePathParam("value", value);
        return true;
      } catch {
        return false;
      }
    },
    { message: "path parameter must not contain control characters, path separators or dot segments" }
  );

const pathParamsSchema = z
  .object({
    subscriptionId: SAFE_PATH_PARAM.optional().describe("Azure subscription ID"),
    resourceGroupName: SAFE_PATH_PARAM.optional().describe("Azure resource group name"),
    profileName: SAFE_PATH_PARAM.optional().describe("CDN profile name"),
    endpointName: SAFE_PATH_PARAM.optional().describe("CDN endpoint name"),
    customDomainName: SAFE_PATH_PARAM.optional().describe("Custom domain name within the endpoint"),
    originName: SAFE_PATH_PARAM.optional().describe("Origin name within the endpoint"),
  })
  .strict()
  .describe("Path parameters required by the operation's URL template");

/**
 * Validate the raw query bag. Inspecting the raw object keeps
 * prototype-polluting own keys (`__proto__`, `constructor`, `prototype`)
 * observable: `z.record` would silently drop them by assignment.
 */
function isSafeQueryBag(value: unknown): boolean {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  for (const key of Object.getOwnPropertyNames(value)) {
    if (isForbiddenKey(key) || key.length === 0) {
      return false;
    }
    const entry = (value as Record<string, unknown>)[key];
    if (typeof entry === "string") {
      if (CONTROL_CHARACTERS.test(entry)) {
        return false;
      }
    } else if (typeof entry === "number") {
      if (!Number.isFinite(entry)) {
        return false;
      }
    } else if (typeof entry !== "boolean") {
      return false;
    }
  }
  return true;
}

const querySchema = z
  .custom<McpQueryParams>(isSafeQueryBag, {
    message:
      "query must be a flat map of string/number/boolean values without control characters or forbidden keys",
  })
  .optional()
  .describe("Extra query-string parameters merged over the default api-version");

const inputSchema = z
  .object({
    pathParams: pathParamsSchema.optional(),
    query: querySchema,
    body: z
      .unknown()
      .optional()
      .refine(isBoundedJson, { message: "body must be bounded JSON (depth, size and entry limits)" })
      .describe("JSON request body for operations that accept one"),
  })
  .strict();

/** Inferred MCP tool input. */
export type McpToolInput = z.infer<typeof inputSchema>;

/** Human-readable summary of what one operation does. */
export interface OperationMeta {
  readonly summary: string;
}

const OPERATION_META: Record<string, OperationMeta> = {
  CheckNameAvailability: {
    summary:
      "Check the availability of a resource name (globally unique names such as a CDN endpoint).",
  },
  EdgeNodes_List: {
    summary: "List the global Points of Presence (edge nodes) used to deliver CDN content.",
  },
  Operations_List: { summary: "List all available CDN REST API operations." },
  CheckNameAvailabilityWithSubscription: {
    summary: "Check the availability of a resource name within a subscription.",
  },
  ResourceUsage_List: { summary: "Check the quota and actual usage of CDN profiles in a subscription." },
  Profiles_List: { summary: "List every CDN profile in a subscription." },
  ValidateProbe: {
    summary: "Validate that a probe path is a valid, reachable file on the origin server.",
  },
  Profiles_ListByResourceGroup: { summary: "List every CDN profile inside a resource group." },
  Profiles_Delete: { summary: "Delete a CDN profile together with all of its endpoints and origins." },
  Profiles_Get: { summary: "Get a CDN profile by name." },
  Profiles_Update: { summary: "Update the tags of an existing CDN profile." },
  Profiles_Create: { summary: "Create a new CDN profile in a resource group." },
  Profiles_ListResourceUsage: { summary: "Check the quota and usage of endpoints under a CDN profile." },
  Endpoints_ListByProfile: { summary: "List the endpoints of a CDN profile." },
  Endpoints_Delete: { summary: "Delete a CDN endpoint." },
  Endpoints_Get: { summary: "Get a CDN endpoint by name." },
  Endpoints_Update: { summary: "Update tags and origin host header of a CDN endpoint." },
  Endpoints_Create: { summary: "Create a new CDN endpoint inside a profile." },
  Endpoints_ListResourceUsage: {
    summary: "Check the quota and usage of geo filters and custom domains of an endpoint.",
  },
  CustomDomains_ListByEndpoint: { summary: "List the custom domains of an endpoint." },
  CustomDomains_Delete: { summary: "Delete a custom domain from an endpoint." },
  CustomDomains_Get: { summary: "Get a custom domain of an endpoint." },
  CustomDomains_Create: { summary: "Create a custom domain within an endpoint." },
  CustomDomains_DisableCustomHttps: { summary: "Disable HTTPS delivery of a custom domain." },
  CustomDomains_EnableCustomHttps: {
    summary: "Enable HTTPS delivery of a custom domain using a CDN-managed or user certificate.",
  },
  Endpoints_LoadContent: { summary: "Pre-load content into the CDN (Verizon profiles)." },
  Origins_ListByEndpoint: { summary: "List the origins of an endpoint." },
  Origins_Get: { summary: "Get an origin of an endpoint." },
  Origins_Update: { summary: "Update an origin of an endpoint." },
  Endpoints_PurgeContent: { summary: "Purge cached content from the CDN." },
  Endpoints_Start: { summary: "Start a stopped CDN endpoint." },
  Endpoints_Stop: { summary: "Stop a running CDN endpoint." },
  Endpoints_ValidateCustomDomain: {
    summary: "Validate that a custom domain maps to the correct CDN endpoint in DNS.",
  },
  Profiles_GenerateSsoUri: { summary: "Generate a dynamic SSO URI for the CDN supplemental portal." },
  Profiles_ListSupportedOptimizationTypes: {
    summary: "List the optimization types supported by the current profile.",
  },
};

function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "");
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function safeErrorText(message: string): string {
  const stripped = message.replace(CONTROL_CHARACTERS, " ");
  return stripped.length > MAX_ERROR_TEXT ? `${stripped.slice(0, MAX_ERROR_TEXT)}...` : stripped;
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const text = safeErrorText(status > 0 ? `${status}: ${message}` : message);
  return {
    content: [{ type: "text", text }],
    isError: true,
  };
}

function templateParams(template: string): readonly string[] {
  return [...template.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? "").filter(Boolean);
}

function buildTool(client: CdnClient, key: keyof typeof API_OPS): McpTool {
  const op: OpDef = API_OPS[key];
  const [method, path, operationId] = op;
  const required = templateParams(path);
  const meta = OPERATION_META[operationId];

  return {
    name: toolName(operationId),
    description: `${meta?.summary ?? operationId} (${method} ${path}).`,
    method,
    path,
    operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input ?? {});
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      const rawPath = parsed.data.pathParams ?? {};
      const pathParams: Record<string, string> = {};
      for (const param of required) {
        const value = rawPath[param as keyof typeof rawPath];
        if (value === undefined) {
          return errorResult(new Error(`Missing required path parameter: ${param}`));
        }
        pathParams[param] = value;
      }
      const options: CallOptions = { query: parsed.data.query as Record<string, QueryValue> | undefined };
      if (parsed.data.body !== undefined) {
        options.body = parsed.data.body;
      }
      try {
        const result: JsonObject | void = await client.request(op, pathParams, options);
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: CdnClient): readonly McpTool[] {
  const keys = Object.keys(API_OPS) as (keyof typeof API_OPS)[];
  return keys.map((key) => buildTool(client, key));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CdnClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CdnClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CdnClient());

export { inputSchema as MCP_INPUT_SCHEMA };
export type { CallOptions };
