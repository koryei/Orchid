import { z } from "zod";
import {
  ApiError,
  ImageBuilderClient,
  type ImageTemplate,
  type ImageTemplateListResult,
  type ImageTemplateUpdateParameters,
  type OperationListResult,
  type RunOutput,
  type RunOutputCollection,
  type RunTemplateResult,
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

const SERVER_NAME = "apisguru-apis-azure.com-imagebuilder-2018-02-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const TEMPLATES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VirtualMachineImages/imageTemplates/{imageTemplateName}";

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group in which the image template lives.");
const imageTemplateNameSchema = z
  .string()
  .min(1)
  .regex(/^[A-Za-z0-9-_]{1,64}$/)
  .describe("The name of the image template (1-64 letters, digits, dashes or underscores).");
const runOutputNameSchema = z
  .string()
  .min(1)
  .regex(/^[A-Za-z0-9-_]{1,64}$/)
  .describe("The name of the run output (1-64 letters, digits, dashes or underscores).");

const templateKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    imageTemplateName: imageTemplateNameSchema,
  })
  .strict();

const resourceSchema = z
  .object({
    id: z.string().optional().describe("Resource Id."),
    location: z.string().min(1).describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Resource type."),
  })
  .strict();

const sourceSchema = z
  .object({
    type: z.string().min(1).describe("The type of the source image, e.g. ISO or PlatformImage."),
  })
  .passthrough()
  .describe("The base image source of the template.");

const customizerSchema = z
  .object({
    name: z.string().optional().describe("Friendly name of the customization step."),
    type: z.string().min(1).describe("The customization tool, e.g. shell."),
  })
  .passthrough()
  .describe("One customization step applied to the image.");

const distributorSchema = z
  .object({
    artifactTags: z.record(z.string()).optional().describe("Tags applied to the produced artifact."),
    runOutputName: imageTemplateNameSchema.describe("Name of the associated run output."),
    type: z.string().min(1).describe("The distribution type, e.g. managedImage or sharedImage."),
  })
  .passthrough()
  .describe("One distribution target for the produced image.");

const imageTemplateSchema = resourceSchema
  .extend({
    properties: z
      .object({
        customize: z.array(customizerSchema).optional().describe("Customization steps for the image."),
        distribute: z.array(distributorSchema).min(1).describe("Distribution targets for the image."),
        source: sourceSchema,
      })
      .strict()
      .describe("The image template properties."),
  })
  .strict();

const updateParametersSchema = z
  .object({
    tags: z.record(z.string()).optional().describe("The user-specified tags for the image template."),
  })
  .strict();

const listOperationsSchema = z.object({}).strict();
const listBySubscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();
const listByResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
  })
  .strict();
const createOrUpdateSchema = templateKeySchema
  .extend({ body: imageTemplateSchema.describe("Parameters supplied to create the image template.") })
  .strict();
const updateSchema = templateKeySchema
  .extend({ body: updateParametersSchema.describe("The tags to update on the image template.") })
  .strict();
const runOutputKeySchema = templateKeySchema
  .extend({ runOutputName: runOutputNameSchema })
  .strict();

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
export function createMcpTools(client: ImageBuilderClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists the available operations of the Microsoft.VirtualMachineImages provider.",
      method: "GET",
      path: "/providers/Microsoft.VirtualMachineImages/operations",
      operationId: "Operations_List",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(
          listOperationsSchema,
          input,
          async (): Promise<OperationListResult> => client.listOperations()
        ),
    },
    {
      name: "image_templates_list",
      description: "Gets information about the VM image templates associated with the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.VirtualMachineImages/imageTemplates",
      operationId: "VirtualMachineImageTemplate_List",
      inputSchema: listBySubscriptionSchema,
      handler: (input) =>
        run(
          listBySubscriptionSchema,
          input,
          async (parsed): Promise<ImageTemplateListResult> =>
            client.listImageTemplates(parsed.subscriptionId)
        ),
    },
    {
      name: "image_templates_list_by_resource_group",
      description: "Gets information about the VM image templates associated with the resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VirtualMachineImages/imageTemplates",
      operationId: "VirtualMachineImageTemplate_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(
          listByResourceGroupSchema,
          input,
          async (parsed): Promise<ImageTemplateListResult> =>
            client.listImageTemplatesByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "image_templates_delete",
      description: "Deletes a virtual machine image template.",
      method: "DELETE",
      path: TEMPLATES_PATH,
      operationId: "VirtualMachineImageTemplate_Delete",
      inputSchema: templateKeySchema,
      handler: (input) =>
        run(templateKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteImageTemplate(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.imageTemplateName
          );
          return null;
        }),
    },
    {
      name: "image_templates_get",
      description: "Gets information about one virtual machine image template.",
      method: "GET",
      path: TEMPLATES_PATH,
      operationId: "VirtualMachineImageTemplate_Get",
      inputSchema: templateKeySchema,
      handler: (input) =>
        run(
          templateKeySchema,
          input,
          async (parsed): Promise<ImageTemplate> =>
            client.getImageTemplate(parsed.subscriptionId, parsed.resourceGroupName, parsed.imageTemplateName)
        ),
    },
    {
      name: "image_templates_update",
      description: "Updates the tags of an existing virtual machine image template.",
      method: "PATCH",
      path: TEMPLATES_PATH,
      operationId: "VirtualMachineImageTemplate_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(
          updateSchema,
          input,
          async (parsed): Promise<ImageTemplate> =>
            client.updateImageTemplate(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.imageTemplateName,
              parsed.body as ImageTemplateUpdateParameters
            )
        ),
    },
    {
      name: "image_templates_create_or_update",
      description: "Creates or updates a virtual machine image template.",
      method: "PUT",
      path: TEMPLATES_PATH,
      operationId: "VirtualMachineImageTemplate_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<ImageTemplate> =>
            client.createOrUpdateImageTemplate(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.imageTemplateName,
              parsed.body as ImageTemplate
            )
        ),
    },
    {
      name: "image_templates_run",
      description: "Creates artifacts from an existing image template (asynchronous).",
      method: "POST",
      path: `${TEMPLATES_PATH}/run`,
      operationId: "VirtualMachineImageTemplate_run",
      inputSchema: templateKeySchema,
      handler: (input) =>
        run(
          templateKeySchema,
          input,
          async (parsed): Promise<RunTemplateResult> =>
            client.runImageTemplate(parsed.subscriptionId, parsed.resourceGroupName, parsed.imageTemplateName)
        ),
    },
    {
      name: "image_templates_list_run_outputs",
      description: "Lists all run outputs for the specified image template resource.",
      method: "GET",
      path: `${TEMPLATES_PATH}/runOutputs`,
      operationId: "VirtualMachineImageTemplate_ListRunOutputs",
      inputSchema: templateKeySchema,
      handler: (input) =>
        run(
          templateKeySchema,
          input,
          async (parsed): Promise<RunOutputCollection> =>
            client.listRunOutputs(parsed.subscriptionId, parsed.resourceGroupName, parsed.imageTemplateName)
        ),
    },
    {
      name: "image_templates_get_run_output",
      description: "Gets the specified run output for the specified image template resource.",
      method: "GET",
      path: `${TEMPLATES_PATH}/runOutputs/{runOutputName}`,
      operationId: "VirtualMachineImageTemplate_GetRunOutput",
      inputSchema: runOutputKeySchema,
      handler: (input) =>
        run(
          runOutputKeySchema,
          input,
          async (parsed): Promise<RunOutput> =>
            client.getRunOutput(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.imageTemplateName,
              parsed.runOutputName
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ImageBuilderClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ImageBuilderClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ImageBuilderClient());
