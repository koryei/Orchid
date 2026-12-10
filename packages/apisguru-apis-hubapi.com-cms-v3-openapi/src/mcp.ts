import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Domain,
  type DomainPage,
  type ListDomainsParams,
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

/** Semantic MCP server exposing every operation of the HubSpot CMS Domains API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-hubapi.com-cms-v3-openapi";
const SERVER_VERSION = "0.0.1";

const listDomainsSchema = z
  .object({
    createdAt: z.string().min(1).optional().describe("Only return domains created at this date"),
    createdAfter: z
      .string()
      .min(1)
      .optional()
      .describe("Only return domains created after this date"),
    createdBefore: z
      .string()
      .min(1)
      .optional()
      .describe("Only return domains created before this date"),
    updatedAt: z.string().min(1).optional().describe("Only return domains updated at this date"),
    updatedAfter: z
      .string()
      .min(1)
      .optional()
      .describe("Only return domains updated after this date"),
    updatedBefore: z
      .string()
      .min(1)
      .optional()
      .describe("Only return domains updated before this date"),
    sort: z
      .union([z.string().min(1), z.array(z.string().min(1)).min(1)])
      .optional()
      .describe("Sort fields applied to the collection"),
    after: z
      .string()
      .min(1)
      .optional()
      .describe("Paging cursor token from paging.next.after of a previous page"),
    limit: z
      .number()
      .int()
      .positive()
      .optional()
      .describe("Maximum number of results per page"),
    archived: z.boolean().optional().describe("Whether to return only archived results"),
  })
  .strict();

const getDomainSchema = z
  .object({
    domainId: z.string().min(1).describe("The unique ID of the domain"),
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
      name: "list_domains",
      description:
        "Returns all existing domains that have been created, filterable by creation or updated date, with forward paging (GET /cms/v3/domains/).",
      method: "GET",
      path: "/cms/v3/domains/",
      operationId: "get-/cms/v3/domains/_getPage",
      inputSchema: listDomainsSchema,
      handler: (input) =>
        run(listDomainsSchema, input, async (parsed): Promise<DomainPage> => {
          const params: ListDomainsParams = {
            createdAt: parsed.createdAt,
            createdAfter: parsed.createdAfter,
            createdBefore: parsed.createdBefore,
            updatedAt: parsed.updatedAt,
            updatedAfter: parsed.updatedAfter,
            updatedBefore: parsed.updatedBefore,
            sort: parsed.sort,
            after: parsed.after,
            limit: parsed.limit,
            archived: parsed.archived,
          };
          return client.listDomains(params);
        }),
    },
    {
      name: "get_domain",
      description:
        "Returns a single domain with the id specified (GET /cms/v3/domains/{domainId}).",
      method: "GET",
      path: "/cms/v3/domains/{domainId}",
      operationId: "get-/cms/v3/domains/{domainId}_getById",
      inputSchema: getDomainSchema,
      handler: (input) =>
        run(getDomainSchema, input, async (parsed): Promise<Domain> =>
          client.getDomain(parsed.domainId)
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
