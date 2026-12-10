import { z } from "zod";
import {
  NetworkDnsClient,
  type ClientOptions,
  type DnsNameAvailabilityResult,
} from "./client.js";

export const CheckDnsNameAvailabilityInput = z
  .object({
    subscriptionId: z
      .string()
      .min(1)
      .describe("Azure subscription identifier that forms part of the request URI."),
    location: z
      .string()
      .min(1)
      .describe("Azure location of the domain name, for example westus."),
    domainNameLabel: z
      .string()
      .min(1)
      .regex(
        /^[a-z][a-z0-9-]{1,61}[a-z0-9]$/,
        "must match ^[a-z][a-z0-9-]{1,61}[a-z0-9]$"
      )
      .describe("Domain name to verify inside the cloudapp.azure.com zone."),
    apiVersion: z
      .string()
      .min(1)
      .optional()
      .describe("Client API version. Defaults to 2017-08-01."),
  })
  .strict();

export type CheckDnsNameAvailabilityInput = z.infer<typeof CheckDnsNameAvailabilityInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<DnsNameAvailabilityResult>;
}

export function createCheckDnsNameAvailabilityTool(
  options: ClientOptions = {}
): McpTool<CheckDnsNameAvailabilityInput> {
  return {
    name: "check_dns_name_availability",
    description:
      "Check whether a domain name in the cloudapp.azure.com zone is available for use within an Azure subscription location.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/CheckDnsNameAvailability",
    operationId: "CheckDnsNameAvailability",
    inputSchema: CheckDnsNameAvailabilityInput,
    handler: async (input: CheckDnsNameAvailabilityInput): Promise<DnsNameAvailabilityResult> => {
      const parsed = CheckDnsNameAvailabilityInput.parse(input);
      const client = new NetworkDnsClient(options);
      return client.checkDnsNameAvailability(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<CheckDnsNameAvailabilityInput>[] = [
  createCheckDnsNameAvailabilityTool(),
];

export function findTool(
  name: string
): McpTool<CheckDnsNameAvailabilityInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
