import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CwaParametersResults,
  type EffluentChartResults,
  type RootResults,
  type SummaryChartResults,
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

/** Semantic MCP server exposing every operation of the ECHO Effluent service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-epa.gov-eff-2019.10.15-swagger";
const SERVER_VERSION = "2019.10.15";

const outputSchema = z
  .enum(["JSONP", "JSON", "XML"])
  .optional()
  .describe("Output format flag: JSON (default), JSONP with a callback, or XML");

const callbackSchema = z
  .string()
  .min(1)
  .optional()
  .describe("JSON-P callback function name; only used with JSONP output");

const pIdSchema = z
  .string()
  .min(1)
  .describe("NPDES permit identifier, e.g. ALR040033");

const outfallSchema = z
  .string()
  .min(1)
  .max(3)
  .optional()
  .describe("Three-character point of discharge (outfall) code, e.g. 001");

const parameterCodeSchema = z
  .string()
  .regex(/^\d{1,5}$/)
  .optional()
  .describe("Five-digit numeric parameter code, e.g. 00400 for pH");

const dateSchema = z
  .string()
  .regex(/^\d{2}\/\d{2}\/\d{4}$/)
  .optional()
  .describe("Date in mm/dd/yyyy format; start and end date must be supplied together");

const searchTermSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Partial or complete search phrase, e.g. ammonia");

const searchCodeSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Partial or complete parameter code value, e.g. 004");

const chartInputSchema = z
  .object({
    pId: pIdSchema,
    outfall: outfallSchema,
    parameterCode: parameterCodeSchema,
    startDate: dateSchema,
    endDate: dateSchema,
    output: outputSchema,
    callback: callbackSchema,
  })
  .strict();

const downloadInputSchema = z
  .object({
    pId: pIdSchema,
    outfall: outfallSchema,
    parameterCode: parameterCodeSchema,
    startDate: dateSchema,
    endDate: dateSchema,
  })
  .strict();

const summaryInputSchema = z
  .object({
    pId: pIdSchema,
    output: outputSchema,
    callback: callbackSchema,
    startDate: dateSchema,
    endDate: dateSchema,
  })
  .strict();

const lookupInputSchema = z
  .object({
    output: outputSchema,
    callback: callbackSchema,
    searchTerm: searchTermSchema,
    searchCode: searchCodeSchema,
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
      name: "get_effluent_chart_download",
      description:
        "Download Discharge Monitoring Report (DMR) and compliance data for one NPDES permit as CSV via GET /eff_rest_services.download_effluent_chart.",
      method: "GET",
      path: "/eff_rest_services.download_effluent_chart",
      operationId: "getEffluentChartDownload",
      inputSchema: downloadInputSchema,
      handler: (input) =>
        run(downloadInputSchema, input, (parsed) =>
          client.getEffluentChartDownload({
            pId: parsed.pId,
            outfall: parsed.outfall,
            parameterCode: parsed.parameterCode,
            startDate: parsed.startDate,
            endDate: parsed.endDate,
          })
        ),
    },
    {
      name: "post_effluent_chart_download",
      description:
        "Download Discharge Monitoring Report (DMR) and compliance data for one NPDES permit as CSV via POST /eff_rest_services.download_effluent_chart (form-encoded body).",
      method: "POST",
      path: "/eff_rest_services.download_effluent_chart",
      operationId: "postEffluentChartDownload",
      inputSchema: downloadInputSchema,
      handler: (input) =>
        run(downloadInputSchema, input, (parsed) =>
          client.postEffluentChartDownload({
            pId: parsed.pId,
            outfall: parsed.outfall,
            parameterCode: parsed.parameterCode,
            startDate: parsed.startDate,
            endDate: parsed.endDate,
          })
        ),
    },
    {
      name: "get_effluent_chart",
      description:
        "Retrieve detailed DMR and NPDES violation data supporting each effluent chart for one permit via GET /eff_rest_services.get_effluent_chart.",
      method: "GET",
      path: "/eff_rest_services.get_effluent_chart",
      operationId: "getEffluentChart",
      inputSchema: chartInputSchema,
      handler: (input) =>
        run(chartInputSchema, input, (parsed): Promise<RootResults<EffluentChartResults>> =>
          client.getEffluentChart({
            pId: parsed.pId,
            outfall: parsed.outfall,
            parameterCode: parsed.parameterCode,
            startDate: parsed.startDate,
            endDate: parsed.endDate,
            output: parsed.output,
            callback: parsed.callback,
          })
        ),
    },
    {
      name: "post_effluent_chart",
      description:
        "Retrieve detailed DMR and NPDES violation data supporting each effluent chart for one permit via POST /eff_rest_services.get_effluent_chart (form-encoded body).",
      method: "POST",
      path: "/eff_rest_services.get_effluent_chart",
      operationId: "postEffluentChart",
      inputSchema: chartInputSchema,
      handler: (input) =>
        run(chartInputSchema, input, (parsed): Promise<RootResults<EffluentChartResults>> =>
          client.postEffluentChart({
            pId: parsed.pId,
            outfall: parsed.outfall,
            parameterCode: parsed.parameterCode,
            startDate: parsed.startDate,
            endDate: parsed.endDate,
            output: parsed.output,
            callback: parsed.callback,
          })
        ),
    },
    {
      name: "get_summary_chart",
      description:
        "Summarize compliance status per outfall and parameter for one permit via GET /eff_rest_services.get_summary_chart.",
      method: "GET",
      path: "/eff_rest_services.get_summary_chart",
      operationId: "getSummaryChart",
      inputSchema: summaryInputSchema,
      handler: (input) =>
        run(summaryInputSchema, input, (parsed): Promise<RootResults<SummaryChartResults>> =>
          client.getSummaryChart({
            pId: parsed.pId,
            output: parsed.output,
            callback: parsed.callback,
            startDate: parsed.startDate,
            endDate: parsed.endDate,
          })
        ),
    },
    {
      name: "post_summary_chart",
      description:
        "Summarize compliance status per outfall and parameter for one permit via POST /eff_rest_services.get_summary_chart (form-encoded body).",
      method: "POST",
      path: "/eff_rest_services.get_summary_chart",
      operationId: "postSummaryChart",
      inputSchema: summaryInputSchema,
      handler: (input) =>
        run(summaryInputSchema, input, (parsed): Promise<RootResults<SummaryChartResults>> =>
          client.postSummaryChart({
            pId: parsed.pId,
            output: parsed.output,
            callback: parsed.callback,
            startDate: parsed.startDate,
            endDate: parsed.endDate,
          })
        ),
    },
    {
      name: "get_cwa_parameters",
      description:
        "Look up Clean Water Act parameter codes and descriptions in ICIS-NPDES by code or term via GET /rest_lookups.cwa_parameters.",
      method: "GET",
      path: "/rest_lookups.cwa_parameters",
      operationId: "getCwaParameters",
      inputSchema: lookupInputSchema,
      handler: (input) =>
        run(lookupInputSchema, input, (parsed): Promise<RootResults<CwaParametersResults>> =>
          client.getCwaParameters({
            output: parsed.output,
            callback: parsed.callback,
            searchTerm: parsed.searchTerm,
            searchCode: parsed.searchCode,
          })
        ),
    },
    {
      name: "post_cwa_parameters",
      description:
        "Look up Clean Water Act parameter codes and descriptions in ICIS-NPDES by code or term via POST /rest_lookups.cwa_parameters (form-encoded body).",
      method: "POST",
      path: "/rest_lookups.cwa_parameters",
      operationId: "postCwaParameters",
      inputSchema: lookupInputSchema,
      handler: (input) =>
        run(lookupInputSchema, input, (parsed): Promise<RootResults<CwaParametersResults>> =>
          client.postCwaParameters({
            output: parsed.output,
            callback: parsed.callback,
            searchTerm: parsed.searchTerm,
            searchCode: parsed.searchCode,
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
