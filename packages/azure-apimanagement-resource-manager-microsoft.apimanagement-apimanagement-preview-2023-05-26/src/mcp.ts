import { z } from "zod";
import {
  ApiManagementClient,
  type ClientOptions,
  type OperationResultContract,
} from "./client.js";

export const ValidatePoliciesInput = z
  .object({
    subscriptionId: z
      .string()
      .min(1)
      .describe("Azure subscription identifier that owns the API Management service."),
    resourceGroupName: z
      .string()
      .min(1)
      .describe("Resource group containing the API Management service."),
    serviceName: z.string().min(1).describe("Name of the API Management service instance."),
    apiVersion: z
      .string()
      .min(1)
      .optional()
      .describe("Azure API version query value. Defaults to 2023-05-01-preview."),
    body: z
      .record(z.unknown())
      .optional()
      .describe("Optional JSON request body forwarded to the validation operation."),
  })
  .strict();

export type ValidatePoliciesInput = z.infer<typeof ValidatePoliciesInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<OperationResultContract>;
}

export const VALIDATE_POLICIES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/validatePolicies";

export function createValidatePoliciesTool(
  options: ClientOptions = {}
): McpTool<ValidatePoliciesInput> {
  return {
    name: "validate_policies",
    description:
      "Validate every policy of an Azure API Management service and return the long-running operation result contract.",
    method: "POST",
    path: VALIDATE_POLICIES_PATH,
    operationId: "PolicyRestrictionValidations_ByService",
    inputSchema: ValidatePoliciesInput,
    handler: async (input: ValidatePoliciesInput): Promise<OperationResultContract> => {
      const parsed = ValidatePoliciesInput.parse(input);
      const client = new ApiManagementClient(options);
      return client.validatePolicies(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<ValidatePoliciesInput>[] = [createValidatePoliciesTool()];

export function findTool(name: string): McpTool<ValidatePoliciesInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
