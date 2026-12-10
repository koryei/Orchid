/**
 * Semantic MCP server for the Azure Compute convenience API.
 *
 * The single OpenAPI operation is exposed as one MCP tool with a strict Zod
 * input schema and an executable handler wired to the zero-dependency SDK.
 */
import { z } from "zod";
import { ComputeClient, type Deployment, type RequestOptions } from "./client";

const templateLinkSchema = z.object({
  uri: z
    .string()
    .min(1)
    .describe("URI referencing the ARM template to deploy."),
});

const parameterValueSchema = z.object({
  value: z.string().min(1).describe("Concrete value of the deployment parameter."),
});

const osVersionValueSchema = z.object({
  value: z
    .enum(["12.04.5-LTS", "14.04.2-LTS", "15.10"])
    .describe("Fully patched image of the given OS version."),
});

const deploymentParametersSchema = z.object({
  adminPassword: parameterValueSchema.optional().describe("Password for the Virtual Machine."),
  adminUsername: parameterValueSchema.optional().describe("Username for the Virtual Machine."),
  dnsLabelPrefix: parameterValueSchema
    .optional()
    .describe("Unique DNS name for the public IP used to reach the Virtual Machine."),
  osVersion: osVersionValueSchema.optional(),
});

const deploymentPropertiesSchema = z.object({
  mode: z.enum(["Incremental"]).describe("Deployment mode; this template only supports Incremental."),
  templateLink: templateLinkSchema.describe("Reference to the ARM template."),
  parameters: deploymentParametersSchema.optional(),
});

const deploymentSchema = z.object({
  properties: deploymentPropertiesSchema.optional(),
});

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ComputeClient;
}

/** Per-invocation transport options accepted alongside the tool input. */
export interface McpCallOptions extends RequestOptions {}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ComputeClient, options?: McpCallOptions) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: ComputeClient, ctx: McpToolContext) => Promise<unknown>;
}

let sharedClient: ComputeClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ComputeClient {
  if (sharedClient === null) {
    sharedClient = new ComputeClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: ComputeClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "virtualMachinesQuickCreate",
    description:
      "Creates a named Azure Resource Manager template deployment that provisions a virtual machine in a resource group, using the Compute quickstart template. Long-running on the service side; returns the deployment resource with its provisioning state.",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}",
    inputSchema: z.object({
      subscriptionId: z
        .string()
        .min(1)
        .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription."),
      resourceGroupName: z
        .string()
        .regex(/^[-\w._]+$/)
        .describe("The name of the resource group. The name is case insensitive."),
      deploymentName: z.string().min(1).describe("The name of the deployment."),
      apiVersion: z
        .string()
        .min(1)
        .optional()
        .describe("Client API version; defaults to the client's configured version (2015-11-01)."),
      deployment: deploymentSchema.describe("Additional parameters supplied to the operation."),
    }),
    handler: async (input, client) => {
      const target =
        input.apiVersion === undefined
          ? client
          : new ComputeClient({
              baseUrl: client.baseUrl,
              apiVersion: input.apiVersion,
              headers: client.headers,
            });
      return target.quickCreateVirtualMachine({
        subscriptionId: input.subscriptionId,
        resourceGroupName: input.resourceGroupName,
        deploymentName: input.deploymentName,
        deployment: input.deployment as Deployment,
      });
    },
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: Record<string, unknown>,
  client?: ComputeClient,
  options?: McpCallOptions
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client, options);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
