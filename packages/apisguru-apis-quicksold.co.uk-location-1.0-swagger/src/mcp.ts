/**
 * Semantic MCP server for the Quicksold REST API (location service).
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { QuicksoldLocationClient, type ApiResponse, type ClientOptions } from "./client.js";

/** Path parameters for GET /v1/wgs84ToOsgb36/{latitude}/{longitude}. */
export const wgs84ToOsgb36Input = z
  .object({
    latitude: z
      .string()
      .min(1)
      .regex(/^-?\d+(?:\.\d+)?$/, "latitude must be a decimal number")
      .describe("WGS84 latitude in decimal degrees, for example 51.5074."),
    longitude: z
      .string()
      .min(1)
      .regex(/^-?\d+(?:\.\d+)?$/, "longitude must be a decimal number")
      .describe("WGS84 longitude in decimal degrees, for example -0.1278."),
  })
  .strict();

export type Wgs84ToOsgb36Input = z.infer<typeof wgs84ToOsgb36Input>;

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
export function createTools(client: QuicksoldLocationClient): readonly McpTool[] {
  return [
    {
      name: "wgs84_to_osgb36",
      description:
        "Convert a WGS84 latitude/longitude pair into an OSGB36 (British National Grid) reference.",
      method: "GET",
      path: "/v1/wgs84ToOsgb36/{latitude}/{longitude}",
      operationId: "wgs84ToOsgb36UsingGET",
      inputSchema: wgs84ToOsgb36Input,
      handler: async (input: unknown): Promise<ApiResponse> =>
        client.wgs84ToOsgb36(wgs84ToOsgb36Input.parse(input)),
    },
  ];
}

/** Default tool manifest using a client configured from the environment. */
export const MCP_TOOLS: readonly McpTool[] = createTools(new QuicksoldLocationClient());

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
  const tools = createTools(new QuicksoldLocationClient(options));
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
