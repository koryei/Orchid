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

/** Semantic MCP server exposing every operation of the Vehicle Image API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-mercedes-benz.com-image-1.0-swagger";
const SERVER_VERSION = "1.0";

const finorvin = z
  .string()
  .min(1)
  .describe("The FIN or VIN of one specific vehicle, e.g. WDD2130331A123456");

const apiKey = z.string().min(1).optional().describe("Per-call API key overriding the client key");

const componentsSchema = z.object({ finorvin, apiKey }).strict();
const engineSchema = z.object({ finorvin, apiKey }).strict();
const equipmentsSchema = z.object({ finorvin, apiKey }).strict();
const paintSchema = z.object({ finorvin, apiKey }).strict();
const rimSchema = z.object({ finorvin, apiKey }).strict();
const trimSchema = z.object({ finorvin, apiKey }).strict();
const upholsterySchema = z.object({ finorvin, apiKey }).strict();
const vehicleSchema = z
  .object({
    finorvin,
    perspectives: z
      .string()
      .min(1)
      .optional()
      .describe("Comma separated perspective list, e.g. EXT000,EXT010,INT1 (default EXT020,INT1)"),
    roofOpen: z.boolean().optional().describe("Set true for images with the roof open (cabrios only)"),
    night: z.boolean().optional().describe("Set true for a darker background with headlights on"),
    apiKey,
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
      name: "image_components",
      description:
        "Get image URLs of a vehicle's engine, rim, trim, paints, upholstery and equipments from GET /{finorvin}/components.",
      method: "GET",
      path: "/{finorvin}/components",
      operationId: "imageComponentsGET",
      inputSchema: componentsSchema,
      handler: (input) =>
        run(componentsSchema, input, async (parsed) =>
          client.getComponents({ finorvin: parsed.finorvin, apiKey: parsed.apiKey })
        ),
    },
    {
      name: "image_components_engine",
      description: "Get the image URL of a vehicle's engine (1024x576 px) from GET /{finorvin}/components/engine.",
      method: "GET",
      path: "/{finorvin}/components/engine",
      operationId: "imageComponentsEngineGET",
      inputSchema: engineSchema,
      handler: (input) =>
        run(engineSchema, input, async (parsed) =>
          client.getEngine({ finorvin: parsed.finorvin, apiKey: parsed.apiKey })
        ),
    },
    {
      name: "image_components_equipments",
      description:
        "Get image URLs of a vehicle's equipments from GET /{finorvin}/components/equipments (usually 740x416 px).",
      method: "GET",
      path: "/{finorvin}/components/equipments",
      operationId: "imageComponentsEquipmentsGET",
      inputSchema: equipmentsSchema,
      handler: (input) =>
        run(equipmentsSchema, input, async (parsed) =>
          client.getEquipments({ finorvin: parsed.finorvin, apiKey: parsed.apiKey })
        ),
    },
    {
      name: "image_components_paint",
      description:
        "Get image URLs of a vehicle's paint (800x600 px, upper and lower paint) from GET /{finorvin}/components/paint.",
      method: "GET",
      path: "/{finorvin}/components/paint",
      operationId: "imageComponentsPaintGET",
      inputSchema: paintSchema,
      handler: (input) =>
        run(paintSchema, input, async (parsed) =>
          client.getPaint({ finorvin: parsed.finorvin, apiKey: parsed.apiKey })
        ),
    },
    {
      name: "image_components_rim",
      description: "Get the image URL of a vehicle's rim (710x710 px) from GET /{finorvin}/components/rim.",
      method: "GET",
      path: "/{finorvin}/components/rim",
      operationId: "imageComponentsRimGET",
      inputSchema: rimSchema,
      handler: (input) =>
        run(rimSchema, input, async (parsed) =>
          client.getRim({ finorvin: parsed.finorvin, apiKey: parsed.apiKey })
        ),
    },
    {
      name: "image_components_trim",
      description: "Get the image URL of a vehicle's trim (800x600 px) from GET /{finorvin}/components/trim.",
      method: "GET",
      path: "/{finorvin}/components/trim",
      operationId: "imageComponentsTrimGET",
      inputSchema: trimSchema,
      handler: (input) =>
        run(trimSchema, input, async (parsed) =>
          client.getTrim({ finorvin: parsed.finorvin, apiKey: parsed.apiKey })
        ),
    },
    {
      name: "image_components_upholstery",
      description:
        "Get image URLs of a vehicle's upholsteries (usually 800x600 px) from GET /{finorvin}/components/upholstery.",
      method: "GET",
      path: "/{finorvin}/components/upholstery",
      operationId: "imageComponentsUpholsteryGET",
      inputSchema: upholsterySchema,
      handler: (input) =>
        run(upholsterySchema, input, async (parsed) =>
          client.getUpholstery({ finorvin: parsed.finorvin, apiKey: parsed.apiKey })
        ),
    },
    {
      name: "image_vehicle",
      description:
        "Get PNG vehicle images with transparent background for the requested perspectives from GET /{finorvin}/vehicle.",
      method: "GET",
      path: "/{finorvin}/vehicle",
      operationId: "imageVehicleGET",
      inputSchema: vehicleSchema,
      handler: (input) =>
        run(vehicleSchema, input, async (parsed) =>
          client.getVehicle({
            finorvin: parsed.finorvin,
            perspectives: parsed.perspectives,
            roofOpen: parsed.roofOpen,
            night: parsed.night,
            apiKey: parsed.apiKey,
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
