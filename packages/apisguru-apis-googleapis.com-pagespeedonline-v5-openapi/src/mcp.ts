import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type PagespeedApiPagespeedResponseV5,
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

/** Semantic MCP server exposing every operation of the PageSpeed Insights API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-pagespeedonline-v5-openapi";
const SERVER_VERSION = "0.0.1";

const runPagespeedSchema = z
  .object({
    url: z.string().min(1).describe("Required. The URL to fetch and analyze"),
    captchaToken: z
      .string()
      .min(1)
      .optional()
      .describe("The captcha token passed when filling out a captcha"),
    category: z
      .union([
        z.enum([
          "CATEGORY_UNSPECIFIED",
          "ACCESSIBILITY",
          "BEST_PRACTICES",
          "PERFORMANCE",
          "PWA",
          "SEO",
        ]),
        z
          .array(
            z.enum([
              "CATEGORY_UNSPECIFIED",
              "ACCESSIBILITY",
              "BEST_PRACTICES",
              "PERFORMANCE",
              "PWA",
              "SEO",
            ])
          )
          .min(1),
      ])
      .optional()
      .describe(
        "A Lighthouse category to run; if none are given, only the Performance category runs"
      ),
    locale: z.string().min(1).optional().describe("The locale used to localize formatted results"),
    strategy: z
      .enum(["STRATEGY_UNSPECIFIED", "DESKTOP", "MOBILE"])
      .optional()
      .describe("The analysis strategy (desktop or mobile); desktop is the default"),
    utmCampaign: z.string().min(1).optional().describe("Campaign name for analytics"),
    utmSource: z.string().min(1).optional().describe("Campaign source for analytics"),
    accessToken: z.string().min(1).optional().describe("OAuth access token"),
    key: z
      .string()
      .min(1)
      .optional()
      .describe("API key; required unless an OAuth 2.0 token is provided"),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
    fields: z
      .string()
      .min(1)
      .optional()
      .describe("Selector specifying which fields to include in a partial response"),
    callback: z.string().min(1).optional().describe("JSONP callback name"),
    prettyPrint: z
      .boolean()
      .optional()
      .describe("Returns the response with indentations and line breaks"),
    quotaUser: z
      .string()
      .max(40)
      .optional()
      .describe("Quota bucket identifier, at most 40 characters"),
    xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
    oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
    uploadProtocol: z.string().min(1).optional().describe("Upload protocol for media uploads"),
    uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media uploads"),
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
      name: "run_pagespeed",
      description:
        "Runs PageSpeed analysis on the page at the specified URL and returns Lighthouse scores, suggestions and CrUX field data from GET /pagespeedonline/v5/runPagespeed.",
      method: "GET",
      path: "/pagespeedonline/v5/runPagespeed",
      operationId: "pagespeedonline.pagespeedapi.runpagespeed",
      inputSchema: runPagespeedSchema,
      handler: (input) =>
        run(
          runPagespeedSchema,
          input,
          async (parsed): Promise<PagespeedApiPagespeedResponseV5> =>
            client.runPagespeed({
              url: parsed.url,
              captchaToken: parsed.captchaToken,
              category: parsed.category,
              locale: parsed.locale,
              strategy: parsed.strategy,
              utmCampaign: parsed.utmCampaign,
              utmSource: parsed.utmSource,
              accessToken: parsed.accessToken,
              key: parsed.key,
              alt: parsed.alt,
              fields: parsed.fields,
              callback: parsed.callback,
              prettyPrint: parsed.prettyPrint,
              quotaUser: parsed.quotaUser,
              xgafv: parsed.xgafv,
              oauthToken: parsed.oauthToken,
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

export type { ClientOptions };
