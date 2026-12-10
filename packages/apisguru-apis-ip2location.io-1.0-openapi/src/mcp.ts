import { z } from "zod";
import { Ip2LocationClient, type ClientOptions, type IpLookup } from "./client.js";

const TRANSLATION_LANGUAGES = [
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

export const IpLookupInput = z
  .object({
    key: z.string().min(1).describe("IP2Location.io API key."),
    ip: z
      .string()
      .min(1)
      .describe("IPv4 or IPv6 address to geolocate. The server address is used when omitted by the API."),
    format: z
      .enum(["json", "xml"])
      .optional()
      .describe("Format of the response message. Defaults to json."),
    lang: z
      .enum(TRANSLATION_LANGUAGES)
      .optional()
      .describe(
        "Translation language for continent, country, region and city names (Plus and Security plans only).",
      ),
  })
  .strict();

export type IpLookupInput = z.infer<typeof IpLookupInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<IpLookup>;
}

export function createIpLookupTool(options: ClientOptions = {}): McpTool<IpLookupInput> {
  return {
    name: "get_ip_lookup",
    description:
      "Geolocate an IP address: country, region, city, coordinates, time zone, ASN, ISP, domain, proxy and usage details.",
    method: "GET",
    path: "/",
    operationId: "getIpLookup",
    inputSchema: IpLookupInput,
    handler: async (input: IpLookupInput): Promise<IpLookup> => {
      const parsed = IpLookupInput.parse(input);
      const client = new Ip2LocationClient(options);
      return client.getIpLookup(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<IpLookupInput>[] = [createIpLookupTool()];

export function findTool(name: string): McpTool<IpLookupInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
