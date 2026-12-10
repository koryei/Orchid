import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AllocateQuotaResponse,
  type CheckResponse,
  type ClientOptions,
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

const SERVER_NAME = "apisguru-apis-googleapis.com-servicecontrol-v1-openapi";
const SERVER_VERSION = "0.0.1";

const serviceNameSchema = z
  .string()
  .min(1)
  .describe('Service name from the service configuration, e.g. "pubsub.googleapis.com".');

const operationSchema = z
  .object({
    consumerId: z.string().optional(),
    endTime: z.string().optional(),
    importance: z.enum(["LOW", "HIGH", "DEBUG", "PROMOTED"]).optional(),
    labels: z.record(z.string()).optional(),
    logEntries: z.array(z.record(z.unknown())).optional(),
    metricValueSets: z.array(z.record(z.unknown())).optional(),
    operationId: z.string().optional(),
    operationName: z.string().optional(),
    quotaProperties: z.record(z.unknown()).optional(),
    resources: z.array(z.record(z.unknown())).optional(),
    startTime: z.string().optional(),
    traceSpans: z.array(z.record(z.unknown())).optional(),
    userLabels: z.record(z.string()).optional(),
  })
  .strict();

const allocateQuotaSchema = z
  .object({
    serviceName: serviceNameSchema,
    body: z
      .object({
        allocateOperation: z
          .object({
            consumerId: z.string().optional(),
            labels: z.record(z.string()).optional(),
            methodName: z.string().optional(),
            operationId: z.string().optional(),
            quotaMetrics: z.array(z.record(z.unknown())).optional(),
            quotaMode: z
              .enum(["UNSPECIFIED", "NORMAL", "BEST_EFFORT", "CHECK_ONLY", "ADJUST_ONLY"])
              .optional(),
          })
          .strict()
          .optional(),
        serviceConfigId: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const checkSchema = z
  .object({
    serviceName: serviceNameSchema,
    body: z
      .object({
        operation: operationSchema.optional(),
        requestProjectSettings: z.boolean().optional(),
        serviceConfigId: z.string().optional(),
        skipActivationCheck: z.boolean().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const reportSchema = z
  .object({
    serviceName: serviceNameSchema,
    body: z
      .object({
        operations: z.array(operationSchema).optional(),
        serviceConfigId: z.string().optional(),
      })
      .strict()
      .optional(),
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

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "allocate_quota",
      description:
        "Attempts to allocate quota for the specified consumer before the operation is executed via POST /v1/services/{serviceName}:allocateQuota.",
      method: "POST",
      path: "/v1/services/{serviceName}:allocateQuota",
      operationId: "servicecontrol.services.allocateQuota",
      inputSchema: allocateQuotaSchema,
      handler: (input) =>
        run(allocateQuotaSchema, input, async (parsed): Promise<AllocateQuotaResponse> =>
          client.allocateQuota(parsed.serviceName, parsed.body ?? {})
        ),
    },
    {
      name: "check",
      description:
        "Checks whether an operation on a service should be allowed to proceed based on configuration and policies via POST /v1/services/{serviceName}:check.",
      method: "POST",
      path: "/v1/services/{serviceName}:check",
      operationId: "servicecontrol.services.check",
      inputSchema: checkSchema,
      handler: (input) =>
        run(checkSchema, input, async (parsed): Promise<CheckResponse> =>
          client.check(parsed.serviceName, parsed.body ?? {})
        ),
    },
    {
      name: "report",
      description:
        "Reports operation results such as logs and metrics to Google Service Control via POST /v1/services/{serviceName}:report.",
      method: "POST",
      path: "/v1/services/{serviceName}:report",
      operationId: "servicecontrol.services.report",
      inputSchema: reportSchema,
      handler: (input) =>
        run(reportSchema, input, async (parsed): Promise<ReportResponse> =>
          client.report(parsed.serviceName, parsed.body ?? {})
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
