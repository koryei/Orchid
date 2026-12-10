import { z } from "zod";
import { VehicleEnquiryClient, type ClientOptions, type Vehicle } from "./client.js";

export const GetVehicleDetailsInput = z
  .object({
    apiKey: z.string().min(1).describe("Client specific API key issued by the DVLA."),
    registrationNumber: z
      .string()
      .min(1)
      .optional()
      .describe("Registration number of the vehicle to look up, for example WN67DSO."),
    correlationId: z
      .string()
      .min(1)
      .optional()
      .describe("Consumer correlation id forwarded as X-Correlation-Id for support tracing."),
  })
  .strict();

export type GetVehicleDetailsInput = z.infer<typeof GetVehicleDetailsInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<Vehicle>;
}

export function createGetVehicleDetailsTool(options: ClientOptions = {}): McpTool<GetVehicleDetailsInput> {
  return {
    name: "get_vehicle_details",
    description:
      "Look up DVLA vehicle details (make, colour, tax and MOT status, CO2 emissions, engine capacity) from a registration number.",
    method: "POST",
    path: "/v1/vehicles",
    operationId: "getVehicleDetailsByRegistrationNumber",
    inputSchema: GetVehicleDetailsInput,
    handler: async (input: GetVehicleDetailsInput): Promise<Vehicle> => {
      const parsed = GetVehicleDetailsInput.parse(input);
      const client = new VehicleEnquiryClient(options);
      return client.getVehicleDetails(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<GetVehicleDetailsInput>[] = [createGetVehicleDetailsTool()];

export function findTool(name: string): McpTool<GetVehicleDetailsInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
