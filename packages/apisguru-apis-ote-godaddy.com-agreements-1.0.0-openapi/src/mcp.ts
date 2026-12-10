import { z } from "zod";
import { AgreementsClient, ApiError, type LegalAgreement } from "./client";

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

/** Semantic MCP server exposing every operation of the Agreements API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-ote-godaddy.com-agreements-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

/** Strict input schema of `GET /v1/agreements`. */
export const getAgreementsSchema = z
  .object({
    keys: z
      .array(z.string().min(1).max(256).describe("Agreement key, for example privacy_agreement"))
      .min(1)
      .max(100)
      .describe("Keys for the agreements whose details are to be retrieved"),
    privateLabelId: z
      .number()
      .int()
      .describe("PrivateLabelId to operate as, if different from the JWT identity")
      .optional(),
    marketId: z
      .string()
      .regex(/^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/, "marketId must be a BCP-47 tag such as en-US")
      .describe("Unique identifier of the market used to retrieve and translate legal agreements")
      .optional(),
  })
  .strict();

/** Parsed input of the agreements tool. */
export type GetAgreementsInput = z.infer<typeof getAgreementsSchema>;

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
  }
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data as z.infer<Schema>));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: AgreementsClient): readonly McpTool[] {
  return [
    {
      name: "get_agreements",
      description:
        "Retrieve the full text of one or more GoDaddy legal agreements (terms of service, privacy policy and so on) by agreement key, optionally for a specific market or reseller private label (GET /v1/agreements).",
      method: "GET",
      path: "/v1/agreements",
      operationId: "get",
      inputSchema: getAgreementsSchema,
      handler: (input) =>
        run(
          getAgreementsSchema,
          input,
          async (parsed): Promise<LegalAgreement[]> =>
            client.getAgreements({
              keys: parsed.keys,
              ...(parsed.privateLabelId !== undefined ? { privateLabelId: parsed.privateLabelId } : {}),
              ...(parsed.marketId !== undefined ? { marketId: parsed.marketId } : {}),
            })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AgreementsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AgreementsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AgreementsClient());
