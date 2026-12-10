import { z } from "zod";
import { ApiError, OrchidClient, type DkimKeys, type DkimStatus } from "./client";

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

/** Semantic MCP server exposing every operation of the Message Center API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-vtex.local-message-center-api-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const emailProviderSchema = z
  .string()
  .min(3)
  .max(320)
  .regex(/^[^@\s]+@[^@\s]+\.[^@\s]+$/, "must be a valid e-mail address")
  .describe("E-mail address of the sender configured in the VTEX mail servers, e.g. help@valdie.co");

const createDkimInputSchema = z.object({ emailProvider: emailProviderSchema }).strict();

const DKIM_STATUSES: readonly DkimStatus[] = ["emailNotFound", "emailNotVerified", "created"];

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

/** Summarise a DKIM payload into a stable, human-readable MCP text block. */
export function summarizeDkimKeys(keys: DkimKeys): string {
  const records = keys.dkimKeys ?? [];
  const known = DKIM_STATUSES.includes(keys.status) ? keys.status : "emailNotFound";
  return JSON.stringify({ status: known, recordCount: records.length, dkimKeys: records });
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "create_dkim_keys",
      description:
        "Create DKIM keys for a sender that was already set up in the VTEX mail servers and return the CNAME records to publish (POST /api/mail-service/pvt/providers/{EmailProvider}/dkim).",
      method: "POST",
      path: "/api/mail-service/pvt/providers/{EmailProvider}/dkim",
      operationId: "createDKIM",
      inputSchema: createDkimInputSchema,
      handler: (input) =>
        run(createDkimInputSchema, input, async (parsed): Promise<string> =>
          summarizeDkimKeys(await client.createDKIM({ emailProvider: parsed.emailProvider }))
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

export type { DkimKeys, DkimStatus };
