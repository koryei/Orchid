/**
 * Semantic MCP server for the Azure Batch Management API: one strict
 * Zod-validated tool per OpenAPI operation, generated from the endpoint table.
 */
import { z } from "zod";
import { ApiError, OrchidClient } from "./client-impl";
import { SDK_ENDPOINTS } from "./endpoints";
import { assertSafeJsonValue, redactSecrets } from "./guards";
import type { McpServer, McpTool, McpToolResult } from "./mcp-types";
import type { EndpointSpec } from "./models";

const SERVER_NAME = "apisguru-apis-azure.com-batch-batchmanagement-2019-08-01-swagger";
const SERVER_VERSION = "0.0.1";

/** Any C0/C1 control character, including CR, LF and NUL. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
/** Traversal primitives, raw or percent-encoded. */
const TRAVERSAL = /(?:^|[\\/])\.{1,2}(?:[\\/]|$)|%2e|%2f|%5c|%00/i;
/** A URI scheme followed by `:`, which the URL parser would treat as absolute. */
const URI_SCHEME = /^[a-z][a-z0-9+.-]*:/i;

/**
 * Validate the raw value before any Zod parsing.
 *
 * Zod rebuilds objects while parsing, which silently drops a `__proto__` own
 * key, so pollution has to be caught on the untouched input.
 */
function guardJson(value: unknown): unknown {
  assertSafeJsonValue(value, "mcp input");
  return value;
}

/** A JSON object bounded in depth, size, and key names. */
const jsonObjectSchema = z.preprocess(guardJson, z.record(z.string(), z.unknown()));

/** A path-parameter string: bounded, no control characters, no traversal. */
function segmentString(min: number, max: number, description: string): z.ZodType<string> {
  return z
    .string()
    .min(min)
    .max(max)
    .refine((value) => !CONTROL_CHARS.test(value), {
      message: "must not contain control characters",
    })
    .refine((value) => !TRAVERSAL.test(value) && !value.includes("\\") && !URI_SCHEME.test(value), {
      message: "must not contain path traversal sequences",
    })
    .describe(description);
}

/** A free-text query string: bounded and free of control characters. */
function textString(max: number, description: string): z.ZodType<string> {
  return z
    .string()
    .max(max)
    .refine((value) => !CONTROL_CHARS.test(value), {
      message: "must not contain control characters",
    })
    .describe(description);
}

const apiVersionSchema = z
  .string()
  .min(1)
  .max(64)
  .refine((value) => !CONTROL_CHARS.test(value), { message: "must not contain control characters" })
  .optional()
  .describe("Client API version query parameter, e.g. 2019-08-01");

/** Bounded path-parameter schema of each ARM scope segment. */
const PATH_PARAMS: Readonly<Record<string, z.ZodTypeAny>> = {
  subscriptionId: segmentString(1, 256, "The Azure subscription ID, a GUID-formatted string"),
  resourceGroupName: segmentString(1, 256, "The name of the resource group that contains the Batch account"),
  accountName: segmentString(3, 24, "The name of the Batch account, unique within its region"),
  applicationName: segmentString(1, 64, "The name of the application, unique within the account"),
  versionName: segmentString(1, 64, "The version of the application"),
  certificateName: segmentString(
    5,
    45,
    "The certificate identifier: algorithm and thumbprint separated by a dash, e.g. sha1-a3d1c5"
  ),
  poolName: segmentString(1, 64, "The pool name, unique within the account"),
  locationName: segmentString(1, 128, "The Azure region, e.g. japaneast"),
};

const maxResultsSchema = z
  .number()
  .int()
  .min(0)
  .max(1_000)
  .optional()
  .describe("The maximum number of items to return in the response");

const ifMatchSchema = z
  .string()
  .max(256)
  .refine((value) => !CONTROL_CHARS.test(value), { message: "must not contain control characters" })
  .optional()
  .describe('The entity state (ETag) version. "*" applies the operation unconditionally');

const ifNoneMatchSchema = z
  .string()
  .max(256)
  .refine((value) => !CONTROL_CHARS.test(value), { message: "must not contain control characters" })
  .optional()
  .describe("Set to '*' to allow creation but prevent updating an existing resource");

/** Placeholder names of a path template, in declaration order. */
function pathParamNames(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** True for the certificate and pool entity endpoints that take ETag headers. */
function takesEntityHeaders(endpoint: EndpointSpec): boolean {
  if (endpoint.method !== "PATCH" && endpoint.method !== "PUT") {
    return false;
  }
  return endpoint.path.includes("/certificates/") || endpoint.path.includes("/pools/");
}

/**
 * Strict Zod schema for one endpoint: required path parameters, the optional
 * query parameters the template allows, the ETag headers of entity endpoints,
 * and the JSON request body.
 */
function buildInputSchema(endpoint: EndpointSpec): z.ZodObject<z.ZodRawShape> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(endpoint.path)) {
    shape[name] = PATH_PARAMS[name] ?? segmentString(1, 256, `Path parameter {${name}}`);
  }
  shape["apiVersion"] = apiVersionSchema;
  if (endpoint.path.includes("/applications") || endpoint.path.includes("/pools") ||
      endpoint.path.includes("/certificates")) {
    shape["maxresults"] = maxResultsSchema;
  }
  if (endpoint.path.includes("/pools") || endpoint.path.includes("/certificates")) {
    shape["select"] = textString(2_048, "Comma separated list of top-level properties under properties/").optional();
    shape["filter"] = textString(2_048, "OData filter expression").optional();
  }
  if (takesEntityHeaders(endpoint)) {
    shape["ifMatch"] = ifMatchSchema;
    shape["ifNoneMatch"] = ifNoneMatchSchema;
  }
  shape["body"] = jsonObjectSchema.optional().describe("JSON request body");
  return z.object(shape).strict();
}

/** `BatchAccount_Get` -> `batch_account_get`, the MCP tool naming convention. */
function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

/** `BatchAccount_Get` -> `Batch account get`, used in tool descriptions. */
function humanize(operationId: string): string {
  const spaced = operationId.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/_/g, " ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = redactSecrets(data);
  } else {
    text = redactSecrets(JSON.stringify(data));
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return {
      content: [{ type: "text", text: redactSecrets(`Invalid input: ${detail.join("; ")}`) }],
      isError: true,
    };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const text = status > 0 ? `${status}: ${message}` : message;
  return { content: [{ type: "text", text: redactSecrets(text) }], isError: true };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint): McpTool => {
    const inputSchema = buildInputSchema(endpoint);
    return {
      name: toolName(endpoint.operationId),
      description: `${humanize(endpoint.operationId)}: ${endpoint.method} ${endpoint.path}`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        let parsed: Record<string, unknown>;
        try {
          const result = inputSchema.safeParse(input === undefined ? {} : input);
          if (!result.success) {
            return errorResult(result.error);
          }
          parsed = result.data;
        } catch (error) {
          return errorResult(error);
        }
        try {
          return textResult(await client.call(endpoint.operationId, parsed));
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
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const found = tools.find((entry) => entry.name === name);
      if (!found) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return found.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

/** Validate an untrusted MCP tool argument before it reaches a schema. */
export function inspectInput(value: unknown): unknown {
  assertSafeJsonValue(value, "mcp input");
  return value;
}
