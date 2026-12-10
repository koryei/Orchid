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

const SERVER_NAME = "apisguru-apis-googleapis.com-policytroubleshooter-v1-openapi";
const SERVER_VERSION = "0.0.1";

const accessTupleSchema = z
  .object({
    fullResourceName: z
      .string()
      .min(1)
      .optional()
      .describe(
        "Full resource name of the resource, e.g. //compute.googleapis.com/projects/my-project/zones/us-central1-a/instances/my-instance"
      ),
    permission: z
      .string()
      .min(1)
      .optional()
      .describe("IAM permission to check, e.g. storage.objects.get"),
    principal: z
      .string()
      .min(1)
      .optional()
      .describe("Principal whose access is checked, e.g. alice@example.com or a service account email"),
  })
  .strict();

const troubleshootSchema = z
  .object({
    accessTuple: accessTupleSchema
      .optional()
      .describe("Principal, resource and permission to check."),
    xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
    accessToken: z.string().min(1).optional().describe("OAuth access token overriding the client token."),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response."),
    callback: z.string().min(1).optional().describe("JSONP callback name."),
    fields: z.string().min(1).optional().describe("Selector specifying which fields to include."),
    key: z.string().min(1).optional().describe("API key overriding the client key."),
    oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
    prettyPrint: z.boolean().optional().describe("Return the response with indentation and line breaks."),
    quotaUser: z.string().max(40).optional().describe("Arbitrary string used for quota purposes."),
    uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media."),
    uploadProtocol: z.string().min(1).optional().describe("Upload protocol for media, e.g. raw or multipart."),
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
      name: "iam_troubleshoot",
      description:
        "Check whether a principal has a specific IAM permission for a resource and explain why, from POST /v1/iam:troubleshoot.",
      method: "POST",
      path: "/v1/iam:troubleshoot",
      operationId: "policytroubleshooter.iam.troubleshoot",
      inputSchema: troubleshootSchema,
      handler: (input) =>
        run(
          troubleshootSchema,
          input,
          async (parsed): Promise<TroubleshootIamPolicyResponse> =>
            client.troubleshootIamPolicy(
              { accessTuple: parsed.accessTuple },
              {
                xgafv: parsed.xgafv,
                accessToken: parsed.accessToken,
                alt: parsed.alt,
                callback: parsed.callback,
                fields: parsed.fields,
                key: parsed.key,
                oauthToken: parsed.oauthToken,
                prettyPrint: parsed.prettyPrint,
                quotaUser: parsed.quotaUser,
                uploadType: parsed.uploadType,
                uploadProtocol: parsed.uploadProtocol,
              }
            )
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
