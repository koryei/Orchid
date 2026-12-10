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

const SERVER_NAME = "apisguru-apis-azure.com-imagebuilder-2019-05-01-preview-swagger";
const SERVER_VERSION = "2019-05-01-preview";

const subscriptionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; falls back to the client default when omitted");

const resourceGroupSchema = z.string().min(1).describe("Name of the Azure resource group");

const templateNameSchema = z
  .string()
  .min(1)
  .regex(/^[A-Za-z0-9-_.]{1,64}$/, "must match ^[A-Za-z0-9-_.]{1,64}$")
  .describe("Name of the image template");

const runOutputNameSchema = z
  .string()
  .min(1)
  .regex(/^[A-Za-z0-9-_.]{1,64}$/, "must match ^[A-Za-z0-9-_.]{1,64}$")
  .describe("Name of the run output artifact");

const identitySchema = z
  .object({
    type: z.enum(["UserAssigned", "None"]).optional(),
    userAssignedIdentities: z.record(z.record(z.string())).optional(),
  })
  .strict()
  .describe("Managed identity configuration for the template");

const listOperationsSchema = z.object({}).strict();

const listBySubscriptionSchema = z.object({ subscriptionId: subscriptionSchema }).strict();

const listByResourceGroupSchema = z
  .object({ resourceGroupName: resourceGroupSchema, subscriptionId: subscriptionSchema })
  .strict();

const templateTargetSchema = z
  .object({
    resourceGroupName: resourceGroupSchema,
    imageTemplateName: templateNameSchema,
    subscriptionId: subscriptionSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    resourceGroupName: resourceGroupSchema,
    imageTemplateName: templateNameSchema,
    subscriptionId: subscriptionSchema,
    location: z.string().min(1).describe("Azure location, e.g. westus"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    properties: z
      .record(z.unknown())
      .describe("Image template properties: source, distribute, customize, vmProfile, buildTimeoutInMinutes"),
    identity: identitySchema.optional(),
  })
  .strict();

const updateSchema = z
  .object({
    resourceGroupName: resourceGroupSchema,
    imageTemplateName: templateNameSchema,
    subscriptionId: subscriptionSchema,
    tags: z.record(z.string()).optional().describe("Replacement tag set for the template"),
    identity: identitySchema.optional(),
  })
  .strict();

const getRunOutputSchema = z
  .object({
    resourceGroupName: resourceGroupSchema,
    imageTemplateName: templateNameSchema,
    runOutputName: runOutputNameSchema,
    subscriptionId: subscriptionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "accepted" }] };
  }
  return { content: [{ type: "text", text: typeof data === "string" ? data : JSON.stringify(data) }] };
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

const TEMPLATE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VirtualMachineImages/imageTemplates";
const TEMPLATE_ITEM_PATH = `${TEMPLATE_PATH}/{imageTemplateName}`;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "List every REST operation the Microsoft.VirtualMachineImages provider supports.",
      method: "GET",
      path: "/providers/Microsoft.VirtualMachineImages/operations",
      operationId: "Operations_List",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (): Promise<OperationListResult> => client.listOperations()),
    },
    {
      name: "image_templates_list_by_subscription",
      description: "List the VM image templates that exist in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.VirtualMachineImages/imageTemplates",
      operationId: "VirtualMachineImageTemplates_List",
      inputSchema: listBySubscriptionSchema,
      handler: (input) =>
        run(listBySubscriptionSchema, input, async (parsed): Promise<ImageTemplateListResult> =>
          client.listImageTemplatesBySubscription(parsed.subscriptionId)
        ),
    },
    {
      name: "image_templates_list_by_resource_group",
      description: "List the VM image templates that exist in a resource group.",
      method: "GET",
      path: TEMPLATE_PATH,
      operationId: "VirtualMachineImageTemplates_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(listByResourceGroupSchema, input, async (parsed): Promise<ImageTemplateListResult> =>
          client.listImageTemplatesByResourceGroup(parsed.resourceGroupName, parsed.subscriptionId)
        ),
    },
    {
      name: "image_templates_delete",
      description: "Delete a VM image template and everything it created.",
      method: "DELETE",
      path: TEMPLATE_ITEM_PATH,
      operationId: "VirtualMachineImageTemplates_Delete",
      inputSchema: templateTargetSchema,
      handler: (input) =>
        run(templateTargetSchema, input, async (parsed): Promise<void> =>
          client.deleteImageTemplate(parsed.resourceGroupName, parsed.imageTemplateName, parsed.subscriptionId)
        ),
    },
    {
      name: "image_templates_get",
      description: "Get a single VM image template by resource group and name.",
      method: "GET",
      path: TEMPLATE_ITEM_PATH,
      operationId: "VirtualMachineImageTemplates_Get",
      inputSchema: templateTargetSchema,
      handler: (input) =>
        run(templateTargetSchema, input, async (parsed): Promise<ImageTemplate> =>
          client.getImageTemplate(parsed.resourceGroupName, parsed.imageTemplateName, parsed.subscriptionId)
        ),
    },
    {
      name: "image_templates_update",
      description: "Update the tags or managed identity of an existing VM image template.",
      method: "PATCH",
      path: TEMPLATE_ITEM_PATH,
      operationId: "VirtualMachineImageTemplates_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<ImageTemplate> => {
          const body: ImageTemplateUpdateParameters = { tags: parsed.tags, identity: parsed.identity };
          return client.updateImageTemplate(
            parsed.resourceGroupName,
            parsed.imageTemplateName,
            body,
            parsed.subscriptionId
          );
        }),
    },
    {
      name: "image_templates_create_or_update",
      description: "Create a new VM image template or replace an existing one.",
      method: "PUT",
      path: TEMPLATE_ITEM_PATH,
      operationId: "VirtualMachineImageTemplates_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<ImageTemplate> => {
          const body: ImageTemplate = {
            location: parsed.location,
            tags: parsed.tags,
            identity: parsed.identity,
            properties: parsed.properties,
          };
          return client.createOrUpdateImageTemplate(
            parsed.resourceGroupName,
            parsed.imageTemplateName,
            body,
            parsed.subscriptionId
          );
        }),
    },
    {
      name: "image_templates_run",
      description: "Start a build that turns an existing image template into image artifacts.",
      method: "POST",
      path: `${TEMPLATE_ITEM_PATH}/run`,
      operationId: "VirtualMachineImageTemplates_Run",
      inputSchema: templateTargetSchema,
      handler: (input) =>
        run(templateTargetSchema, input, async (parsed): Promise<void> =>
          client.runImageTemplate(parsed.resourceGroupName, parsed.imageTemplateName, parsed.subscriptionId)
        ),
    },
    {
      name: "image_templates_list_run_outputs",
      description: "List every artifact produced by the most recent run of an image template.",
      method: "GET",
      path: `${TEMPLATE_ITEM_PATH}/runOutputs`,
      operationId: "VirtualMachineImageTemplates_ListRunOutputs",
      inputSchema: templateTargetSchema,
      handler: (input) =>
        run(templateTargetSchema, input, async (parsed): Promise<RunOutputCollection> =>
          client.listRunOutputs(parsed.resourceGroupName, parsed.imageTemplateName, parsed.subscriptionId)
        ),
    },
    {
      name: "image_templates_get_run_output",
      description: "Get one run output artifact of an image template by name.",
      method: "GET",
      path: `${TEMPLATE_ITEM_PATH}/runOutputs/{runOutputName}`,
      operationId: "VirtualMachineImageTemplates_GetRunOutput",
      inputSchema: getRunOutputSchema,
      handler: (input) =>
        run(getRunOutputSchema, input, async (parsed): Promise<RunOutput> =>
          client.getRunOutput(
            parsed.resourceGroupName,
            parsed.imageTemplateName,
            parsed.runOutputName,
            parsed.subscriptionId
          )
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
