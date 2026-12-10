import { z } from "zod";
import {
  ApiError,
  FcmDataClient,
  type ClientOptions,
  type ListAndroidDeliveryDataResponse,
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

/** Semantic MCP server exposing every operation of the FCM Data API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-fcmdata-v1beta1-openapi";
const SERVER_VERSION = "v1beta1";

const listDeliveryDataSchema = z
  .object({
    parent: z
      .string()
      .min(1)
      .max(1024)
      .regex(
        /^projects\/[A-Za-z0-9][A-Za-z0-9._~-]*\/androidApps\/[A-Za-z0-9][A-Za-z0-9._~-]*$/,
        "parent must match projects/{project_id}/androidApps/{app_id}"
      )
      .refine((value) => !value.includes(".."), "parent must not contain path traversal")
      .describe("The Android application to list delivery data for."),
    pageSize: z
      .number()
      .int()
      .min(1)
      .max(10_000)
      .optional()
      .describe("Maximum entries to return; values above 10,000 are capped server-side."),
    pageToken: z
      .string()
      .min(1)
      .optional()
      .describe("Page token from a previous ListAndroidDeliveryDataRequest call."),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response."),
    fields: z.string().optional().describe("Selector specifying which fields to include."),
    prettyPrint: z.boolean().optional().describe("Return response with indentation."),
    quotaUser: z.string().max(40).optional().describe("Quota identity for the request."),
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
export function createMcpTools(client: FcmDataClient): readonly McpTool[] {
  return [
    {
      name: "list_android_delivery_data",
      description:
        "List aggregate FCM delivery data (accepted message counts, delivery performance, message insight and outcome percentages) for an Android application, paged by pageSize/pageToken.",
      method: "GET",
      path: "/v1beta1/{parent}/deliveryData",
      operationId: "fcmdata.projects.androidApps.deliveryData.list",
      inputSchema: listDeliveryDataSchema,
      handler: (input) =>
        run(
          listDeliveryDataSchema,
          input,
          async (parsed): Promise<ListAndroidDeliveryDataResponse> =>
            client.listDeliveryData(parsed.parent, {
              pageSize: parsed.pageSize,
              pageToken: parsed.pageToken,
              alt: parsed.alt,
              fields: parsed.fields,
              prettyPrint: parsed.prettyPrint,
              quotaUser: parsed.quotaUser,
            })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: FcmDataClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new FcmDataClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new FcmDataClient());

export type { ClientOptions };
