import { z } from "zod";
import {
  ApiError,
  NetworkOperationsClient,
  type OperationListResult,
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

/** Semantic MCP server exposing every operation of the Network operations API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-operation-2019-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.Network/operations";

const listOperationsSchema = z
  .object({
    apiVersion: z
      .string()
      .min(1)
      .optional()
      .describe("Client API version, defaults to 2019-04-01."),
  })
  .strict();

const availabilitySchema = z
  .object({
    timeGrain: z.string().optional().describe("The time grain of the availability."),
    retention: z.string().optional().describe("The retention of the availability."),
    blobDuration: z.string().optional().describe("Duration of the availability blob."),
  })
  .strict();

const dimensionSchema = z
  .object({
    name: z.string().optional().describe("The name of the dimension."),
    displayName: z.string().optional().describe("The display name of the dimension."),
    internalName: z.string().optional().describe("The internal name of the dimension."),
  })
  .strict();

const logSpecificationSchema = z
  .object({
    name: z.string().optional().describe("The name of the specification."),
    displayName: z.string().optional().describe("The display name of the specification."),
    blobDuration: z.string().optional().describe("Duration of the blob."),
  })
  .strict();

const metricSpecificationSchema = z
  .object({
    name: z.string().optional().describe("The name of the metric."),
    displayName: z.string().optional().describe("The display name of the metric."),
    displayDescription: z.string().optional().describe("The description of the metric."),
    unit: z.string().optional().describe("Units the metric to be displayed in."),
    aggregationType: z.string().optional().describe("The aggregation type."),
    availabilities: z.array(availabilitySchema).optional().describe("List of availability."),
    dimensions: z.array(dimensionSchema).optional().describe("List of dimensions."),
    fillGapWithZero: z.boolean().optional().describe("Whether gaps would be filled with zeros."),
    enableRegionalMdmAccount: z.boolean().optional().describe("Whether regional MDM account enabled."),
    isInternal: z.boolean().optional().describe("Whether the metric is internal."),
    metricFilterPattern: z.string().optional().describe("Pattern for the filter of the metric."),
    sourceMdmAccount: z.string().optional().describe("The source MDM account."),
    sourceMdmNamespace: z.string().optional().describe("The source MDM namespace."),
    resourceIdDimensionNameOverride: z
      .string()
      .optional()
      .describe("The resource Id dimension name override."),
  })
  .strict();

const serviceSpecificationSchema = z
  .object({
    logSpecifications: z
      .array(logSpecificationSchema)
      .optional()
      .describe("Operation log specification."),
    metricSpecifications: z
      .array(metricSpecificationSchema)
      .optional()
      .describe("Operation service specification."),
  })
  .strict();

const operationPropertiesSchema = z
  .object({
    serviceSpecification: serviceSpecificationSchema.optional().describe("Specification of the service."),
  })
  .strict();

const networkOperationSchema = z
  .object({
    name: z.string().optional().describe("Operation name: {provider}/{resource}/{operation}."),
    display: z
      .object({
        provider: z.string().optional().describe("Service provider: Microsoft Network."),
        resource: z.string().optional().describe("Resource on which the operation is performed."),
        operation: z.string().optional().describe("Type of the operation: get, read, delete, etc."),
        description: z.string().optional().describe("Description of the operation."),
      })
      .strict()
      .optional()
      .describe("Display metadata associated with the operation."),
    origin: z.string().optional().describe("Origin of the operation."),
    properties: operationPropertiesSchema.optional(),
  })
  .strict();

/** Output schema of the operations list payload. */
export const OPERATION_LIST_SCHEMA: z.ZodType<OperationListResult> = z
  .object({
    value: z
      .array(networkOperationSchema)
      .optional()
      .describe("List of Network operations supported by the Network resource provider."),
    nextLink: z
      .string()
      .optional()
      .describe("URL to get the next set of operation list results if there are any."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: NetworkOperationsClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "List every available Microsoft.Network REST API operation with its display metadata.",
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (parsed): Promise<OperationListResult> =>
          client.listOperations({ apiVersion: parsed.apiVersion })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: NetworkOperationsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new NetworkOperationsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new NetworkOperationsClient());
