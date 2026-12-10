import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Chrome Verified Access API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-verifiedaccess-v1-openapi";
const SERVER_VERSION = "0.0.1";

const signedDataSchema = z
  .object({
    data: z.string().optional().describe("The data to be signed (base64 byte string)"),
    signature: z.string().optional().describe("The signature of the data field (base64 byte string)"),
  })
  .strict();

const commonFields = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().min(1).optional().describe("JSONP callback"),
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include"),
  key: z.string().min(1).optional().describe("API key"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks"),
  quotaUser: z.string().max(40).optional().describe("Quota user string, at most 40 characters"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol for media"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media"),
};

const createChallengeSchema = z
  .object({
    ...commonFields,
    body: z
      .object({})
      .strict()
      .optional()
      .describe("Request body for the CreateChallenge call (an empty message)"),
  })
  .strict();

const verifyChallengeSchema = z
  .object({
    ...commonFields,
    body: z
      .object({
        challengeResponse: signedDataSchema
          .optional()
          .describe("The generated response to the challenge"),
        expectedIdentity: z
          .string()
          .optional()
          .describe("Expected identity of the device or user associated with the key"),
      })
      .strict()
      .describe("The signed challenge response to verify"),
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

function commonParams(parsed: z.infer<typeof createChallengeSchema> | z.infer<typeof verifyChallengeSchema>) {
  return {
    xgafv: parsed.xgafv,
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
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "verifiedaccess_challenge_create",
      description:
        "CreateChallenge API: generate a fresh signed challenge for the calling device via POST /v1/challenge.",
      method: "POST",
      path: "/v1/challenge",
      operationId: "verifiedaccess.challenge.create",
      inputSchema: createChallengeSchema,
      handler: (input) =>
        run(createChallengeSchema, input, async (parsed) =>
          client.createChallenge({ ...commonParams(parsed), body: parsed.body })
        ),
    },
    {
      name: "verifiedaccess_challenge_verify",
      description:
        "VerifyChallengeResponse API: verify a signed challenge response and read the attested device identity via POST /v1/challenge:verify.",
      method: "POST",
      path: "/v1/challenge:verify",
      operationId: "verifiedaccess.challenge.verify",
      inputSchema: verifyChallengeSchema,
      handler: (input) =>
        run(verifyChallengeSchema, input, async (parsed) =>
          client.verifyChallengeResponse({ ...commonParams(parsed), body: parsed.body })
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
