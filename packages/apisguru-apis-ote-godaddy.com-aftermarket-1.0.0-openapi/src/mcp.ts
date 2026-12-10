import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AftermarketListingExpiryCreate,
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

/** Semantic MCP server exposing every operation of the GoDaddy Aftermarket API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-ote-godaddy.com-aftermarket-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const domainsSchema = z
  .union([z.string().min(1), z.array(z.string().min(1)).min(1)])
  .describe("Domain name or comma separated list of domain names to remove");

const deleteListingsSchema = z
  .object({
    domains: domainsSchema,
  })
  .strict();

const expiryListingSchema = z
  .object({
    domain: z.string().min(1).describe("Domain name"),
    expiresAt: z.string().min(1).describe("Date when the domain expires (ISO-8601 datetime)"),
    losingRegistrarId: z
      .number()
      .int()
      .min(1)
      .optional()
      .describe("Losing registrar id for the domain (defaults to 1 server side)"),
    pageViewsMonthly: z.number().int().optional().describe("Monthly traffic page view for the domain"),
    revenueMonthly: z
      .number()
      .int()
      .optional()
      .describe("Monthly parking revenue (in USD micro unit) for the domain"),
  })
  .strict();

const addExpiryListingsSchema = z
  .object({
    listings: z.array(expiryListingSchema).min(1).describe("An array of expiry listings to be loaded"),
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
      name: "delete_listings",
      description:
        "Remove one or more domain listings from the GoDaddy Auction via DELETE /v1/aftermarket/listings.",
      method: "DELETE",
      path: "/v1/aftermarket/listings",
      operationId: "deleteListings",
      inputSchema: deleteListingsSchema,
      handler: (input) =>
        run(deleteListingsSchema, input, async (parsed) =>
          client.deleteListings({ domains: parsed.domains })
        ),
    },
    {
      name: "add_expiry_listings",
      description:
        "Load expiry listings into the GoDaddy Auction via POST /v1/aftermarket/listings/expiry.",
      method: "POST",
      path: "/v1/aftermarket/listings/expiry",
      operationId: "addExpiryListings",
      inputSchema: addExpiryListingsSchema,
      handler: (input) =>
        run(addExpiryListingsSchema, input, async (parsed) =>
          client.addExpiryListings(parsed.listings as readonly AftermarketListingExpiryCreate[])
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
