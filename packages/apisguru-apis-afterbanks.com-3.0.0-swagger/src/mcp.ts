import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BankProduct,
  type ClientOptions,
  type Form,
  type LicenseInfo,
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

/** Semantic MCP server exposing every operation of the Afterbanks API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-afterbanks.com-3.0.0-swagger";
const SERVER_VERSION = "3.0.0";

const formsSchema = z
  .object({
    countryCode: z
      .string()
      .length(2)
      .optional()
      .describe("ISO 3166-1 alpha-2 country code, e.g. ES for Spain. Omit for every country."),
  })
  .strict();

const meSchema = z
  .object({
    servicekey: z
      .string()
      .min(1)
      .optional()
      .describe("Licence identifying the client; falls back to the MCP server client key"),
  })
  .strict();

const serviceV3Schema = z
  .object({
    servicekey: z
      .string()
      .min(1)
      .optional()
      .describe("Licence identifying the client; falls back to the MCP server client key"),
    service: z.string().min(1).describe("Unique bank identifier from GET /forms"),
    documentType: z
      .number()
      .int()
      .min(0)
      .max(4)
      .optional()
      .describe("Document type index of the bank login form, from 0 to 4"),
    user: z.string().min(1).describe("Bank user name"),
    pass: z.string().min(1).describe("Bank password"),
    pass2: z.string().min(1).optional().describe("Second bank password when the bank requires it"),
    products: z
      .string()
      .optional()
      .describe("Comma separated product names; empty on the first call"),
    startdate: z
      .string()
      .regex(/^\d{2}-\d{2}-\d{4}$/)
      .describe("Start date of the movements in dd-mm-aaaa format"),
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
      name: "list_bank_forms",
      description:
        "List every supported bank with the login form fields needed to render it (GET /forms), optionally filtered by ISO country code.",
      method: "GET",
      path: "/forms",
      operationId: "get_forms",
      inputSchema: formsSchema,
      handler: (input) =>
        run(formsSchema, input, async (parsed): Promise<Form[]> =>
          client.getForms({ countryCode: parsed.countryCode })
        ),
    },
    {
      name: "get_license_usage",
      description:
        "Return licence usage information such as remaining calls and renewal date (POST /me).",
      method: "POST",
      path: "/me",
      operationId: "post_me",
      inputSchema: meSchema,
      handler: (input) =>
        run(meSchema, input, async (parsed): Promise<LicenseInfo> =>
          client.postMe({ servicekey: parsed.servicekey })
        ),
    },
    {
      name: "get_bank_position_and_movements",
      description:
        "Return the bank products and their movements from a start date to today (POST /serviceV3).",
      method: "POST",
      path: "/serviceV3",
      operationId: "post_serviceV3",
      inputSchema: serviceV3Schema,
      handler: (input) =>
        run(serviceV3Schema, input, async (parsed): Promise<BankProduct[]> =>
          client.postServiceV3({
            servicekey: parsed.servicekey,
            service: parsed.service,
            documentType: parsed.documentType,
            user: parsed.user,
            pass: parsed.pass,
            pass2: parsed.pass2,
            products: parsed.products,
            startdate: parsed.startdate,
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
