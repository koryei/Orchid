import { z } from "zod";
import {
  ApiError,
  IbanApiClient,
  type BalanceResponse,
  type IbanResult,
  type IbanResultBasic,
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

/** Semantic MCP server exposing every operation of IBANAPI. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-ibanapi.com-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const ibanSchema = z
  .string()
  .min(4)
  .max(34)
  .regex(/^[A-Za-z]{2}[0-9A-Za-z]+$/, "IBAN must start with a 2-letter country code")
  .describe("The IBAN to validate, e.g. EE382200221020145685");

const balanceInputSchema = z.object({}).strict();

const validateInputSchema = z.object({ iban: ibanSchema }).strict();

const validateBasicInputSchema = z.object({ iban: ibanSchema }).strict();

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
export function createMcpTools(client: IbanApiClient): readonly McpTool[] {
  return [
    {
      name: "get_balance",
      description:
        "Read the IBANAPI account balance and package expiry date (GET /balance).",
      method: "GET",
      path: "/balance",
      operationId: "getBalance",
      inputSchema: balanceInputSchema,
      handler: (input) =>
        run(balanceInputSchema, input, async (): Promise<BalanceResponse> => client.getBalance()),
    },
    {
      name: "validate_iban",
      description:
        "Validate an IBAN and return country, bank, BBAN, SEPA and currency details (GET /validate).",
      method: "GET",
      path: "/validate",
      operationId: "validateIBAN",
      inputSchema: validateInputSchema,
      handler: (input) =>
        run(validateInputSchema, input, async (parsed): Promise<IbanResult> =>
          client.validateIban(parsed.iban)
        ),
    },
    {
      name: "validate_iban_basic",
      description:
        "Validate an IBAN and return the basic country, BBAN, SEPA and currency details (GET /validate-basic).",
      method: "GET",
      path: "/validate-basic",
      operationId: "validateIBANBasic",
      inputSchema: validateBasicInputSchema,
      handler: (input) =>
        run(validateBasicInputSchema, input, async (parsed): Promise<IbanResultBasic> =>
          client.validateIbanBasic(parsed.iban)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: IbanApiClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new IbanApiClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new IbanApiClient());

export type { BalanceResponse, IbanResult, IbanResultBasic };
