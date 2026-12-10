/**
 * Semantic MCP server for the Azure API Management Global Policy API.
 *
 * Every OpenAPI operation is exposed as a single MCP tool with a strict Zod
 * input schema and an executable handler wired to {@link ApiManagementClient}.
 */
import { z } from "zod";
import {
  ApiManagementClient,
  type ClientConfig,
  type PolicyContract,
  type PolicyExportFormat,
} from "./client.js";

const subscriptionId = z
  .string()
  .min(1)
  .regex(/^[A-Za-z0-9-_.]+$/)
  .describe("The ID of the Azure subscription.");
const resourceGroupName = z
  .string()
  .min(1)
  .describe("The name of the resource group holding the API Management service.");
const serviceName = z
  .string()
  .min(1)
  .describe("The name of the API Management service instance.");
const policyId = z
  .string()
  .min(1)
  .describe("The identifier of the global policy, conventionally 'policy'.");

const scopeShape = { subscriptionId, resourceGroupName, serviceName };

const policyContractSchema = z
  .object({
    id: z.string().optional().describe("Resource ID of the policy."),
    name: z.string().optional().describe("Resource name of the policy."),
    type: z.string().optional().describe("Resource type of the policy."),
    properties: z
      .object({
        value: z.string().optional().describe("The policy document contents."),
        format: z.string().optional().describe("Format of the policy document, e.g. 'xml'."),
      })
      .strict()
      .optional()
      .describe("Policy contract properties."),
  })
  .strict()
  .describe("The policy contents to apply.");

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ApiManagementClient;
}

/** Erased, registry-friendly shape of a single MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context: McpToolContext) => Promise<unknown>;
}

interface ToolDefinition<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput, z.ZodTypeDef, unknown>;
  readonly handler: (input: TInput, context: McpToolContext) => Promise<TOutput>;
}

function defineTool<TInput, TOutput>(definition: ToolDefinition<TInput, TOutput>): McpTool {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: async (input, context) => {
      const parsed = definition.inputSchema.parse(input);
      return definition.handler(parsed, context);
    },
  };
}

const SCOPE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.ApiManagement/service/{serviceName}/policies";
const POLICY_PATH = `${SCOPE_PATH}/{policyId}`;

interface ScopeInput {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

interface PolicyInput extends ScopeInput {
  readonly policyId: string;
}

interface PolicyGetInput extends PolicyInput {
  readonly exportFormat?: PolicyExportFormat;
}

interface PolicyWriteInput extends PolicyInput {
  readonly policy: PolicyContract;
  readonly ifMatch?: string;
}

interface PolicyDeleteInput extends PolicyInput {
  readonly ifMatch: string;
}

export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "apim_listPolicies",
    description: "List all global policy definitions of an API Management service.",
    method: "GET",
    path: SCOPE_PATH,
    operationId: "Policy_ListByService",
    inputSchema: z.object(scopeShape).strict(),
    handler: (input: ScopeInput, { client }) =>
      client.listPolicies(input.subscriptionId, input.resourceGroupName, input.serviceName),
  }),
  defineTool({
    name: "apim_getPolicyEntityTag",
    description: "Get the entity state (ETag) of a global policy definition.",
    method: "HEAD",
    path: POLICY_PATH,
    operationId: "Policy_GetEntityTag",
    inputSchema: z.object({ ...scopeShape, policyId }).strict(),
    handler: (input: PolicyInput, { client }) =>
      client.getPolicyEntityTag(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.policyId
      ),
  }),
  defineTool({
    name: "apim_getPolicy",
    description: "Get the global policy definition of an API Management service.",
    method: "GET",
    path: POLICY_PATH,
    operationId: "Policy_Get",
    inputSchema: z
      .object({
        ...scopeShape,
        policyId,
        exportFormat: z
          .enum(["xml", "rawxml", "xml-link", "rawxml-link"])
          .optional()
          .describe("Format of the policy export."),
      })
      .strict(),
    handler: (input: PolicyGetInput, { client }) =>
      client.getPolicy(input.subscriptionId, input.resourceGroupName, input.serviceName, input.policyId, {
        exportFormat: input.exportFormat,
      }),
  }),
  defineTool({
    name: "apim_createOrUpdatePolicy",
    description: "Create or update the global policy configuration of an API Management service.",
    method: "PUT",
    path: POLICY_PATH,
    operationId: "Policy_CreateOrUpdate",
    inputSchema: z
      .object({
        ...scopeShape,
        policyId,
        policy: policyContractSchema,
        ifMatch: z
          .string()
          .optional()
          .describe("ETag of the entity; required when updating an existing policy."),
      })
      .strict(),
    handler: (input: PolicyWriteInput, { client }) =>
      client.createOrUpdatePolicy(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.policyId,
        input.policy,
        { ifMatch: input.ifMatch }
      ),
  }),
  defineTool({
    name: "apim_deletePolicy",
    description: "Delete the global policy configuration of an API Management service.",
    method: "DELETE",
    path: POLICY_PATH,
    operationId: "Policy_Delete",
    inputSchema: z
      .object({
        ...scopeShape,
        policyId,
        ifMatch: z.string().min(1).describe("ETag of the entity, required for deletion."),
      })
      .strict(),
    handler: (input: PolicyDeleteInput, { client }) =>
      client.deletePolicy(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.policyId,
        { ifMatch: input.ifMatch }
      ),
  }),
];

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new ApiManagementClient(config) };
}

export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool.handler(input, context);
}

export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
