import { z } from "zod";
import {
  ApiError,
  ServiceControlClient,
  type CallOptions,
  type CheckRequest,
  type CheckResponse,
  type ClientOptions,
  type ReportRequest,
  type ReportResponse,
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

/** Semantic MCP server exposing every operation of the Service Control API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-servicecontrol-v2-openapi";
const SERVER_VERSION = "v2";

const serviceNameSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(
    /^[A-Za-z0-9][A-Za-z0-9._:-]*$/,
    "serviceName must be a service identifier such as pubsub.googleapis.com"
  )
  .describe('The service name from its service configuration, e.g. "pubsub.googleapis.com".');

const jsonObjectSchema: z.ZodType<Record<string, unknown>> = z.record(z.unknown());

const attributeContextSchema = z
  .object({
    api: jsonObjectSchema.optional(),
    destination: jsonObjectSchema.optional(),
    extensions: z.array(jsonObjectSchema).optional(),
    origin: jsonObjectSchema.optional(),
    request: jsonObjectSchema.optional(),
    resource: jsonObjectSchema.optional(),
    response: jsonObjectSchema.optional(),
    source: jsonObjectSchema.optional(),
  })
  .strict()
  .describe("Attribute context describing the operation around an API access.");

const resourceInfoSchema = z
  .object({
    name: z.string().optional(),
    type: z.string().optional(),
    permission: z.string().optional(),
    container: z.string().optional(),
    location: z.string().optional(),
  })
  .strict();

/** Google standard query parameters shared by both operations. */
const googleQuerySchema = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  accessToken: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector specifying which fields to include."),
  key: z.string().optional().describe("API key."),
  oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return indented JSON."),
  quotaUser: z.string().optional().describe("Quota bucket for server-side applications."),
  uploadProtocol: z.string().optional().describe("Upload protocol for media requests."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media requests."),
};

const checkSchema = z
  .object({
    serviceName: serviceNameSchema,
    body: z
      .object({
        attributes: attributeContextSchema.optional(),
        flags: z.string().optional().describe("Optional. Comma-separated list of flags."),
        resources: z.array(resourceInfoSchema).optional(),
        serviceConfigId: z
          .string()
          .optional()
          .describe("Service configuration version; use 'latest' for the newest one."),
      })
      .strict()
      .optional()
      .describe("CheckRequest payload."),
    ...googleQuerySchema,
  })
  .strict();

const reportSchema = z
  .object({
    serviceName: serviceNameSchema,
    body: z
      .object({
        operations: z.array(attributeContextSchema).optional(),
        serviceConfigId: z
          .string()
          .optional()
          .describe("Service configuration version; use 'latest' for the newest one."),
      })
      .strict()
      .optional()
      .describe("ReportRequest payload."),
    ...googleQuerySchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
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

function splitQuery(parsed: Record<string, unknown>): CallOptions {
  const options: Record<string, unknown> = {};
  for (const name of Object.keys(googleQuerySchema)) {
    if (parsed[name] !== undefined) {
      options[name] = parsed[name];
    }
  }
  return options as CallOptions;
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input) as z.infer<Schema>;
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ServiceControlClient): readonly McpTool[] {
  return [
    {
      name: "services_check",
      description:
        "Admission control: decide whether an operation on a service should be allowed, based on service configuration and policy. Must be called before executing the operation. Requires the servicemanagement.services.check permission.",
      method: "POST",
      path: "/v2/services/{serviceName}:check",
      operationId: "servicecontrol.services.check",
      inputSchema: checkSchema,
      handler: (input) =>
        run(checkSchema, input, async (parsed): Promise<CheckResponse> =>
          client.check(
            parsed.serviceName,
            (parsed.body ?? {}) as CheckRequest,
            splitQuery(parsed as Record<string, unknown>)
          )
        ),
    },
    {
      name: "services_report",
      description:
        "Telemetry reporting: report the list of operations that have already been executed on a service. Must be called after execution. Requires the servicemanagement.services.report permission.",
      method: "POST",
      path: "/v2/services/{serviceName}:report",
      operationId: "servicecontrol.services.report",
      inputSchema: reportSchema,
      handler: (input) =>
        run(reportSchema, input, async (parsed): Promise<ReportResponse> =>
          client.report(
            parsed.serviceName,
            (parsed.body ?? {}) as ReportRequest,
            splitQuery(parsed as Record<string, unknown>)
          )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ServiceControlClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ServiceControlClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ServiceControlClient());

export type { ClientOptions };
