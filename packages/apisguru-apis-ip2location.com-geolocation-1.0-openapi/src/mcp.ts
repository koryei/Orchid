import { z } from "zod";
import {
  Ip2LocationClient,
  type ClientOptions,
  type IpLocation,
} from "./client.js";

const PACKAGES = [
  "WS1",
  "WS2",
  "WS3",
  "WS4",
  "WS5",
  "WS6",
  "WS7",
  "WS8",
  "WS9",
  "WS10",
  "WS11",
  "WS12",
  "WS13",
  "WS14",
  "WS15",
  "WS16",
  "WS17",
  "WS18",
  "WS19",
  "WS20",
  "WS21",
  "WS22",
  "WS23",
  "WS24",
  "WS25",
] as const;

const ADDONS = [
  "continent",
  "country",
  "region",
  "city",
  "geotargeting",
  "country_groupings",
  "time_zone_info",
] as const;

const LANGUAGES = [
  "ar",
  "cs",
  "da",
  "de",
  "en",
  "es",
  "et",
  "fi",
  "fr",
  "ga",
  "it",
  "ja",
  "ko",
  "ms",
  "nl",
  "pt",
  "ru",
  "sv",
  "tr",
  "vi",
  "zh-cn",
  "zh-tw",
] as const;

const IP_PATTERN = /^[0-9a-fA-F:.]{2,45}$/;

export const LookupInput = z
  .object({
    key: z
      .string()
      .min(1)
      .describe("IP2Location API key issued for the web service."),
    ip: z
      .string()
      .min(2)
      .max(45)
      .regex(IP_PATTERN, "must be an IPv4 or IPv6 address")
      .describe("IPv4 or IPv6 address used for the reverse location lookup."),
    package: z
      .enum(PACKAGES)
      .optional()
      .describe("Web service package selecting the granularity of the response (WS1 to WS25)."),
    addon: z
      .array(z.enum(ADDONS))
      .optional()
      .describe("Extra response sections requested on top of the selected package."),
    format: z.enum(["json", "xml"]).optional().describe("Response format of the web service."),
    lang: z
      .enum(LANGUAGES)
      .optional()
      .describe("Translation language applied to continent, country, region and city names."),
  })
  .strict();

export type LookupInput = z.infer<typeof LookupInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<IpLocation>;
}

export function createLookupTool(options: ClientOptions = {}): McpTool<LookupInput> {
  return {
    name: "ip2location_lookup",
    description:
      "Reverse geolocate an IPv4 or IPv6 address into country, region, city, coordinates, time zone, ISP, domain and optional addon sections.",
    method: "GET",
    path: "/",
    operationId: "getIpLocation",
    inputSchema: LookupInput,
    handler: async (input: LookupInput): Promise<IpLocation> => {
      const parsed = LookupInput.parse(input);
      const client = new Ip2LocationClient(options);
      return client.lookup(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<LookupInput>[] = [createLookupTool()];

export function findTool(name: string): McpTool<LookupInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
