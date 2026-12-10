import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type TroubleshootIamPolicyResponse,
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

/** Semantic MCP server exposing every operation of the Policy Troubleshooter API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-policytroubleshooter-v1beta-openapi";
const SERVER_VERSION = "0.0.1";

const accessTupleSchema = z
  .object({
    fullResourceName: z
      .string()
      .min(1)
      .optional()
      .describe(
        "Required. Full resource name identifying the resource, e.g. //compute.googleapis.com/projects/my-project/zones/us-central1-a/instances/my-instance"
      ),
    permission: z
      .string()
      .min(1)
      .optional()
      .describe("Required. The IAM permission to check, e.g. compute.instances.get"),
    principal: z
      .string()
      .min(1)
      .optional()
      .describe(
        "Required. The member whose access is checked: a Google Account email or a service account email"
      ),
  })
  .strict();

const troubleshootSchema = z
  .object({
    body: z
      .object({ accessTuple: accessTupleSchema.optional() })
      .strict()
      .optional()
      .describe("Request body containing the access tuple to troubleshoot"),
    accessToken: z.string().min(1).optional().describe("OAuth access token (access_token)"),
    key: z.string().min(1).optional().describe("API key (key)"),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
    callback: z.string().optional().describe("JSONP callback name"),
    fields: z.string().optional().describe("Selector for partial response fields"),
    oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user"),
    prettyPrint: z.boolean().optional().describe("Return response with indentation"),
    quotaUser: z.string().max(40).optional().describe("Quota identifier for the request"),
    uploadType: z.string().optional().describe("Legacy upload protocol for media"),
    upload_protocol: z.string().optional().describe("Upload protocol for media"),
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
      name: "policytroubleshooter_iam_troubleshoot",
      description:
        "Checks whether a member has a specific permission for a specific resource, and explains why the member does or does not have that permission (POST /v1beta/iam:troubleshoot).",
      method: "POST",
      path: "/v1beta/iam:troubleshoot",
      operationId: "policytroubleshooter.iam.troubleshoot",
      inputSchema: troubleshootSchema,
      handler: (input) =>
        run(
          troubleshootSchema,
          input,
          async (parsed): Promise<TroubleshootIamPolicyResponse> =>
            client.troubleshootIamPolicy({
              body: parsed.body,
              access_token: parsed.accessToken,
              key: parsed.key,
              alt: parsed.alt,
              callback: parsed.callback,
              fields: parsed.fields,
              oauth_token: parsed.oauth_token,
              prettyPrint: parsed.prettyPrint,
              quotaUser: parsed.quotaUser,
              uploadType: parsed.uploadType,
              upload_protocol: parsed.upload_protocol,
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
