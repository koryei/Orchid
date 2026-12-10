import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type DtcDataContainer,
  type DtcSnapshotDataContainer,
  type EcuDataContainer,
  type ResourceDataContainer,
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

/** Semantic MCP server exposing every operation of the Remote Diagnostic Support API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-mercedes-benz.com-diagnostics-1.0-swagger";
const SERVER_VERSION = "1.0.0";

const vehicleIdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9._-]+$/)
  .describe("Vehicle identifier (VIN/FIN) of the vehicle to read from, e.g. WDD111111PKW01000");

const ecuIdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9._-]+$/)
  .describe("Identifier of the electronic control unit, e.g. DTR212");

const dtcIdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9._-]+$/)
  .describe("Identifier of the diagnostic trouble code, e.g. C163AFA");

const dtcReadoutsInputSchema = z
  .object({
    vehicleId: vehicleIdSchema,
    ecuId: ecuIdSchema
      .optional()
      .describe("Return DTCs from this ECU id only. Default: return DTCs from all ECUs"),
    dtcStatus: z
      .string()
      .min(1)
      .max(64)
      .optional()
      .describe("Return DTCs with these statuses only. Default: return DTCs with all statuses"),
  })
  .strict();

const dtcSnapshotReadoutsInputSchema = z
  .object({
    vehicleId: vehicleIdSchema,
    ecuId: ecuIdSchema,
    dtcId: dtcIdSchema,
  })
  .strict();

const ecuReadoutsInputSchema = z
  .object({
    vehicleId: vehicleIdSchema,
    ecuId: ecuIdSchema.optional().describe("Return this ECU id only. Default: return all ECUs"),
  })
  .strict();

const resourceReadoutsInputSchema = z
  .object({
    vehicleId: vehicleIdSchema,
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
      name: "get_dtc_readouts",
      description:
        "Create a readout of diagnostic trouble codes for one vehicle, optionally filtered by ECU id or DTC status; poll the returned location when the result is not yet available (POST /vehicles/{vehicleId}/dtcReadouts).",
      method: "POST",
      path: "/vehicles/{vehicleId}/dtcReadouts",
      operationId: "getDtcDataListByEcuUsingPOST",
      inputSchema: dtcReadoutsInputSchema,
      handler: (input) =>
        run(dtcReadoutsInputSchema, input, async (parsed): Promise<DtcDataContainer> =>
          client.getDtcReadouts({
            vehicleId: parsed.vehicleId,
            ecuId: parsed.ecuId,
            dtcStatus: parsed.dtcStatus,
          })
        ),
    },
    {
      name: "get_dtc_snapshot_readouts",
      description:
        "Create a readout of the snapshot parameters captured for one DTC on one ECU of a vehicle; poll the returned location when the result is not yet available (POST /vehicles/{vehicleId}/ecuId/{ecuId}/dtcId/{dtcId}/dtcSnapshotReadouts).",
      method: "POST",
      path: "/vehicles/{vehicleId}/ecuId/{ecuId}/dtcId/{dtcId}/dtcSnapshotReadouts",
      operationId: "getDtcSnapshotReadoutsUsingPOST",
      inputSchema: dtcSnapshotReadoutsInputSchema,
      handler: (input) =>
        run(dtcSnapshotReadoutsInputSchema, input, async (parsed): Promise<DtcSnapshotDataContainer> =>
          client.getDtcSnapshotReadouts({
            vehicleId: parsed.vehicleId,
            ecuId: parsed.ecuId,
            dtcId: parsed.dtcId,
          })
        ),
    },
    {
      name: "get_ecu_readouts",
      description:
        "Create a readout of the electronic control units installed in one vehicle, with hardware and software identifiers, optionally scoped to a single ECU (POST /vehicles/{vehicleId}/ecuReadouts).",
      method: "POST",
      path: "/vehicles/{vehicleId}/ecuReadouts",
      operationId: "getEcuDataListByVehicleIdUsingPOST",
      inputSchema: ecuReadoutsInputSchema,
      handler: (input) =>
        run(ecuReadoutsInputSchema, input, async (parsed): Promise<EcuDataContainer> =>
          client.getEcuReadouts({ vehicleId: parsed.vehicleId, ecuId: parsed.ecuId })
        ),
    },
    {
      name: "get_resource_readouts",
      description:
        "Create a readout of the resources available to the accessing party for one vehicle; poll the returned location when the result is not yet available (POST /vehicles/{vehicleId}/resourceReadouts).",
      method: "POST",
      path: "/vehicles/{vehicleId}/resourceReadouts",
      operationId: "getResourceReadoutsUsingPOST",
      inputSchema: resourceReadoutsInputSchema,
      handler: (input) =>
        run(resourceReadoutsInputSchema, input, async (parsed): Promise<ResourceDataContainer> =>
          client.getResourceReadouts({ vehicleId: parsed.vehicleId })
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
