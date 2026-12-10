import { z } from "zod";
import { GeolocationClient, type ClientOptions, type IpGeolocation } from "./client.js";

export const GeolocateIpInput = z
  .object({
    apiKey: z.string().min(1).describe("Abstract API key issued for the geolocation service."),
    ipAddress: z
      .string()
      .min(1)
      .optional()
      .describe("IPv4 or IPv6 address to locate. Defaults to the caller's address when omitted."),
    fields: z
      .string()
      .min(1)
      .optional()
      .describe("Comma separated response fields to return, for example country,city,timezone."),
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
      "Retrieve the region, country, city, timezone, currency, flag and connection details behind an IP address.",
    method: "GET",
    path: "/v1/",
    operationId: "getIpGeolocation",
    inputSchema: GeolocateIpInput,
    handler: async (input: GeolocateIpInput): Promise<IpGeolocation> => {
      const parsed = GeolocateIpInput.parse(input);
      const client = new GeolocationClient(options);
      return client.geolocateIp(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<GeolocateIpInput>[] = [createGeolocateIpTool()];

export function findTool(name: string): McpTool<GeolocateIpInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
