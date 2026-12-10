import { z } from "zod";
import {
  ApiError,
  SoftwarePlanClient,
  type HybridUseBenefitListResult,
  type HybridUseBenefitModel,
  type OperationList,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Azure Software Plan API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-softwareplan-2019-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The ID of the target subscription.");

const scopeSchema = z
  .string()
  .min(1)
  .describe(
    "The scope at which the operation is performed, such as a subscription, resource group or Microsoft.Compute virtual machine / host resource ID."
  );

const planIdSchema = z.string().min(1).describe("Unique identifier (GUID) of a hybrid use benefit plan.");

const skuSchema = z
  .object({
    name: z.string().optional().describe("Name of the SKU to be applied."),
  })
  .strict();

const hybridUseBenefitPropertiesSchema = z
  .object({
    createdDate: z.string().optional().describe("Creation date (read-only)."),
    lastUpdatedDate: z.string().optional().describe("Last update date (read-only)."),
    provisioningState: z
      .enum(["Succeeded", "Cancelled", "Failed"])
      .optional()
      .describe("Current provisioning state of the hybrid use benefit."),
  })
  .strict();

const hybridUseBenefitModelSchema: z.ZodType<HybridUseBenefitModel> = z
  .object({
    etag: z.number().int().optional().describe("Revision of the hybrid use benefit (read-only)."),
    id: z.string().optional().describe("Fully qualified resource ID (read-only)."),
    name: z.string().optional().describe("Name of the resource (read-only)."),
    properties: hybridUseBenefitPropertiesSchema.optional().describe("Hybrid use benefit properties."),
    sku: skuSchema.describe("The SKU to be applied for this resource."),
    type: z.string().optional().describe("Resource type (read-only)."),
  })
  .strict();

const registerSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const listBenefitsSchema = z
  .object({
    scope: scopeSchema,
    filter: z.string().optional().describe("Supports applying a filter on the type of SKU."),
  })
  .strict();

const planKeySchema = z.object({ scope: scopeSchema, planId: planIdSchema }).strict();

const planBodySchema = z
  .object({
    scope: scopeSchema,
    planId: planIdSchema,
    body: hybridUseBenefitModelSchema.describe("Request body for the hybrid use benefit."),
  })
  .strict();

const listOperationsSchema = z.object({ scope: scopeSchema }).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: SoftwarePlanClient): readonly McpTool[] {
  return [
    {
      name: "software_plan_register",
      description: "Registers the subscription with the Microsoft.SoftwarePlan resource provider.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.SoftwarePlan/register",
      operationId: "SoftwarePlan_Register",
      inputSchema: registerSchema,
      handler: (input) =>
        run(registerSchema, input, async (parsed): Promise<null> => {
          await client.register(parsed.subscriptionId);
          return null;
        }),
    },
    {
      name: "hybrid_use_benefit_list",
      description: "Gets all hybrid use benefits associated with an Azure Resource Manager resource.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits",
      operationId: "HybridUseBenefit_List",
      inputSchema: listBenefitsSchema,
      handler: (input) =>
        run(
          listBenefitsSchema,
          input,
          async (parsed): Promise<HybridUseBenefitListResult> =>
            client.listHybridUseBenefits(parsed.scope, { filter: parsed.filter })
        ),
    },
    {
      name: "hybrid_use_benefit_get",
      description: "Gets a given hybrid use benefit plan by ID.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}",
      operationId: "HybridUseBenefit_Get",
      inputSchema: planKeySchema,
      handler: (input) =>
        run(
          planKeySchema,
          input,
          async (parsed): Promise<HybridUseBenefitModel> =>
            client.getHybridUseBenefit(parsed.scope, parsed.planId)
        ),
    },
    {
      name: "hybrid_use_benefit_create",
      description: "Creates a new hybrid use benefit under a given scope.",
      method: "PUT",
      path: "/{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}",
      operationId: "HybridUseBenefit_Create",
      inputSchema: planBodySchema,
      handler: (input) =>
        run(
          planBodySchema,
          input,
          async (parsed): Promise<HybridUseBenefitModel> =>
            client.createHybridUseBenefit(parsed.scope, parsed.planId, parsed.body)
        ),
    },
    {
      name: "hybrid_use_benefit_update",
      description: "Updates an existing hybrid use benefit.",
      method: "PATCH",
      path: "/{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}",
      operationId: "HybridUseBenefit_Update",
      inputSchema: planBodySchema,
      handler: (input) =>
        run(
          planBodySchema,
          input,
          async (parsed): Promise<HybridUseBenefitModel> =>
            client.updateHybridUseBenefit(parsed.scope, parsed.planId, parsed.body)
        ),
    },
    {
      name: "hybrid_use_benefit_delete",
      description: "Deletes a given hybrid use benefit plan ID.",
      method: "DELETE",
      path: "/{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}",
      operationId: "HybridUseBenefit_Delete",
      inputSchema: planKeySchema,
      handler: (input) =>
        run(planKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteHybridUseBenefit(parsed.scope, parsed.planId);
          return null;
        }),
    },
    {
      name: "hybrid_use_benefit_revision_list",
      description: "Gets the version history of a hybrid use benefit.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}/revisions",
      operationId: "HybridUseBenefitRevision_List",
      inputSchema: planKeySchema,
      handler: (input) =>
        run(
          planKeySchema,
          input,
          async (parsed): Promise<HybridUseBenefitListResult> =>
            client.listHybridUseBenefitRevisions(parsed.scope, parsed.planId)
        ),
    },
    {
      name: "operations_list",
      description: "Lists all the operations available on the Microsoft.SoftwarePlan resource provider.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.SoftwarePlan/operations",
      operationId: "Operations_List",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(
          listOperationsSchema,
          input,
          async (parsed): Promise<OperationList> => client.listOperations(parsed.scope)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SoftwarePlanClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SoftwarePlanClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SoftwarePlanClient());
