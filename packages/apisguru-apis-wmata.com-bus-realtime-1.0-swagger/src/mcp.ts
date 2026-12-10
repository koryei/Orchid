import { z } from "zod";
import {
  WmataBusRealtimeClient,
  type ClientOptions,
  type NextBusResponse,
} from "./client.js";

const StopIdSchema = z
  .string()
  .regex(/^\d{1,12}$/, "StopID must be a numeric regional stop ID")
  .describe("7-digit regional stop ID, for example 1001195.");

export const PredictionsInput = z
  .object({
    StopID: StopIdSchema,
  })
  .strict();

export type PredictionsInput = z.infer<typeof PredictionsInput>;

export interface McpTool<TInput, TResult> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TResult>;
}

export function createXmlPredictionsTool(
  options: ClientOptions = {}
): McpTool<PredictionsInput, NextBusResponse> {
  return {
    name: "get_bus_predictions_xml",
    description:
      "Next bus arrival times at a stop, returned from the XML endpoint and normalized into predictions with direction, minutes, route, trip and vehicle identifiers.",
    method: "GET",
    path: "/Predictions",
    operationId: "5476365e031f5909e4fe331e",
    inputSchema: PredictionsInput,
    handler: async (input: PredictionsInput): Promise<NextBusResponse> => {
      const parsed = PredictionsInput.parse(input);
      const client = new WmataBusRealtimeClient(options);
      return client.getPredictions({ StopID: parsed.StopID });
    },
  };
}

export function createJsonPredictionsTool(
  options: ClientOptions = {}
): McpTool<PredictionsInput, NextBusResponse> {
  return {
    name: "get_bus_predictions_json",
    description:
      "Next bus arrival times at a stop, returned from the JSON endpoint as a Predictions array plus the full StopName for the requested stop.",
    method: "GET",
    path: "/json/jPredictions",
    operationId: "5476365e031f5909e4fe331d",
    inputSchema: PredictionsInput,
    handler: async (input: PredictionsInput): Promise<NextBusResponse> => {
      const parsed = PredictionsInput.parse(input);
      const client = new WmataBusRealtimeClient(options);
      return client.getPredictionsJson({ StopID: parsed.StopID });
    },
  };
}

export const MCP_TOOLS = [createXmlPredictionsTool(), createJsonPredictionsTool()] as const;

export type McpToolEntry = (typeof MCP_TOOLS)[number];

export function findTool(name: string): McpToolEntry | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
