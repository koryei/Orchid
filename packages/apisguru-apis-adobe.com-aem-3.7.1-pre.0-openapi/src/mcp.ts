import { z } from "zod";
import {
  AemClient,
  SDK_ENDPOINTS,
  type CallParams,
  type EndpointSpec,
  type ParamSpec,
  type ParamValue,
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

/** Semantic MCP server exposing every operation of the AEM API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-adobe.com-aem-3.7.1-pre.0-openapi";
const SERVER_VERSION = "3.7.1-pre.0";

/** Multipart form fields declared by operations that accept a request body. */
const FORM_FIELDS: Readonly<Record<string, readonly string[]>> = {
  postPackageServiceJson: ["package"],
  postTruststorePKCS12: ["truststore.p12"],
  sslSetup: ["certificateFile", "privatekeyFile"],
  postTruststore: ["certificate"],
  postAuthorizableKeystore: ["cert-chain", "keyStore", "pk"],
  postNode: ["file"],
};

function toToolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

function baseSchema(spec: ParamSpec): z.ZodTypeAny {
  switch (spec.type) {
    case "number":
      return z.number();
    case "boolean":
      return z.boolean();
    case "array":
      return z.array(z.union([z.string(), z.number()]));
    default:
      return z.string();
  }
}

function paramSchema(spec: ParamSpec): z.ZodTypeAny {
  const described = baseSchema(spec).describe(
    `${spec.in === "path" ? "Path" : "Query"} parameter "${spec.name}" (${spec.type})`
  );
  return spec.required ? described : described.optional();
}

function buildInputSchema(endpoint: EndpointSpec): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const spec of endpoint.params) {
    shape[spec.name] = paramSchema(spec);
  }
  for (const field of FORM_FIELDS[endpoint.operationId] ?? []) {
    shape[field] = z
      .union([z.string(), z.instanceof(Blob)])
      .optional()
      .describe(`Multipart form field "${field}" (binary content as a Blob)`);
  }
  return z.object(shape).strict();
}

function describeEndpoint(endpoint: EndpointSpec): string {
  const required = endpoint.params.filter((spec) => spec.required).map((spec) => spec.name);
  const requirement =
    required.length > 0 ? ` Required parameters: ${required.join(", ")}.` : " No required parameters.";
  return `AEM operation ${endpoint.operationId}: ${endpoint.method} ${endpoint.path}.${requirement}`;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: text ?? "" }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  return { content: [{ type: "text", text: message }], isError: true };
}

/**
 * Splits validated tool input into path, query and multipart buckets.
 *
 * Empty buckets are omitted: an empty `FormData` body on a GET request is
 * rejected by fetch, so a tool with no file fields must send no body at all.
 */
function splitParams(endpoint: EndpointSpec, parsed: Record<string, unknown>): CallParams {
  const path: Record<string, string> = {};
  const query: Record<string, ParamValue> = {};
  const form: Record<string, string | Blob> = {};
  const formFields = FORM_FIELDS[endpoint.operationId] ?? [];
  for (const spec of endpoint.params) {
    const value = parsed[spec.name];
    if (value === undefined || value === null) continue;
    if (spec.in === "path") {
      path[spec.name] = String(value);
    } else if (spec.type === "array" && Array.isArray(value)) {
      query[spec.name] = value.map((item) => String(item));
    } else if (spec.type === "boolean") {
      query[spec.name] = Boolean(value);
    } else if (spec.type === "number") {
      query[spec.name] = Number(value);
    } else {
      query[spec.name] = String(value);
    }
  }
  for (const field of formFields) {
    const value = parsed[field];
    if (typeof value === "string" || value instanceof Blob) {
      form[field] = value;
    }
  }
  const params: { path: Record<string, string>; query: Record<string, ParamValue>; form?: Record<string, string | Blob> } = {
    path,
    query,
  };
  if (Object.keys(form).length > 0) {
    params.form = form;
  }
  return params;
}

function makeTool(client: AemClient, endpoint: EndpointSpec): McpTool {
  const inputSchema = buildInputSchema(endpoint);
  return {
    name: toToolName(endpoint.operationId),
    description: describeEndpoint(endpoint),
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      try {
        const data = await client.call<unknown>({
          method: endpoint.method,
          path: endpoint.path,
          params: splitParams(endpoint, parsed.data),
        });
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue (100% of OpenAPI operations) for a client. */
export function createMcpTools(client: AemClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => makeTool(client, endpoint));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AemClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AemClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AemClient());
