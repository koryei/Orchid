import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type JsonValue } from "./client";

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

/** Semantic MCP server exposing every operation of the Scrape Website Email API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-scrapewebsite.email-0.1-swagger";
const SERVER_VERSION = "0.1.0";

const websiteSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("The website to scrape, e.g. www.soundflair.com");

const pingSchema = z.object({}).strict();

const scrapeEmailsSchema = z
  .object({
    website: websiteSchema,
    mustInclude: z
      .string()
      .min(1)
      .optional()
      .describe("Optional regex a page must match before it is scraped, e.g. about|contact"),
  })
  .strict();

const scrapeStoreLinksSchema = z.object({ website: websiteSchema }).strict();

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
      name: "ping",
      description: "Check whether the Scrape Website Email service is up (GET /v1/ping.json).",
      method: "GET",
      path: "/v1/ping.json",
      operationId: "GET-v1-ping---format-",
      inputSchema: pingSchema,
      handler: (input) =>
        run(pingSchema, input, async (): Promise<JsonValue> => client.ping<JsonValue>()),
    },
    {
      name: "scrape_emails",
      description:
        "Scrape emails from a website by priority, optionally restricting pages with a regex (GET /v1/scrape_emails.json).",
      method: "GET",
      path: "/v1/scrape_emails.json",
      operationId: "GET-v1-scrape_emails---format-",
      inputSchema: scrapeEmailsSchema,
      handler: (input) =>
        run(scrapeEmailsSchema, input, async (parsed): Promise<JsonValue> =>
          client.scrapeEmails<JsonValue>({ website: parsed.website, mustInclude: parsed.mustInclude })
        ),
    },
    {
      name: "scrape_store_links",
      description:
        "Find the Google Play or iOS App Store links for a site (GET /v1/scrape_store_links.json).",
      method: "GET",
      path: "/v1/scrape_store_links.json",
      operationId: "GET-v1-scrape_store_links---format-",
      inputSchema: scrapeStoreLinksSchema,
      handler: (input) =>
        run(scrapeStoreLinksSchema, input, async (parsed): Promise<JsonValue> =>
          client.scrapeStoreLinks<JsonValue>({ website: parsed.website })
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
