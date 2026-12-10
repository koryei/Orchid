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

/** Semantic MCP server exposing every operation of the Twilio Fax API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-twilio.com-twilio_fax_v1-1.29.1-openapi";
const SERVER_VERSION = "1.29.1";

const faxSid = z
  .string()
  .length(34)
  .regex(/^FX[0-9a-fA-F]{32}$/, "FaxSid must match ^FX[0-9a-fA-F]{32}$")
  .describe("The Twilio fax SID, e.g. FX0123456789abcdef0123456789abcdef");

const mediaSid = z
  .string()
  .length(34)
  .regex(/^ME[0-9a-fA-F]{32}$/, "Sid must match ^ME[0-9a-fA-F]{32}$")
  .describe("The Twilio FaxMedia SID, e.g. ME0123456789abcdef0123456789abcdef");

const pageSize = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .optional()
  .describe("How many resources to return in each list page (default 50, maximum 1000)");

const listFaxesSchema = z
  .object({
    from: z.string().min(1).optional().describe("Only faxes sent from this E.164 phone number"),
    to: z.string().min(1).optional().describe("Only faxes sent to this E.164 phone number"),
    dateCreatedOnOrBefore: z
      .string()
      .min(1)
      .optional()
      .describe("Only faxes with date_created before or equal to this ISO 8601 instant"),
    dateCreatedAfter: z
      .string()
      .min(1)
      .optional()
      .describe("Only faxes with date_created later than this ISO 8601 instant"),
    pageSize,
  })
  .strict();

const listFaxMediaSchema = z
  .object({
    faxSid,
    pageSize,
  })
  .strict();

const deleteFaxMediaSchema = z
  .object({
    faxSid,
    sid: mediaSid,
  })
  .strict();

const fetchFaxMediaSchema = z
  .object({
    faxSid,
    sid: mediaSid,
  })
  .strict();

const deleteFaxSchema = z
  .object({
    sid: faxSid,
  })
  .strict();

const fetchFaxSchema = z
  .object({
    sid: faxSid,
  })
  .strict();

type ListFaxesInput = z.infer<typeof listFaxesSchema>;
type ListFaxMediaInput = z.infer<typeof listFaxMediaSchema>;
type DeleteFaxMediaInput = z.infer<typeof deleteFaxMediaSchema>;
type FetchFaxMediaInput = z.infer<typeof fetchFaxMediaSchema>;
type DeleteFaxInput = z.infer<typeof deleteFaxSchema>;
type FetchFaxInput = z.infer<typeof fetchFaxSchema>;

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
      name: "list_faxes",
      description:
        "List faxes from Twilio, optionally filtered by sender, recipient, creation window or page size (GET /v1/Faxes).",
      method: "GET",
      path: "/v1/Faxes",
      operationId: "ListFax",
      inputSchema: listFaxesSchema,
      handler: (input) =>
        run(listFaxesSchema, input, (parsed: ListFaxesInput) =>
          client.listFaxes({
            from: parsed.from,
            to: parsed.to,
            dateCreatedOnOrBefore: parsed.dateCreatedOnOrBefore,
            dateCreatedAfter: parsed.dateCreatedAfter,
            pageSize: parsed.pageSize,
          })
        ),
    },
    {
      name: "list_fax_media",
      description: "List every media instance attached to one fax (GET /v1/Faxes/{FaxSid}/Media).",
      method: "GET",
      path: "/v1/Faxes/{FaxSid}/Media",
      operationId: "ListFaxMedia",
      inputSchema: listFaxMediaSchema,
      handler: (input) =>
        run(listFaxMediaSchema, input, (parsed: ListFaxMediaInput) =>
          client.listFaxMedia({ faxSid: parsed.faxSid, pageSize: parsed.pageSize })
        ),
    },
    {
      name: "delete_fax_media",
      description: "Delete one media instance of a fax (DELETE /v1/Faxes/{FaxSid}/Media/{Sid}).",
      method: "DELETE",
      path: "/v1/Faxes/{FaxSid}/Media/{Sid}",
      operationId: "DeleteFaxMedia",
      inputSchema: deleteFaxMediaSchema,
      handler: (input) =>
        run(deleteFaxMediaSchema, input, async (parsed: DeleteFaxMediaInput): Promise<string> => {
          await client.deleteFaxMedia(parsed.faxSid, parsed.sid);
          return `Deleted fax media ${parsed.sid} of fax ${parsed.faxSid}`;
        }),
    },
    {
      name: "fetch_fax_media",
      description: "Fetch one media instance of a fax (GET /v1/Faxes/{FaxSid}/Media/{Sid}).",
      method: "GET",
      path: "/v1/Faxes/{FaxSid}/Media/{Sid}",
      operationId: "FetchFaxMedia",
      inputSchema: fetchFaxMediaSchema,
      handler: (input) =>
        run(fetchFaxMediaSchema, input, (parsed: FetchFaxMediaInput) =>
          client.fetchFaxMedia(parsed.faxSid, parsed.sid)
        ),
    },
    {
      name: "delete_fax",
      description: "Delete a fax and all of its media (DELETE /v1/Faxes/{Sid}).",
      method: "DELETE",
      path: "/v1/Faxes/{Sid}",
      operationId: "DeleteFax",
      inputSchema: deleteFaxSchema,
      handler: (input) =>
        run(deleteFaxSchema, input, async (parsed: DeleteFaxInput): Promise<string> => {
          await client.deleteFax(parsed.sid);
          return `Deleted fax ${parsed.sid}`;
        }),
    },
    {
      name: "fetch_fax",
      description: "Fetch one fax by SID (GET /v1/Faxes/{Sid}).",
      method: "GET",
      path: "/v1/Faxes/{Sid}",
      operationId: "FetchFax",
      inputSchema: fetchFaxSchema,
      handler: (input) => run(fetchFaxSchema, input, (parsed: FetchFaxInput) => client.fetchFax(parsed.sid)),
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
