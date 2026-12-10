import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CommonParams,
  type PlatformSummary,
  type SiteSummaryResponse,
  type ViolatingSitesResponse,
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

/** Semantic MCP server exposing every operation of the Ad Experience Report API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-adexperiencereport-v1-openapi";
const SERVER_VERSION = "1.0.0";

const commonShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  fields: z.string().min(1).optional().describe("Selector for a partial response"),
  key: z.string().min(1).optional().describe("API key identifying the project"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation"),
  quotaUser: z.string().max(40).optional().describe("Quota bucket for server-side applications"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol for media uploads"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media uploads"),
};

const violatingSitesInputSchema = z
  .object(commonShape)
  .strict()
  .describe("Parameters accepted by GET /v1/violatingSites");

const siteSummaryInputSchema = z
  .object({
    name: z
      .string()
      .min(1)
      .describe(
        "Required. The name of the site whose summary to get, e.g. sites/http%3A%2F%2Fwww.google.com%2F. Format: sites/{site}"
      ),
    ...commonShape,
  })
  .strict()
  .describe("Parameters accepted by GET /v1/{name}");

function commonParams(input: z.infer<typeof violatingSitesInputSchema>): CommonParams {
  return {
    xgafv: input.xgafv,
    accessToken: input.accessToken,
    alt: input.alt,
    callback: input.callback,
    fields: input.fields,
    key: input.key,
    oauthToken: input.oauthToken,
    prettyPrint: input.prettyPrint,
    quotaUser: input.quotaUser,
    uploadProtocol: input.uploadProtocol,
    uploadType: input.uploadType,
  };
}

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
      name: "list_violating_sites",
      description:
        "List sites failing the Ad Experience Report on at least one platform (GET /v1/violatingSites).",
      method: "GET",
      path: "/v1/violatingSites",
      operationId: "adexperiencereport.violatingSites.list",
      inputSchema: violatingSitesInputSchema,
      handler: (input) =>
        run(
          violatingSitesInputSchema,
          input,
          async (parsed): Promise<ViolatingSitesResponse> => client.listViolatingSites(commonParams(parsed))
        ),
    },
    {
      name: "get_site_summary",
      description:
        "Get one site's Ad Experience Report summary for desktop and mobile, including platform status, enforcement time and report link (GET /v1/{name}).",
      method: "GET",
      path: "/v1/{name}",
      operationId: "adexperiencereport.sites.get",
      inputSchema: siteSummaryInputSchema,
      handler: (input) =>
        run(
          siteSummaryInputSchema,
          input,
          async (parsed): Promise<SiteSummaryResponse> =>
            client.getSiteSummary({ name: parsed.name, ...commonParams(parsed) })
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

export type { PlatformSummary, SiteSummaryResponse, ViolatingSitesResponse };
