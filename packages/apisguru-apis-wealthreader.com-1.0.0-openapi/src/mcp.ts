import { z } from "zod";
import {
  ApiError,
  WealthReaderClient,
  type Entity,
  type EntityData,
  type ErrorCode,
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

/** Semantic MCP server exposing every operation of the Wealth Reader API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-wealthreader.com-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const entitiesInputSchema = z.object({}).strict();

const errorCodesInputSchema = z
  .object({
    lang: z
      .enum(["es", "en"])
      .optional()
      .describe("Language of the error catalogue response (default es)"),
  })
  .strict();

const loginInputSchema = z
  .object({
    apiKey: z.string().min(1).optional().describe("Client identifier in the service (api_key)"),
    code: z
      .string()
      .min(1)
      .optional()
      .describe("Institution code as returned by GET /entities, e.g. bancamarch"),
    user: z
      .string()
      .min(1)
      .optional()
      .describe("End-user identifier. Mock users: MOCKDATA, MOCKOTP, MOCKLOGINKO"),
    password: z.string().min(1).optional().describe("End-user password"),
    secondPassword: z.string().min(1).optional().describe("Second password when the entity requires it"),
    documentType: z
      .enum(["NIF", "Pasaporte", "Tarjeta de residencia"])
      .optional()
      .describe("Document type when the entity requires it"),
    contractCode: z
      .string()
      .min(1)
      .optional()
      .describe("Contract identifier when the user can access more than one contract"),
    token: z
      .string()
      .min(1)
      .optional()
      .describe("Custodied credential token obtained from a previous tokenize=true call"),
    tokenize: z
      .boolean()
      .optional()
      .describe("Ask Wealth Reader to custody the credentials and return a token"),
    otp: z
      .string()
      .min(1)
      .optional()
      .describe("One-time password for the second request of a two-factor OTP login"),
    session: z
      .string()
      .min(1)
      .optional()
      .describe("SESSION value returned by the first request of a two-factor login"),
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
export function createMcpTools(client: WealthReaderClient): readonly McpTool[] {
  return [
    {
      name: "list_entities",
      description:
        "List the supported financial institutions with the inputs required to render each login form (GET /entities).",
      method: "GET",
      path: "/entities",
      operationId: "get_entities",
      inputSchema: entitiesInputSchema,
      handler: (input) =>
        run(entitiesInputSchema, input, async (): Promise<Entity[]> => client.getEntities()),
    },
    {
      name: "fetch_entity_data",
      description:
        "Log in to an institution and return the user's financial assets (accounts, cards, portfolios, properties) with their composition (POST /entities).",
      method: "POST",
      path: "/entities",
      operationId: "post_entities",
      inputSchema: loginInputSchema,
      handler: (input) =>
        run(loginInputSchema, input, async (parsed): Promise<EntityData> =>
          client.postEntities({
            apiKey: parsed.apiKey,
            code: parsed.code,
            user: parsed.user,
            password: parsed.password,
            secondPassword: parsed.secondPassword,
            documentType: parsed.documentType,
            contractCode: parsed.contractCode,
            token: parsed.token,
            tokenize: parsed.tokenize,
            otp: parsed.otp,
            session: parsed.session,
          })
        ),
    },
    {
      name: "list_error_codes",
      description:
        "List every API error code with its description, possible reasons and how to proceed (GET /error-codes).",
      method: "GET",
      path: "/error-codes",
      operationId: "get_error_codes",
      inputSchema: errorCodesInputSchema,
      handler: (input) =>
        run(errorCodesInputSchema, input, async (parsed): Promise<ErrorCode[]> =>
          client.getErrorCodes({ lang: parsed.lang })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: WealthReaderClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new WealthReaderClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new WealthReaderClient());

export type { Entity, EntityData, ErrorCode };
