import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type Pack, type PackResponse } from "./client";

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

/** Semantic MCP server exposing every operation of the paccurate.io API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-paccurate.io-0.1.1-swagger";
const SERVER_VERSION = "0.1.1";

const pointSchema = z
  .object({
    x: z.number().optional().describe("x coordinate, used as height"),
    y: z.number().optional().describe("y coordinate, used as width"),
    z: z.number().optional().describe("z coordinate, used as length"),
  })
  .strict();

const rateTableSchema = z
  .object({
    basePrice: z.number().optional(),
    carrier: z.string().optional(),
    dimFactor: z.number().optional(),
    priceIncreaseRate: z.number().optional(),
    rates: z.array(z.number()).optional(),
    service: z.string().optional(),
    weights: z.array(z.number()).optional(),
    zone: z.string().optional(),
  })
  .passthrough();

const boxPropertiesSchema = z
  .object({
    dimensions: pointSchema.optional(),
    name: z.string().optional(),
    price: z.number().min(0).optional(),
    rateTable: rateTableSchema.optional(),
    weightMax: z.number().min(0).optional(),
    weightTare: z.number().min(0).optional(),
  })
  .passthrough();

const itemSetSchema = z
  .object({
    color: z.string().optional(),
    dimensions: pointSchema.optional(),
    name: z.string().optional(),
    quantity: z.number().int().optional(),
    refId: z.number().int().optional(),
    sequence: z.string().optional(),
    weight: z.number().optional(),
  })
  .passthrough();

const ruleSchema = z
  .object({
    itemRefId: z.number().int().optional(),
    operation: z.enum(["exclude", "exclude-all", "pack-as-is", "irregular", "lock-orientation"]),
    options: z.record(z.unknown()).optional(),
    parameters: z.array(z.string()).optional(),
    targetItemRefIds: z.array(z.number().int()).optional(),
  })
  .passthrough();

const packSchema = z
  .object({
    allowableOverhang: z.number().optional(),
    boxTypeSets: z.array(z.enum(["usps", "fedex", "pallet", "customer"])).optional(),
    boxTypes: z.array(boxPropertiesSchema).optional(),
    cohortMax: z.number().int().optional(),
    cohortPacking: z.boolean().optional(),
    coordOrder: z.array(z.number().int()).min(3).max(3).optional(),
    corners: z.boolean().optional(),
    eye: pointSchema.optional(),
    imgSize: z.number().int().optional(),
    includeImages: z.boolean().optional(),
    includeScripts: z.boolean().optional(),
    interlock: z.boolean().optional(),
    itemSets: z.array(itemSetSchema).optional(),
    key: z.string().min(1).optional(),
    layFlat: z.boolean().optional(),
    maxSequenceDistance: z.number().int().optional(),
    n: z.number().int().optional(),
    packOrigin: pointSchema.optional(),
    placementStyle: z.enum(["default", "corner", "wedge", "mound", "orb"]).optional(),
    random: z.boolean().optional(),
    randomMaxDimension: z.number().int().optional(),
    randomMaxWeight: z.number().int().optional(),
    rules: z.array(ruleSchema).optional(),
    seed: z.boolean().optional(),
    sequenceHeatMap: z.boolean().optional(),
    sequenceSort: z.boolean().optional(),
    template: z.enum(["demo.tmpl", "shipapp.tmpl", "boat.tmpl"]).optional(),
    usableSpace: z.number().min(0).max(1).optional(),
    zone: z.number().int().min(1).optional(),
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
      name: "pack_items",
      description:
        "Pack a complete set of items, boxes and parameters into optimized cartons and return the packing solution (packed boxes, leftovers, SVG renders and timing) from POST /.",
      method: "POST",
      path: "/",
      operationId: "post_",
      inputSchema: packSchema,
      handler: (input) =>
        run(packSchema, input, async (parsed): Promise<PackResponse> => {
          const { key, ...rest } = parsed;
          const request: Pack = key === undefined ? rest : { ...rest, key };
          return client.pack(request);
        }),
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
