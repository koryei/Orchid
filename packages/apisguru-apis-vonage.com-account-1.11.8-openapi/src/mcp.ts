import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AccountHalResponse,
  type ClientOptions,
  type LocationHalResponse,
  type LocationsHalResponse,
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

/** Semantic MCP server exposing every operation of the Vonage Account API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-vonage.com-account-1.11.8-openapi";
const SERVER_VERSION = "1.11.8";

const accountIdSchema = z
  .union([z.number().int().positive(), z.string().regex(/^[0-9]+$/)])
  .describe("The Vonage Business Cloud account ID, e.g. 571700");

const locationIdSchema = z
  .union([z.number().int().positive(), z.string().regex(/^[0-9]+$/)])
  .describe("The Vonage Business Cloud location ID, e.g. 327910");

const accountSchema = z.object({ account_id: accountIdSchema }).strict();

const locationsSchema = z.object({ account_id: accountIdSchema }).strict();

const locationSchema = z
  .object({ account_id: accountIdSchema, location_id: locationIdSchema })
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
      name: "get_account",
      description: "Get account data by ID from GET /api/accounts/{account_id}.",
      method: "GET",
      path: "/api/accounts/{account_id}",
      operationId: "AccountCtrl.getAccountServicesByAccountID",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed): Promise<AccountHalResponse> =>
          client.getAccount(parsed.account_id)
        ),
    },
    {
      name: "get_locations",
      description:
        "Get account locations data by account ID from GET /api/accounts/{account_id}/locations.",
      method: "GET",
      path: "/api/accounts/{account_id}/locations",
      operationId: "AccountCtrl.getLocationsByAccountID",
      inputSchema: locationsSchema,
      handler: (input) =>
        run(locationsSchema, input, async (parsed): Promise<LocationsHalResponse> =>
          client.getLocations(parsed.account_id)
        ),
    },
    {
      name: "get_location",
      description:
        "Get location data by account ID and location ID from GET /api/accounts/{account_id}/locations/{location_id}.",
      method: "GET",
      path: "/api/accounts/{account_id}/locations/{location_id}",
      operationId: "AccountCtrl.getLocationByID",
      inputSchema: locationSchema,
      handler: (input) =>
        run(locationSchema, input, async (parsed): Promise<LocationHalResponse> =>
          client.getLocation(parsed.account_id, parsed.location_id)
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
