import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Groundhog,
  type GroundhogResponse,
  type GroundhogsResponse,
  type Prediction,
  type PredictionsResponse,
  type RootResponse,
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

/** Semantic MCP server exposing every operation of the Groundhog Day API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-groundhog-day.com-1.2.1-openapi";
const SERVER_VERSION = "1.2.1";

const slugSchema = z
  .string()
  .min(1)
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "must be a kebab-case slug, e.g. lucy-the-lobster")
  .describe("Groundhog name in kebab-case, e.g. punxsutawney-phil");

const countrySchema = z
  .string()
  .min(1)
  .optional()
  .describe("Filter groundhogs by country of origin (USA or Canada)");

const isGroundhogSchema = z
  .enum(["1", "0", "true", "false"])
  .optional()
  .describe("Filter by type: 1/true for actual groundhogs, 0/false for other prognosticators");

const yearSchema = z
  .number()
  .int()
  .min(1886)
  .optional()
  .describe("A calendar year (1886 or later)");

const rootInputSchema = z.object({}).strict();

const groundhogsInputSchema = z
  .object({ country: countrySchema, isGroundhog: isGroundhogSchema })
  .strict();

const groundhogInputSchema = z.object({ slug: slugSchema }).strict();

const predictionsInputSchema = z.object({ year: yearSchema }).strict();

const specInputSchema = z.object({}).strict();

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
      name: "api_root",
      description:
        "Return the welcome message and hypermedia links of the Groundhog Day API entry point (GET /api/v1).",
      method: "GET",
      path: "/api/v1",
      operationId: "root",
      inputSchema: rootInputSchema,
      handler: (input) =>
        run(rootInputSchema, input, async (): Promise<RootResponse> => client.getRoot()),
    },
    {
      name: "list_groundhogs",
      description:
        "List all prognosticating animals with their known predictions, optionally filtered by country or groundhog type (GET /api/v1/groundhogs).",
      method: "GET",
      path: "/api/v1/groundhogs",
      operationId: "groundhogs",
      inputSchema: groundhogsInputSchema,
      handler: (input) =>
        run(groundhogsInputSchema, input, async (parsed): Promise<GroundhogsResponse> =>
          client.listGroundhogs({ country: parsed.country, isGroundhog: parsed.isGroundhog })
        ),
    },
    {
      name: "get_groundhog",
      description:
        "Return one prognosticating animal and its known predictions by kebab-case slug (GET /api/v1/groundhogs/{slug}).",
      method: "GET",
      path: "/api/v1/groundhogs/{slug}",
      operationId: "groundhog",
      inputSchema: groundhogInputSchema,
      handler: (input) =>
        run(groundhogInputSchema, input, async (parsed): Promise<GroundhogResponse> =>
          client.getGroundhog(parsed.slug)
        ),
    },
    {
      name: "list_predictions",
      description:
        "Return every prediction made in a given calendar year, joined with its groundhog (GET /api/v1/predictions).",
      method: "GET",
      path: "/api/v1/predictions",
      operationId: "predictions",
      inputSchema: predictionsInputSchema,
      handler: (input) =>
        run(predictionsInputSchema, input, async (parsed): Promise<PredictionsResponse> =>
          client.listPredictions({ year: parsed.year })
        ),
    },
    {
      name: "get_api_spec",
      description:
        "Fetch the OpenAPI schema of the Groundhog Day API as a YAML document (GET /api/v1/spec).",
      method: "GET",
      path: "/api/v1/spec",
      operationId: "spec",
      inputSchema: specInputSchema,
      handler: (input) => run(specInputSchema, input, async (): Promise<string> => client.getSpec()),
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

export type { Groundhog, GroundhogsResponse, GroundhogResponse, Prediction, PredictionsResponse, RootResponse };
