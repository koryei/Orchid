import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ImageTemplate,
  type ImageTemplateListResult,
  type ImageTemplateUpdateParameters,
  type OperationListResult,
  type RunOutput,
  type RunOutputCollection,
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

/** Semantic MCP server exposing every operation of the Image Builder API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-imagebuilder-2019-02-01-preview-swagger";
const SERVER_VERSION = "2019-02-01-preview";

const TEMPLATE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VirtualMachineImages/imageTemplates/{imageTemplateName}";

const emptySchema = z.object({}).strict();

const subscriptionSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Azure subscription id used in the request URI"),
  })
  .strict();

const listByGroupSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Azure subscription id used in the request URI"),
    resourceGroupName: z.string().min(1).describe("Name of the Azure resource group"),
  })
  .strict();

const templateSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Azure subscription id used in the request URI"),
    resourceGroupName: z.string().min(1).describe("Name of the Azure resource group"),
    imageTemplateName: z.string().min(1).max(64).describe("Name of the image template"),
  })
  .strict();

const runOutputSchema = templateSchema
  .extend({
    runOutputName: z.string().min(1).max(64).describe("Name of the run output"),
  })
  .strict();

const templateBodySchema = z
  .object({
    location: z.string().min(1).describe("Azure region of the image template"),
    tags: z.record(z.string()).optional().describe("User-specified tags"),
    properties: z.record(z.unknown()).optional().describe("Image template properties (source, customize, distribute)"),
    identity: z.record(z.unknown()).optional().describe("Managed identity used by the image template"),
  })
  .strict();

const createOrUpdateSchema = templateSchema
  .extend({
    body: templateBodySchema.describe("Image template definition to create or update"),
  })
  .strict();

const updateSchema = templateSchema
  .extend({
    tags: z.record(z.string()).describe("Tags to apply to the image template"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "ok" }] };
  }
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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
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
      description: "Lists available operations for the Microsoft.VirtualMachineImages resource provider.",
      method: "GET",
      path: "/providers/Microsoft.VirtualMachineImages/operations",
      operationId: "Operations_List",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<OperationListResult> => client.listOperations()),
    },
    {
      name: "virtual_machine_image_templates_list",
      description: "Gets information about the VM image templates associated with the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.VirtualMachineImages/imageTemplates",
      operationId: "VirtualMachineImageTemplates_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<ImageTemplateListResult> =>
          client.listImageTemplates(parsed.subscriptionId)
        ),
    },
    {
      name: "virtual_machine_image_templates_list_by_resource_group",
      description: "Gets information about the VM image templates associated with the specified resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VirtualMachineImages/imageTemplates",
      operationId: "VirtualMachineImageTemplates_ListByResourceGroup",
      inputSchema: listByGroupSchema,
      handler: (input) =>
        run(listByGroupSchema, input, async (parsed): Promise<ImageTemplateListResult> =>
          client.listImageTemplatesByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "virtual_machine_image_templates_delete",
      description: "Deletes a virtual machine image template.",
      method: "DELETE",
      path: TEMPLATE_PATH,
      operationId: "VirtualMachineImageTemplates_Delete",
      inputSchema: templateSchema,
      handler: (input) => run(templateSchema, input, async (parsed) => client.deleteImageTemplate(parsed)),
    },
    {
      name: "virtual_machine_image_templates_get",
      description: "Gets information about a virtual machine image template.",
      method: "GET",
      path: TEMPLATE_PATH,
      operationId: "VirtualMachineImageTemplates_Get",
      inputSchema: templateSchema,
      handler: (input) =>
        run(templateSchema, input, async (parsed): Promise<ImageTemplate> => client.getImageTemplate(parsed)),
    },
    {
      name: "virtual_machine_image_templates_update",
      description: "Updates the tags of a virtual machine image template.",
      method: "PATCH",
      path: TEMPLATE_PATH,
      operationId: "VirtualMachineImageTemplates_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<ImageTemplate> => {
          const body: ImageTemplateUpdateParameters = { tags: parsed.tags };
          return client.updateImageTemplate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              imageTemplateName: parsed.imageTemplateName,
            },
            body
          );
        }),
    },
    {
      name: "virtual_machine_image_templates_create_or_update",
      description: "Creates or updates a virtual machine image template.",
      method: "PUT",
      path: TEMPLATE_PATH,
      operationId: "VirtualMachineImageTemplates_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<ImageTemplate> => {
          const body: ImageTemplate = parsed.body;
          return client.createOrUpdateImageTemplate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              imageTemplateName: parsed.imageTemplateName,
            },
            body
          );
        }),
    },
    {
      name: "virtual_machine_image_templates_run",
      description: "Creates artifacts from an existing image template.",
      method: "POST",
      path: `${TEMPLATE_PATH}/run`,
      operationId: "VirtualMachineImageTemplates_Run",
      inputSchema: templateSchema,
      handler: (input) => run(templateSchema, input, async (parsed) => client.runImageTemplate(parsed)),
    },
    {
      name: "virtual_machine_image_templates_list_run_outputs",
      description: "Lists all run outputs for the specified image template resource.",
      method: "GET",
      path: `${TEMPLATE_PATH}/runOutputs`,
      operationId: "VirtualMachineImageTemplates_ListRunOutputs",
      inputSchema: templateSchema,
      handler: (input) =>
        run(templateSchema, input, async (parsed): Promise<RunOutputCollection> => client.listRunOutputs(parsed)),
    },
    {
      name: "virtual_machine_image_templates_get_run_output",
      description: "Gets the specified run output for the specified image template resource.",
      method: "GET",
      path: `${TEMPLATE_PATH}/runOutputs/{runOutputName}`,
      operationId: "VirtualMachineImageTemplates_GetRunOutput",
      inputSchema: runOutputSchema,
      handler: (input) =>
        run(runOutputSchema, input, async (parsed): Promise<RunOutput> => client.getRunOutput(parsed)),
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
