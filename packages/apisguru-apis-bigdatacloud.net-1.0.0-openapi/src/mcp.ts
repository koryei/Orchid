import { z } from "zod";
import {
  IpGeolocationClient,
  type ClientOptions,
  type IpGeolocationConfidence,
  type IpGeolocationFull,
} from "./client.js";

export const LookupInput = z
  .object({
    ip: z
      .string()
      .min(1)
      .optional()
      .describe("IPv4 address in string or numeric form. When omitted the caller's address is used."),
    localityLanguage: z
      .string()
      .min(1)
      .optional()
      .describe("Preferred locality name language as an ISO 639-1 code, for example 'en' or 'es'."),
    key: z.string().min(1).optional().describe("BigDataCloud API key. Omit when the server has one configured."),
  })
  .strict();

export type LookupInput = z.infer<typeof LookupInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createIpGeolocationFullTool(
  options: ClientOptions = {}
): McpTool<LookupInput, IpGeolocationFull> {
  return {
    name: "ip_geolocation_full",
    description:
      "Resolve the location, network ownership, confidence area and security hazard report for an IP address.",
    method: "GET",
    path: "/data/ip-geolocation-full",
    operationId: "ipGeolocationWithConfidenceAreaAndHazardReportApi",
    inputSchema: LookupInput,
    handler: async (input: LookupInput): Promise<IpGeolocationFull> => {
      const parsed = LookupInput.parse(input);
      return new IpGeolocationClient(options).ipGeolocationFull(parsed);
    },
  };
}

export function createIpGeolocationConfidenceTool(
  options: ClientOptions = {}
): McpTool<LookupInput, IpGeolocationConfidence> {
  return {
    name: "ip_geolocation_confidence",
    description: "Return the estimated geolocation confidence area as a list of geocoordinates for an IP address.",
    method: "GET",
    path: "/data/ip-geolocation-with-confidence",
    operationId: "ipGeolocationWithConfidenceAreaApi",
    inputSchema: LookupInput,
    handler: async (input: LookupInput): Promise<IpGeolocationConfidence> => {
      const parsed = LookupInput.parse(input);
      return new IpGeolocationClient(options).ipGeolocationWithConfidence(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<LookupInput, unknown>[] = [
  createIpGeolocationFullTool(),
  createIpGeolocationConfidenceTool(),
];

export function findTool(name: string): McpTool<LookupInput, unknown> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
