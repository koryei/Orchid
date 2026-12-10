import { z } from "zod";
import {
  ApiError,
  OperationsClient,
  type OperationStatus,
  type ProvisioningStateModel,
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

/** Semantic MCP server exposing every operation of the Operations API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-operations-2016-05-01-swagger";
const SERVER_VERSION = "0.0.1";

const COMPUTE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/System.{location}/providers/{provider}/fabricLocations/{location}/computeOperationResults/{computeOperationResult}";

const NETWORK_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/System.{location}/providers/{provider}/fabricLocations/{location}/networkOperationResults/{networkOperationResult}";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription.");
const locationSchema = z.string().min(1).describe("Location of the resource.");
const providerSchema = z.string().min(1).describe("Name of the provider.");
const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client api version, defaults to 2016-05-01.");

const fabricScopeShape = {
  subscriptionId: subscriptionIdSchema,
  location: locationSchema,
  provider: providerSchema,
  apiVersion: apiVersionSchema,
};

const computeOperationSchema = z
  .object({
    ...fabricScopeShape,
    computeOperationResult: z.string().min(1).describe("Id of a compute fabric operation."),
  })
  .strict();

const networkOperationSchema = z
  .object({
    ...fabricScopeShape,
    networkOperationResult: z.string().min(1).describe("Id of a network fabric operation."),
  })
  .strict();

const provisioningStateSchema: z.ZodType<ProvisioningStateModel> = z
  .object({
    provisioningState: z.string().optional().describe("The state of the operation."),
  })
  .strict();

const operationStatusSchema: z.ZodType<OperationStatus> = z
  .object({
    properties: provisioningStateSchema.optional().describe("Provisioning state of the operation."),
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
export function createMcpTools(client: OperationsClient): readonly McpTool[] {
  return [
    {
      name: "compute_fabric_operations_get",
      description: "Get the status of a compute fabric operation.",
      method: "GET",
      path: COMPUTE_PATH,
      operationId: "ComputeFabricOperations_Get",
      inputSchema: computeOperationSchema,
      handler: (input) =>
        run(computeOperationSchema, input, async (parsed): Promise<OperationStatus> =>
          client.getComputeOperation(
            {
              subscriptionId: parsed.subscriptionId,
              location: parsed.location,
              provider: parsed.provider,
              computeOperationResult: parsed.computeOperationResult,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "network_fabric_operations_get",
      description: "Get the status of a network fabric operation.",
      method: "GET",
      path: NETWORK_PATH,
      operationId: "NetworkFabricOperations_Get",
      inputSchema: networkOperationSchema,
      handler: (input) =>
        run(networkOperationSchema, input, async (parsed): Promise<OperationStatus> =>
          client.getNetworkOperation(
            {
              subscriptionId: parsed.subscriptionId,
              location: parsed.location,
              provider: parsed.provider,
              networkOperationResult: parsed.networkOperationResult,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OperationsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OperationsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OperationsClient());

/** Output schema of an operation status payload. */
export const OPERATION_STATUS_SCHEMA = operationStatusSchema;
