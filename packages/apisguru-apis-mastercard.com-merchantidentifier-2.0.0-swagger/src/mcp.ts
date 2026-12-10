import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ErrorResponse,
  type MerchantIds,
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

/** Semantic MCP server exposing every operation of the Merchant Identifier API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-mastercard.com-merchantidentifier-2.0.0-swagger";
const SERVER_VERSION = "2.0.0";

const merchantIdsSchema = z
  .object({
    merchant_id: z
      .string()
      .min(1)
      .optional()
      .describe(
        "Merchant name as provided by the issuer on a cardholder statement, with all spaces removed, e.g. DOLIUMPTYLTDWELSHPOOLWA"
      ),
    type: z
      .enum(["ExactMatch", "FuzzyMatch"])
      .optional()
      .describe(
        "Search strategy: ExactMatch returns the single best merchant or nothing; FuzzyMatch returns 0-20 similar merchants. Defaults to ExactMatch."
      ),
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

/** Extract the structured error payload from an API failure, when present. */
export function readErrorResponse(body: unknown): ErrorResponse | undefined {
  if (body && typeof body === "object" && "errors" in body) {
    return body as ErrorResponse;
  }
  return undefined;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_merchant_identifiers",
      description:
        "Returns merchant descriptor and locator information (DBA name, MCC, address, country, sales channels) for the criteria supplied, from GET /merchant-ids.",
      method: "GET",
      path: "/merchant-ids",
      operationId: "GetMerchantIdentifiers",
      inputSchema: merchantIdsSchema,
      handler: (input) =>
        run(merchantIdsSchema, input, async (parsed): Promise<MerchantIds> =>
          client.getMerchantIdentifiers({ merchantId: parsed.merchant_id, type: parsed.type })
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
