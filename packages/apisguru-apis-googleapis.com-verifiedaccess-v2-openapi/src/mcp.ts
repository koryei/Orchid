import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Challenge,
  type ClientOptions,
  type StandardQuery,
  type VerifyChallengeResponseResult,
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

/** Semantic MCP server exposing every operation of the Chrome Verified Access API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-verifiedaccess-v2-openapi";
const SERVER_VERSION = "v2";

const standardShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format, sent as $.xgafv"),
  accessToken: z.string().optional().describe("OAuth access token query parameter"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().optional().describe("JSONP callback name"),
  fields: z.string().optional().describe("Selector for fields to include in a partial response"),
  key: z.string().optional().describe("API key identifying the project"),
  oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation"),
  quotaUser: z.string().max(40).optional().describe("Arbitrary quota identifier, at most 40 characters"),
  uploadProtocol: z.string().optional().describe("Upload protocol for media, e.g. raw or multipart"),
  uploadType: z.string().optional().describe("Legacy upload protocol for media, e.g. media or multipart"),
  timeoutMs: z
    .number()
    .int()
    .positive()
    .max(120_000)
    .optional()
    .describe("Per-call request timeout in milliseconds"),
};

function splitStandard(parsed: {
  xgafv?: "1" | "2";
  accessToken?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
}): StandardQuery {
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

const generateChallengeSchema = z
  .object({
    ...standardShape,
  })
  .strict();

const verifyChallengeSchema = z
  .object({
    challengeResponse: z
      .string()
      .min(1)
      .describe("Required. Base64 encoded SignedData answering the generated challenge"),
    expectedIdentity: z
      .string()
      .optional()
      .describe("Optional. Expected identity of the device or user, e.g. enrolled domain or user email"),
    ...standardShape,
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
      name: "generate_challenge",
      description:
        "Generate a fresh Verified Access challenge for a Chrome device or profile via POST /v2/challenge:generate. The returned challenge is base64 signed data that the browser answers and submits back to verify_challenge. Requires the https://www.googleapis.com/auth/verifiedaccess OAuth scope.",
      method: "POST",
      path: "/v2/challenge:generate",
      operationId: "verifiedaccess.challenge.generate",
      inputSchema: generateChallengeSchema,
      handler: (input) =>
        run(generateChallengeSchema, input, async (parsed): Promise<Challenge> =>
          client.generateChallenge(
            {},
            splitStandard(parsed),
            parsed.timeoutMs === undefined ? {} : { timeoutMs: parsed.timeoutMs }
          )
        ),
    },
    {
      name: "verify_challenge",
      description:
        "Verify a challenge response produced by Chrome via POST /v2/challenge:verify. Returns the attested device and profile identifiers, key trust levels, customer ids and the reported device signals. Optionally pass expectedIdentity to require that the response matches an enrolled domain or user email.",
      method: "POST",
      path: "/v2/challenge:verify",
      operationId: "verifiedaccess.challenge.verify",
      inputSchema: verifyChallengeSchema,
      handler: (input) =>
        run(verifyChallengeSchema, input, async (parsed): Promise<VerifyChallengeResponseResult> =>
          client.verifyChallenge(
            {
              challengeResponse: parsed.challengeResponse,
              expectedIdentity: parsed.expectedIdentity,
            },
            splitStandard(parsed),
            parsed.timeoutMs === undefined ? {} : { timeoutMs: parsed.timeoutMs }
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
