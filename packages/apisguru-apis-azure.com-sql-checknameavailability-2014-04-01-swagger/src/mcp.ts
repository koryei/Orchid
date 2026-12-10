import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CheckNameAvailabilityResponse,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Azure SQL name API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-checknameavailability-2014-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const CHECK_NAME_AVAILABILITY_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Sql/checkNameAvailability";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The API version to use for the request, e.g. 2014-04-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription ID that identifies an Azure subscription");

const checkNameAvailabilityBodySchema = z
  .object({
    name: z.string().min(1).describe("The name whose availability is to be checked"),
    type: z
      .literal("Microsoft.Sql/servers")
      .describe("The type of resource that is used as the scope of the availability check"),
  })
  .strict();

const serversCheckNameAvailabilitySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    body: checkNameAvailabilityBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict()
  .describe("Parameters to request name availability for an Azure SQL server name");

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
      name: "servers_check_name_availability",
      description:
        "Determines whether an Azure SQL server resource can be created with the specified name from POST " +
        `${CHECK_NAME_AVAILABILITY_PATH}.`,
      method: "POST",
      path: CHECK_NAME_AVAILABILITY_PATH,
      operationId: "Servers_CheckNameAvailability",
      inputSchema: serversCheckNameAvailabilitySchema,
      handler: (input) =>
        run(
          serversCheckNameAvailabilitySchema,
          input,
          async (parsed): Promise<CheckNameAvailabilityResponse> =>
            client.serversCheckNameAvailability({
              subscriptionId: parsed.subscriptionId,
              body: parsed.body,
              apiVersion: parsed.apiVersion,
            })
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
