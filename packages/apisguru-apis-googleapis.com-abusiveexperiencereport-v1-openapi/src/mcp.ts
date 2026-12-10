import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AbusiveStatus,
  type FilterStatus,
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

/** Semantic MCP server exposing every operation of the Abusive Experience Report API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-abusiveexperiencereport-v1-openapi";
const SERVER_VERSION = "1.0.0";

const commonShape = {
  dollarXgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().min(1).optional().describe("JSON-P callback name"),
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include"),
  key: z.string().min(1).optional().describe("API key identifying your project"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation"),
  quotaUser: z
    .string()
    .max(40)
    .optional()
    .describe("Opaque string used for quota purposes (max 40 characters)"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol (raw, multipart)"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol (media, multipart)"),
};

const violatingSitesInputSchema = z.object(commonShape).strict();

const siteSummaryInputSchema = z
  .object({
    name: z
      .string()
      .min(1)
      .max(2048)
      .describe(
        "Required. The name of the site whose summary to get, e.g. `sites/http%3A%2F%2Fwww.google.com%2F`. Format: `sites/{site}`"
      ),
    ...commonShape,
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
      name: "list_violating_sites",
      description:
        "Lists sites that are failing in the Abusive Experience Report (GET /v1/violatingSites).",
      method: "GET",
      path: "/v1/violatingSites",
      operationId: "abusiveexperiencereport.violatingSites.list",
      inputSchema: violatingSitesInputSchema,
      handler: (input) =>
        run(
          violatingSitesInputSchema,
          input,
          async (parsed): Promise<ViolatingSitesResponse> =>
            client.listViolatingSites({
              dollarXgafv: parsed.dollarXgafv,
              accessToken: parsed.accessToken,
              alt: parsed.alt,
              callback: parsed.callback,
              fields: parsed.fields,
              key: parsed.key,
              oauthToken: parsed.oauthToken,
              prettyPrint: parsed.prettyPrint,
              quotaUser: parsed.quotaUser,
              uploadProtocol: parsed.uploadProtocol,
              uploadType: parsed.uploadType,
            })
        ),
    },
    {
      name: "get_site_summary",
      description:
        "Gets a site's Abusive Experience Report summary, including abusive status, filter status and report URL (GET /v1/{name}).",
      method: "GET",
      path: "/v1/{name}",
      operationId: "abusiveexperiencereport.sites.get",
      inputSchema: siteSummaryInputSchema,
      handler: (input) =>
        run(
          siteSummaryInputSchema,
          input,
          async (parsed): Promise<SiteSummaryResponse> =>
            client.getSiteSummary(parsed.name, {
              dollarXgafv: parsed.dollarXgafv,
              accessToken: parsed.accessToken,
              alt: parsed.alt,
              callback: parsed.callback,
              fields: parsed.fields,
              key: parsed.key,
              oauthToken: parsed.oauthToken,
              prettyPrint: parsed.prettyPrint,
              quotaUser: parsed.quotaUser,
              uploadProtocol: parsed.uploadProtocol,
              uploadType: parsed.uploadType,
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

export type { AbusiveStatus, FilterStatus };
