/**
 * Semantic MCP server for the Go-UPC Barcode-Lookup API.
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { GoUpcClient, type ClientOptions, type ProductInfo } from "./client.js";

/** Input for GET /code/{code}. */
export const getProductInfoInput = z
  .object({
    code: z
      .string()
      .min(1)
      .regex(/^[0-9]{6,14}$/, "code must be a 6-14 digit UPC, EAN, or ISBN barcode number")
      .describe("The UPC, EAN, or ISBN barcode number to look up."),
    key: z.string().min(1).optional().describe("API key sent as the key query parameter."),
  })
  .strict();

export type GetProductInfoInput = z.infer<typeof getProductInfoInput>;

/** A single MCP tool definition. */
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
export function createTools(client: GoUpcClient): readonly McpTool[] {
  return [
    {
      name: "get_product_info",
      description:
        "Retrieve product info (name, brand, description, image, category, specs) for a UPC, EAN, or ISBN barcode number.",
      method: "GET",
      path: "/code/{code}",
      operationId: "getProductInfo",
      inputSchema: getProductInfoInput,
      handler: async (input: unknown): Promise<ProductInfo> =>
        client.getProductInfo(getProductInfoInput.parse(input)),
    },
  ];
}

/** Default tool manifest using a client configured from the environment. */
export const MCP_TOOLS: readonly McpTool[] = createTools(new GoUpcClient());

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
  const tools = createTools(new GoUpcClient(options));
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
