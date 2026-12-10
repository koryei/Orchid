import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type OperationListResult,
  type Pipeline,
  type PipelineListResult,
  type PipelineTemplateDefinitionListResult,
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

/** Semantic MCP server exposing every operation of the Azure DevOps RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-devops-2019-07-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.DevOps/operations";
const TEMPLATES_PATH = "/providers/Microsoft.DevOps/pipelineTemplateDefinitions";
const SUB_PIPELINES_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.DevOps/pipelines";
const RG_PIPELINES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevOps/pipelines";
const PIPELINE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevOps/pipelines/{pipelineName}";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-07-01-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Unique identifier of the Azure subscription (GUID-formatted string)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("Name of the resource group within the Azure subscription");

const pipelineNameSchema = z
  .string()
  .min(1)
  .describe("The name of the Azure Pipeline resource");

const authorizationSchema = z
  .object({
    authorizationType: z.literal("personalAccessToken").describe("Type of authorization"),
    parameters: z.record(z.string()).optional().describe("Authorization parameters"),
  })
  .strict();

const codeRepositorySchema = z
  .object({
    authorization: authorizationSchema.optional(),
    defaultBranch: z.string().describe("Default branch used for Continuous Integration"),
    id: z.string().describe("Unique immutable identifier of the code repository"),
    properties: z.record(z.string()).optional().describe("Repository-specific properties"),
    repositoryType: z.enum(["gitHub", "vstsGit"]).describe("Type of code repository"),
  })
  .strict();

const templateSchema = z
  .object({
    id: z.string().min(1).describe("Unique identifier of the pipeline template"),
    parameters: z.record(z.string()).optional().describe("Dictionary of template input parameters"),
  })
  .strict();

const bootstrapConfigurationSchema = z
  .object({
    repository: codeRepositorySchema.optional(),
    template: templateSchema,
  })
  .strict();

const nameReferenceSchema = z.object({ name: z.string().min(1) }).passthrough();

const pipelinePropertiesSchema = z
  .object({
    bootstrapConfiguration: bootstrapConfigurationSchema,
    organization: nameReferenceSchema,
    project: nameReferenceSchema,
  })
  .passthrough();

const pipelineBodySchema = z
  .object({
    location: z.string().optional().describe("Resource Location"),
    properties: pipelinePropertiesSchema,
    tags: z.record(z.string()).optional().describe("Resource Tags"),
  })
  .passthrough()
  .describe("The Azure Pipeline to create or update");

const pipelineUpdateBodySchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Tags to set on the Azure Pipeline"),
  })
  .strict()
  .describe("The request payload containing the properties to update");

const providerListSchema = z.object({ apiVersion: apiVersionSchema }).strict();

const bySubscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const byResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const pipelineSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    pipelineName: pipelineNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = pipelineSchema
  .extend({ body: pipelineBodySchema })
  .strict();

const updateSchema = pipelineSchema
  .extend({ body: pipelineUpdateBodySchema })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
      name: "operations_list",
      description:
        "Lists all the operations supported by the Microsoft.DevOps resource provider from GET " +
        `${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: providerListSchema,
      handler: (input) =>
        run(providerListSchema, input, async (parsed): Promise<OperationListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "pipeline_template_definitions_list",
      description:
        "Lists all pipeline templates which can be used to configure an Azure Pipeline from GET " +
        `${TEMPLATES_PATH}.`,
      method: "GET",
      path: TEMPLATES_PATH,
      operationId: "PipelineTemplateDefinitions_List",
      inputSchema: providerListSchema,
      handler: (input) =>
        run(providerListSchema, input, async (parsed): Promise<PipelineTemplateDefinitionListResult> =>
          client.pipelineTemplateDefinitionsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "pipelines_list_by_subscription",
      description: `Lists all Azure Pipelines under the specified subscription from GET ${SUB_PIPELINES_PATH}.`,
      method: "GET",
      path: SUB_PIPELINES_PATH,
      operationId: "Pipelines_ListBySubscription",
      inputSchema: bySubscriptionSchema,
      handler: (input) =>
        run(bySubscriptionSchema, input, async (parsed): Promise<PipelineListResult> =>
          client.pipelinesListBySubscription({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "pipelines_list_by_resource_group",
      description: `Lists all Azure Pipelines under the specified resource group from GET ${RG_PIPELINES_PATH}.`,
      method: "GET",
      path: RG_PIPELINES_PATH,
      operationId: "Pipelines_ListByResourceGroup",
      inputSchema: byResourceGroupSchema,
      handler: (input) =>
        run(byResourceGroupSchema, input, async (parsed): Promise<PipelineListResult> =>
          client.pipelinesListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "pipelines_get",
      description: `Gets an existing Azure Pipeline from GET ${PIPELINE_PATH}.`,
      method: "GET",
      path: PIPELINE_PATH,
      operationId: "Pipelines_Get",
      inputSchema: pipelineSchema,
      handler: (input) =>
        run(pipelineSchema, input, async (parsed): Promise<Pipeline> =>
          client.pipelinesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            pipelineName: parsed.pipelineName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "pipelines_create_or_update",
      description: `Creates or updates an Azure Pipeline from PUT ${PIPELINE_PATH}.`,
      method: "PUT",
      path: PIPELINE_PATH,
      operationId: "Pipelines_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<Pipeline> =>
          client.pipelinesCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              pipelineName: parsed.pipelineName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "pipelines_update",
      description:
        `Updates the properties of an Azure Pipeline (currently only tags) from PATCH ${PIPELINE_PATH}.`,
      method: "PATCH",
      path: PIPELINE_PATH,
      operationId: "Pipelines_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<Pipeline> =>
          client.pipelinesUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              pipelineName: parsed.pipelineName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "pipelines_delete",
      description: `Deletes an Azure Pipeline from DELETE ${PIPELINE_PATH}.`,
      method: "DELETE",
      path: PIPELINE_PATH,
      operationId: "Pipelines_Delete",
      inputSchema: pipelineSchema,
      handler: (input) =>
        run(pipelineSchema, input, async (parsed): Promise<undefined> =>
          client.pipelinesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            pipelineName: parsed.pipelineName,
            apiVersion: parsed.apiVersion,
          })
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
