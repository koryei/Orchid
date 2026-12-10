/**
 * Semantic MCP server for the Tafqit API.
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { TafqitClient, type ClientOptions, type ConvertRequest } from "./client.js";

/** Input schema for POST /convert. */
export const convertInput = z
  .object({
    the_number: z
      .string()
      .min(1)
      .describe("The number to spell out in Arabic. Decimals are supported by most units, e.g. 2519.50."),
    unit: z
      .string()
      .min(1)
      .optional()
      .describe("The counted subject, such as a currency (ريال سعودي) or a size unit (متر مربع)."),
    hundreds_form: z
      .string()
      .min(1)
      .optional()
      .describe("Either مائة or مئة; both are valid Arabic. Defaults to مائة when omitted."),
  })
  .strict();

export type ConvertInput = z.infer<typeof convertInput>;

/** A single MCP tool definition bound to one OpenAPI operation. */
export interface McpTool<TInput = unknown, TOutput = unknown> {
  readonly name: string;
  readonly description: string;
  /** HTTP method of the underlying OpenAPI operation. */
  readonly method: string;
  /** Path template of the underlying OpenAPI operation. */
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  /** Validates the arguments and executes the operation against the SDK client. */
  readonly handler: (input: unknown) => Promise<TOutput>;
}

/** Build the MCP tool manifest bound to one SDK client. */
export function createTools(client: TafqitClient): readonly McpTool[] {
  return [
    {
      name: "tafqit_convert",
      description:
        "Convert a number into its written Arabic text representation, honoring grammatical gender and the given unit.",
      method: "POST",
      path: "/convert",
      operationId: "convert",
      inputSchema: convertInput,
      handler: async (input: unknown): Promise<string> => {
        const parsed = convertInput.parse(input);
        const request: ConvertRequest = {
          the_number: parsed.the_number,
          unit: parsed.unit,
          hundreds_form: parsed.hundreds_form,
        };
        return client.convert(request);
      },
    },
  ];
}

/** Default tool manifest using a client configured from the environment. */
export const MCP_TOOLS: readonly McpTool[] = createTools(new TafqitClient());

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** A minimal MCP server facade bound to one SDK client. */
export interface McpServer {
  readonly tools: readonly McpTool[];
  callTool(name: string, args: unknown): Promise<unknown>;
}

/** Create an MCP server bound to a client built from the given options. */
export function createMcpServer(options: ClientOptions = {}): McpServer {
  const tools = createTools(new TafqitClient(options));
  return {
    tools,
    callTool: async (name: string, args: unknown): Promise<unknown> => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        throw new Error(`Unknown MCP tool: ${name}`);
      }
      return tool.handler(args);
    },
  };
}
