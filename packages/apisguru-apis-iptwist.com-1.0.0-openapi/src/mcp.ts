import { z } from "zod";
import { IptwistClient, type ClientOptions, type IpGeolocation } from "./client.js";

export const GeolocateIpInput = z
  .object({
    ip: z
      .string()
      .min(1)
      .optional()
      .describe("IPv4 address to geolocate, for example 8.8.8.8. Defaults to the caller address when omitted."),
    apiKey: z
      .string()
      .min(1)
      .optional()
      .describe("ipTwist API token. Falls back to the token configured on the client when omitted."),
  })
  .strict();

export type GeolocateIpInput = z.infer<typeof GeolocateIpInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<IpGeolocation>;
}

export function createGeolocateIpTool(options: ClientOptions = {}): McpTool<GeolocateIpInput> {
  return {
    name: "geolocate_ip",
    description:
      "Resolve an IPv4 address to its city, state, postal code, country, coordinates and timezone using the ipTwist geolocation API.",
    method: "POST",
    path: "/",
    operationId: "post_root",
    inputSchema: GeolocateIpInput,
    handler: async (input: GeolocateIpInput): Promise<IpGeolocation> => {
      const parsed = GeolocateIpInput.parse(input);
      const client = new IptwistClient(options);
      const params = parsed.ip === undefined ? {} : { ip: parsed.ip };
      return client.geolocateIp(params, parsed.apiKey);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<GeolocateIpInput>[] = [createGeolocateIpTool()];

export function findTool(name: string): McpTool<GeolocateIpInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
