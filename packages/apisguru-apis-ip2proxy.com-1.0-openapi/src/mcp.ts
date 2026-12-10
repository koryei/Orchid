import { z } from "zod";
import { Ip2ProxyClient, type ClientOptions, type ProxyLookup } from "./client.js";

export const ProxyLookupInput = z
  .object({
    key: z.string().min(1).describe("API key issued by ip2location.com."),
    ip: z.string().min(1).describe("IPv4 address to look up. Defaults to the server address when omitted."),
    package: z
      .enum(["PX1", "PX2", "PX3", "PX4", "PX5", "PX6", "PX7", "PX8", "PX9", "PX10", "PX11"])
      .optional()
      .describe("Package name from PX1 to PX11. The web service assumes PX1 when omitted."),
    format: z.enum(["json", "xml"]).optional().describe("Response format. JSON is returned when omitted."),
  })
  .strict();

export type ProxyLookupInput = z.infer<typeof ProxyLookupInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<ProxyLookup>;
}

export function createProxyLookupTool(options: ClientOptions = {}): McpTool<ProxyLookupInput> {
  return {
    name: "lookup_proxy",
    description:
      "Detect whether an IPv4 address is an anonymous proxy, VPN, TOR exit node, search engine robot, data center range or residential proxy and return its country, region, city, ISP, domain, ASN, proxy type, threat type and provider.",
    method: "GET",
    path: "/",
    operationId: "getProxyInformation",
    inputSchema: ProxyLookupInput,
    handler: async (input: ProxyLookupInput): Promise<ProxyLookup> => {
      const parsed = ProxyLookupInput.parse(input);
      const client = new Ip2ProxyClient(options);
      return client.lookup(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<ProxyLookupInput>[] = [createProxyLookupTool()];

export function findTool(name: string): McpTool<ProxyLookupInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
