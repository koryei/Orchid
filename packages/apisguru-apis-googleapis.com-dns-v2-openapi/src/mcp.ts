import { z } from "zod";
import {
  ApiError,
  CloudDnsClient,
  SDK_ENDPOINTS,
  methodNameOf,
  pathParamsOf,
  type JsonObject,
  type QueryMap,
  type QueryValue,
  type RequestOptions,
} from "./client";
import { assertSafeInput, isRecord, sanitizeJson } from "./security";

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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<JsonObject>;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Cloud DNS API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodType<JsonObject> }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-dns-v2-openapi";
const SERVER_VERSION = "v2";

function toQuery(value: unknown): QueryMap | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const out: Record<string, QueryValue> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry === "string" || typeof entry === "number" || typeof entry === "boolean") {
      out[key] = entry;
    }
  }
  return out;
}

function callOptions(input: JsonObject): RequestOptions {
  const options: RequestOptions = {};
  const query = toQuery(input.query);
  if (query) {
    options.query = query;
  }
  if (isRecord(input.body)) {
    options.body = input.body;
  }
  return options;
}

/** Common Google API query parameters accepted by every operation. */
const commonQuery = {
  alt: z.enum(["json", "media", "proto"]).optional(),
  fields: z.string().max(4096).optional(),
  prettyPrint: z.boolean().optional(),
  quotaUser: z.string().max(40).optional(),
  callback: z.string().max(4096).optional(),
  access_token: z.string().max(4096).optional(),
  oauth_token: z.string().max(4096).optional(),
  key: z.string().max(4096).optional(),
  uploadType: z.string().max(64).optional(),
  upload_protocol: z.string().max(64).optional(),
  "$.xgafv": z.enum(["1", "2"]).optional(),
};

const query = (extra: z.ZodRawShape = {}): z.ZodOptional<z.ZodObject<z.ZodRawShape>> =>
  z.object({ ...commonQuery, ...extra }).strict().optional();

const pageQuery = {
  maxResults: z.number().int().nonnegative().optional(),
  pageToken: z.string().max(4096).optional(),
};

const projectParam = z.string().min(1).max(255).describe("Google Cloud project id or number");
const locationParam = z.string().min(1).max(255).describe("Resource location, e.g. global");
const resourceParam = z
  .string()
  .min(1)
  .max(2048)
  .describe("Resource name, e.g. projects/p/locations/global/managedZones/z");

const managedZoneBody = z
  .object({
    name: z.string().max(255).optional(),
    dnsName: z.string().max(255).optional(),
    description: z.string().max(1024).optional(),
    visibility: z.enum(["PUBLIC", "PRIVATE"]).optional(),
    labels: z.record(z.string().max(1024)).optional(),
    dnssecConfig: z
      .object({
        state: z.enum(["OFF", "ON", "TRANSFER"]).optional(),
        nonExistence: z.enum(["NSEC", "NSEC3"]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const changeBody = z
  .object({
    additions: z.array(z.record(z.unknown())).max(512).optional(),
    deletions: z.array(z.record(z.unknown())).max(512).optional(),
  })
  .strict();

const rrsetBody = z
  .object({
    name: z.string().max(2048).optional(),
    type: z.string().max(64).optional(),
    ttl: z.number().int().nonnegative().optional(),
    rrdatas: z.array(z.string().max(4096)).max(512).optional(),
  })
  .strict();

const policyBody = z
  .object({
    name: z.string().max(255).optional(),
    description: z.string().max(1024).optional(),
    enableLogging: z.boolean().optional(),
    enableInboundForwarding: z.boolean().optional(),
    networks: z.array(z.record(z.unknown())).max(512).optional(),
  })
  .strict();

const responsePolicyBody = z
  .object({
    responsePolicyName: z.string().max(255).optional(),
    description: z.string().max(1024).optional(),
    labels: z.record(z.string().max(1024)).optional(),
    networks: z.array(z.record(z.unknown())).max(512).optional(),
  })
  .strict();

const responsePolicyRuleBody = z
  .object({
    ruleName: z.string().max(255).optional(),
    dnsName: z.string().max(255).optional(),
    behavior: z.enum(["BEHAVIOR_UNSPECIFIED", "BYPASS_RESPONSE_POLICY"]).optional(),
    localData: z.record(z.unknown()).optional(),
  })
  .strict();

const iamPolicyBody = z
  .object({
    policy: z.record(z.unknown()).optional(),
    updateMask: z.string().max(1024).optional(),
  })
  .strict();

const getIamPolicyBody = z
  .object({
    options: z
      .object({ requestedPolicyVersion: z.number().int().optional() })
      .strict()
      .optional(),
  })
  .strict();

const testIamPermissionsBody = z
  .object({ permissions: z.array(z.string().max(255)).max(512).optional() })
  .strict();

/** Path parameter schemas, generated per placeholder name. */
function paramSchema(name: string): z.ZodString {
  if (name === "name") {
    return z.string().min(1).max(2048).describe("Fully qualified domain name");
  }
  if (name === "resource") {
    return resourceParam;
  }
  return z.string().min(1).max(255).describe(`Path parameter ${name}`);
}

/** Body schema for a mutating operation. */
function bodySchema(operationId: string): z.ZodType<JsonObject> {
  if (operationId.endsWith("getIamPolicy")) {
    return getIamPolicyBody;
  }
  if (operationId.endsWith("setIamPolicy")) {
    return iamPolicyBody;
  }
  if (operationId.endsWith("testIamPermissions")) {
    return testIamPermissionsBody;
  }
  if (operationId.startsWith("dns.managedZones")) {
    return managedZoneBody;
  }
  if (operationId.startsWith("dns.changes")) {
    return changeBody;
  }
  if (operationId.startsWith("dns.resourceRecordSets")) {
    return rrsetBody;
  }
  if (operationId.startsWith("dns.policies")) {
    return policyBody;
  }
  if (operationId.startsWith("dns.responsePolicyRules")) {
    return responsePolicyRuleBody;
  }
  return responsePolicyBody;
}

/** Extra endpoint-specific query parameters. */
function queryShape(operationId: string): z.ZodRawShape {
  if (operationId.endsWith(".list")) {
    return pageQuery;
  }
  if (operationId.startsWith("dns.dnsKeys")) {
    return { digestType: z.string().max(64).optional() };
  }
  if (operationId === "dns.managedZoneOperations.list") {
    return { ...pageQuery, sortBy: z.enum(["START_TIME", "ID"]).optional() };
  }
  if (operationId === "dns.changes.list") {
    return { ...pageQuery, sortBy: z.enum(["CHANGE_SEQUENCE"]).optional() };
  }
  if (operationId === "dns.resourceRecordSets.list") {
    return { ...pageQuery, name: z.string().max(2048).optional(), type: z.string().max(64).optional() };
  }
  return { clientOperationId: z.string().max(255).optional() };
}

/** Human description derived from the operation id. */
function describeOperation(operationId: string): string {
  const [service = "", action = ""] = operationId.split(".").slice(1);
  return `dns.${service} ${action}: Google Cloud DNS ${operationId}`;
}

/** MCP tool name for an operation id (`dns.changes.get` → `dns_changes_get`). */
export function mcpToolName(operationId: string): string {
  return operationId.replace(/[^A-Za-z0-9]+/g, "_");
}

/** Input schema for one endpoint row, generated from its path placeholders. */
function schemaFor(method: string, path: string, operationId: string): z.ZodType<JsonObject> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParamsOf(path)) {
    shape[name] = name === "project" ? projectParam : name === "location" ? locationParam : paramSchema(name);
  }
  shape.query = query(queryShape(operationId));
  if (method !== "GET" && method !== "DELETE") {
    shape.body = bodySchema(operationId).optional();
  }
  return z.object(shape).strict() as unknown as z.ZodType<JsonObject>;
}

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "" : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: CloudDnsClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map(({ method, path, operationId }) => {
    const schema = schemaFor(method, path, operationId);
    const names = pathParamsOf(path);
    return {
      name: mcpToolName(operationId),
      description: describeOperation(operationId),
      method,
      path,
      operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        let safeInput: unknown;
        try {
          assertSafeInput(input);
          safeInput = sanitizeJson(input);
        } catch (error) {
          return errorResult(error);
        }
        const parsed = schema.safeParse(safeInput);
        if (!parsed.success) {
          return errorResult(new Error(parsed.error.message.slice(0, 500)));
        }
        const data = parsed.data;
        const pathParams: Record<string, string | number> = {};
        for (const name of names) {
          const value = data[name];
          if (typeof value !== "string" && typeof value !== "number") {
            return errorResult(new Error(`Missing required path parameter: ${name}`));
          }
          pathParams[name] = value;
        }
        try {
          const options = callOptions(data);
          const call = client.call.bind(client);
          return textResult(await call(method, path, pathParams, options));
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CloudDnsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CloudDnsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CloudDnsClient());

export { methodNameOf };
