import { z } from "zod";
import {
  ApiError,
  MixedRealityProxyClient,
  type CheckNameAvailabilityRequest,
  type CheckNameAvailabilityResponse,
  type OperationPage,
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

/** Semantic MCP server exposing every operation of the Mixed Reality proxy API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-mixedreality-proxy-2019-12-02-preview-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request.");

const checkNameAvailabilityRequestSchema: z.ZodType<CheckNameAvailabilityRequest> = z
  .object({
    name: z.string().describe("Resource Name To Verify"),
    type: z.string().describe("Fully qualified resource type which includes provider namespace"),
  })
  .strict();

const listOperationsSchema = z.object({ apiVersion: apiVersionSchema }).strict();

const checkNameAvailabilitySchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Azure subscription ID."),
    location: z
      .string()
      .min(1)
      .max(90)
      .describe("The location in which uniqueness will be verified."),
    apiVersion: apiVersionSchema,
    body: checkNameAvailabilityRequestSchema.describe("Check Name Availability Request."),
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
export function createMcpTools(client: MixedRealityProxyClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Exposes the available operations of the Mixed Reality resource provider.",
      method: "GET",
      path: "/providers/Microsoft.MixedReality/operations",
      operationId: "Operations_List",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (parsed): Promise<OperationPage> =>
          client.listOperations({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "check_name_availability_local",
      description: "Check Name Availability for local uniqueness in a given Azure location.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.MixedReality/locations/{location}/checkNameAvailability",
      operationId: "CheckNameAvailabilityLocal",
      inputSchema: checkNameAvailabilitySchema,
      handler: (input) =>
        run(
          checkNameAvailabilitySchema,
          input,
          async (parsed): Promise<CheckNameAvailabilityResponse> =>
            client.checkNameAvailabilityLocal(
              {
                subscriptionId: parsed.subscriptionId,
                location: parsed.location,
                apiVersion: parsed.apiVersion,
              },
              parsed.body
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: MixedRealityProxyClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new MixedRealityProxyClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new MixedRealityProxyClient());
