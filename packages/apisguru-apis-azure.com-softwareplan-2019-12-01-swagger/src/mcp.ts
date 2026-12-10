import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Software Plan RP API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-softwareplan-2019-12-01-swagger";
const SERVER_VERSION = "0.0.1";

const skuSchema = z
  .object({ name: z.string().min(1).optional().describe("Name of the SKU to be applied") })
  .strict();

const benefitModelSchema = z
  .object({
    sku: skuSchema.describe("The SKU to be applied for this resource"),
    properties: z
      .object({
        provisioningState: z.string().min(1).optional(),
        createdDate: z.string().min(1).optional(),
        lastUpdatedDate: z.string().min(1).optional(),
      })
      .strict()
      .optional()
      .describe("Hybrid use benefit properties"),
    etag: z.number().int().optional().describe("Indicates the revision of the hybrid use benefit"),
    id: z.string().min(1).optional(),
    name: z.string().min(1).optional(),
    type: z.string().min(1).optional(),
  })
  .strict();

const apiVersionField = {
  apiVersion: z.string().min(1).optional().describe("Azure api-version override, e.g. 2019-12-01"),
};

const scopeField = {
  scope: z
    .string()
    .min(1)
    .describe(
      "The scope at which the operation is performed, e.g. subscriptions/{id}/resourceGroups/{rg}/providers/Microsoft.Compute/HostGroups/{hg}/hosts/{host}"
    ),
};

const planIdField = {
  planId: z.string().min(1).describe("Unique identifier for a plan (a guid)"),
};

const registerSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("The ID of the target subscription"),
    ...apiVersionField,
  })
  .strict();

const listBenefitsSchema = z
  .object({
    ...scopeField,
    ...apiVersionField,
    filter: z.string().min(1).optional().describe("Supports applying filter on the type of SKU"),
  })
  .strict();

const planSchema = z.object({ ...scopeField, ...planIdField, ...apiVersionField }).strict();

const createSchema = z
  .object({ ...scopeField, ...planIdField, ...apiVersionField, body: benefitModelSchema })
  .strict();

const updateSchema = createSchema;

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? { ok: true });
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
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "software_plan_register",
      description:
        "Register to the Microsoft.SoftwarePlan resource provider for a subscription (POST /subscriptions/{subscriptionId}/providers/Microsoft.SoftwarePlan/register).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.SoftwarePlan/register",
      operationId: "SoftwarePlan_Register",
      inputSchema: registerSchema,
      handler: (input) =>
        run(registerSchema, input, async (parsed): Promise<{ registered: boolean }> => {
          await client.register(parsed.subscriptionId, { apiVersion: parsed.apiVersion });
          return { registered: true };
        }),
    },
    {
      name: "hybrid_use_benefit_list",
      description:
        "Get all hybrid use benefits associated with an ARM resource scope (GET /{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits).",
      method: "GET",
      path: "/{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits",
      operationId: "HybridUseBenefit_List",
      inputSchema: listBenefitsSchema,
      handler: (input) =>
        run(listBenefitsSchema, input, async (parsed): Promise<HybridUseBenefitListResult> =>
          client.listHybridUseBenefits({
            scope: parsed.scope,
            apiVersion: parsed.apiVersion,
            filter: parsed.filter,
          })
        ),
    },
    {
      name: "hybrid_use_benefit_get",
      description:
        "Gets a given hybrid use benefit plan ID (GET /{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}).",
      method: "GET",
      path: "/{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}",
      operationId: "HybridUseBenefit_Get",
      inputSchema: planSchema,
      handler: (input) =>
        run(planSchema, input, async (parsed): Promise<HybridUseBenefitModel> =>
          client.getHybridUseBenefit({
            scope: parsed.scope,
            planId: parsed.planId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "hybrid_use_benefit_create",
      description:
        "Create a new hybrid use benefit under a given scope (PUT /{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}).",
      method: "PUT",
      path: "/{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}",
      operationId: "HybridUseBenefit_Create",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<HybridUseBenefitModel> =>
          client.createHybridUseBenefit(
            { scope: parsed.scope, planId: parsed.planId, apiVersion: parsed.apiVersion },
            parsed.body
          )
        ),
    },
    {
      name: "hybrid_use_benefit_update",
      description:
        "Updates an existing hybrid use benefit (PATCH /{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}).",
      method: "PATCH",
      path: "/{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}",
      operationId: "HybridUseBenefit_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<HybridUseBenefitModel> =>
          client.updateHybridUseBenefit(
            { scope: parsed.scope, planId: parsed.planId, apiVersion: parsed.apiVersion },
            parsed.body
          )
        ),
    },
    {
      name: "hybrid_use_benefit_delete",
      description:
        "Deletes a given plan ID (DELETE /{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}).",
      method: "DELETE",
      path: "/{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}",
      operationId: "HybridUseBenefit_Delete",
      inputSchema: planSchema,
      handler: (input) =>
        run(planSchema, input, async (parsed): Promise<{ deleted: boolean }> => {
          await client.deleteHybridUseBenefit({
            scope: parsed.scope,
            planId: parsed.planId,
            apiVersion: parsed.apiVersion,
          });
          return { deleted: true };
        }),
    },
    {
      name: "hybrid_use_benefit_revision_list",
      description:
        "Gets the version history of a hybrid use benefit (GET /{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}/revisions).",
      method: "GET",
      path: "/{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}/revisions",
      operationId: "HybridUseBenefitRevision_List",
      inputSchema: planSchema,
      handler: (input) =>
        run(planSchema, input, async (parsed): Promise<HybridUseBenefitListResult> =>
          client.listHybridUseBenefitRevisions({
            scope: parsed.scope,
            planId: parsed.planId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "software_plan_operations_list",
      description:
        "List all the operations of the Microsoft.SoftwarePlan provider (GET /{scope}/providers/Microsoft.SoftwarePlan/operations).",
      method: "GET",
      path: "/{scope}/providers/Microsoft.SoftwarePlan/operations",
      operationId: "Operations_List",
      inputSchema: z.object({ ...scopeField, ...apiVersionField }).strict(),
      handler: (input) =>
        run(
          z.object({ ...scopeField, ...apiVersionField }).strict(),
          input,
          async (parsed): Promise<OperationList> =>
            client.listOperations({ scope: parsed.scope, apiVersion: parsed.apiVersion })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
