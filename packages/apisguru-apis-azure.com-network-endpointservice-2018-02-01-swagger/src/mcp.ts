import { z } from "zod";
import {
  AVAILABLE_ENDPOINT_SERVICES_PATH,
  DEFAULT_API_VERSION,
  EndpointServicesClient,
  type ClientOptions,
  type EndpointServicesListResult,
} from "./client.js";

export { AVAILABLE_ENDPOINT_SERVICES_PATH };

export const ListAvailableEndpointServicesInput = z
  .object({
    subscriptionId: z
      .string()
      .min(1)
      .describe(
        "The subscription credentials which uniquely identify the Microsoft Azure subscription.",
      ),
    location: z
      .string()
      .min(1)
      .describe("The Azure location to check available endpoint services, for example westus."),
    apiVersion: z
      .string()
      .min(1)
      .optional()
      .describe(`Client API version. Defaults to ${DEFAULT_API_VERSION}.`),
  })
  .strict();

export type ListAvailableEndpointServicesInput = z.infer<typeof ListAvailableEndpointServicesInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createListAvailableEndpointServicesTool(
  options: ClientOptions = {},
): McpTool<ListAvailableEndpointServicesInput, EndpointServicesListResult> {
  return {
    name: "available_endpoint_services_list",
    description:
      "List the endpoint service values (for example Microsoft.Storage) available for use in an Azure location for a subscription.",
    method: "GET",
    path: AVAILABLE_ENDPOINT_SERVICES_PATH,
    operationId: "AvailableEndpointServices_List",
    inputSchema: ListAvailableEndpointServicesInput,
    handler: async (
      input: ListAvailableEndpointServicesInput,
    ): Promise<EndpointServicesListResult> => {
      const parsed = ListAvailableEndpointServicesInput.parse(input);
      const client = new EndpointServicesClient(options);
      return client.listAvailableEndpointServices(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<
  ListAvailableEndpointServicesInput,
  EndpointServicesListResult
>[] = [createListAvailableEndpointServicesTool()];

export function findTool(
  name: string,
): McpTool<ListAvailableEndpointServicesInput, EndpointServicesListResult> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
