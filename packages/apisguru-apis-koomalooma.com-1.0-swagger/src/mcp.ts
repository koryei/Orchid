import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Commitment,
  type CommitmentRequest,
  type User,
  type UserRequest,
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

/** Semantic MCP server exposing every operation of the koomalooma Partner API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-koomalooma.com-1.0-swagger";
const SERVER_VERSION = "1.0";

const createUserSchema = z
  .object({
    partner_id: z
      .string()
      .min(1)
      .describe("Your partner_id; you can use the value of the data-partner-id parameter"),
    partner_user_id: z
      .string()
      .min(1)
      .describe("Unique string identifying your customer; always reuse it for the same customer"),
    user_session_id: z
      .string()
      .min(1)
      .describe("Unique string identifying the current user session (%%sessionId%% of koomalooma javascript)"),
  })
  .strict();

const createCommitmentSchema = z
  .object({
    user_id: z.string().min(1).describe("user_id of the user receiving the points"),
    campaign_id: z.string().min(1).describe("Campaign the commitment belongs to"),
    transaction_value: z.string().min(1).describe("Monetary value of the transaction"),
    promotion_goal_description: z.string().min(1).describe("Human readable promotion goal description"),
    promotion_goal_category: z.string().min(1).describe("Promotion goal category"),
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
      name: "create_user",
      description:
        "Create a koomalooma user from your partner_id, a stable partner_user_id and the current user_session_id (POST /users).",
      method: "POST",
      path: "/users",
      operationId: "post_users",
      inputSchema: createUserSchema,
      handler: (input) =>
        run(createUserSchema, input, async (parsed): Promise<User> => {
          const body: UserRequest = {
            partner_id: parsed.partner_id,
            partner_user_id: parsed.partner_user_id,
            user_session_id: parsed.user_session_id,
          };
          return client.createUser(body);
        }),
    },
    {
      name: "assign_points",
      description:
        "Assign loyalty points to an existing user for a campaign transaction (POST /users/{user_id}/commitments).",
      method: "POST",
      path: "/users/{user_id}/commitments",
      operationId: "post_users_user_id_commitments",
      inputSchema: createCommitmentSchema,
      handler: (input) =>
        run(createCommitmentSchema, input, async (parsed): Promise<Commitment> => {
          const body: CommitmentRequest = {
            campaign_id: parsed.campaign_id,
            transaction_value: parsed.transaction_value,
            promotion_goal_description: parsed.promotion_goal_description,
            promotion_goal_category: parsed.promotion_goal_category,
          };
          return client.createCommitment(parsed.user_id, body);
        }),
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
