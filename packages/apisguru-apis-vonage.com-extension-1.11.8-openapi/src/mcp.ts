import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type EndUserRouteHalResponse,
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

/** Entry returned by {@link McpServer.listTools}. */
export interface McpToolDescriptor {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Extension API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolDescriptor[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-vonage.com-extension-1.11.8-openapi";
const SERVER_VERSION = "1.11.8";

const accountIdSchema = z
  .string()
  .min(1)
  .describe("The Vonage Business Cloud account ID");

const listExtensionsSchema = z
  .object({
    account_id: accountIdSchema,
    page_size: z.number().positive().optional().describe("Number of records per page"),
    page: z.number().positive().optional().describe("Current page number"),
    location_id: z.number().optional().describe("Filter by location id"),
    phone_number: z.string().min(1).optional().describe("Filter by phone number"),
    login_name: z.string().min(1).optional().describe("Filter by login name"),
    email: z.string().min(1).optional().describe("Filter by email address"),
  })
  .strict();

const extensionByIdSchema = z
  .object({
    account_id: accountIdSchema,
    extension_number: z.number().int().describe("The extension number"),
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
      name: "get_account_extensions",
      description:
        "Get account extensions data by account ID, with optional pagination and filters, from GET /api/accounts/{account_id}/extensions.",
      method: "GET",
      path: "/api/accounts/{account_id}/extensions",
      operationId: "ExtensionCtrl.getAccountExtensions",
      inputSchema: listExtensionsSchema,
      handler: (input) =>
        run(
          listExtensionsSchema,
          input,
          async (parsed): Promise<EndUserRouteHalResponse> =>
            client.getAccountExtensions(parsed.account_id, {
              pageSize: parsed.page_size,
              page: parsed.page,
              locationId: parsed.location_id,
              phoneNumber: parsed.phone_number,
              loginName: parsed.login_name,
              email: parsed.email,
            })
        ),
    },
    {
      name: "get_account_extension_by_id",
      description:
        "Get extension data by account ID and extension number from GET /api/accounts/{account_id}/extensions/{extension_number}.",
      method: "GET",
      path: "/api/accounts/{account_id}/extensions/{extension_number}",
      operationId: "ExtensionCtrl.getAccountExtensionByID",
      inputSchema: extensionByIdSchema,
      handler: (input) =>
        run(
          extensionByIdSchema,
          input,
          async (parsed): Promise<EndUserRouteHalResponse> =>
            client.getAccountExtensionByID(parsed.account_id, {
              extensionNumber: parsed.extension_number,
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
