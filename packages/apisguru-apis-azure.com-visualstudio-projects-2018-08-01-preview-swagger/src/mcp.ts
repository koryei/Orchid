import { z } from "zod";
import {
  VisualStudioProjectsClient,
  ApiError,
  type ProjectResource,
  type ProjectResourceListResult,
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

/** Semantic MCP server exposing every operation of the Visual Studio Projects API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-visualstudio-projects-2018-08-01-preview-swagger";
const SERVER_VERSION = "0.0.1";
const ACCOUNT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project";
const PROJECT_PATH = `${ACCOUNT_PATH}/{resourceName}`;

const accountParams = {
  subscriptionId: z.string().min(1).describe("The Azure subscription identifier."),
  resourceGroupName: z
    .string()
    .min(1)
    .describe("Name of the resource group within the Azure subscription."),
  rootResourceName: z.string().min(1).describe("Name of the Team Services account."),
  apiVersion: z
    .string()
    .min(1)
    .optional()
    .describe("API version override; defaults to 2018-08-01-preview."),
};

const projectParams = {
  ...accountParams,
  resourceName: z.string().min(1).describe("Name of the Team Services project."),
};

const tagsSchema = z.record(z.string()).describe("The custom tags to be set on the resource.");

const pipelineBootstrapConfigurationSchema = z
  .object({
    name: z.string().min(1).describe("Name of the bootstrap configuration."),
    templateId: z
      .string()
      .min(1)
      .describe("Identifier of the pipeline template used for configuring pipeline."),
    templateParameters: z
      .record(z.string())
      .optional()
      .describe("Dictionary of inputs used for configuring pipeline."),
  })
  .describe("Bootstrap configuration for a CI/CD pipeline.");

const projectResourceSchema = z
  .object({
    id: z.string().optional().describe("Unique identifier of the resource."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    location: z.string().optional().describe("Resource location."),
    tags: tagsSchema.optional(),
    kind: z
      .enum(["project", "bootstrappedProject"])
      .optional()
      .describe("Kind of project resource."),
    properties: z
      .object({
        ownerUpn: z.string().optional().describe("Optional UPN of the owner of the project."),
        processTemplateId: z
          .enum(["Scrum", "Agile", "Cmmi"])
          .optional()
          .describe("Process template to use in the project."),
        versionControlOption: z
          .enum(["Git", "Tfvc"])
          .optional()
          .describe("Version control to use for the default repository created in the project."),
        tfsUniqueIdentifier: z
          .string()
          .optional()
          .describe("Unique identifier of the VSTS project."),
        pipelineBootstrapConfigurations: z
          .array(pipelineBootstrapConfigurationSchema)
          .optional()
          .describe("Bootstrap configuration for pipelines in Team Project."),
      })
      .optional()
      .describe("Custom properties of project resource."),
  })
  .describe("A Visual Studio Team Services project resource body.");

const listInputSchema = z.object(accountParams).strict();
const getInputSchema = z.object(projectParams).strict();
const updateInputSchema = z
  .object({
    ...projectParams,
    tags: tagsSchema.optional(),
    pipelineBootstrapConfigurations: z.array(pipelineBootstrapConfigurationSchema).optional(),
  })
  .strict();
const createOrUpdateInputSchema = z
  .object({
    ...projectParams,
    validating: z
      .string()
      .optional()
      .describe("This parameter is ignored and should be set to an empty string."),
    resource: projectResourceSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
export function createMcpTools(client: VisualStudioProjectsClient): readonly McpTool[] {
  return [
    {
      name: "projects_list_by_account_resource",
      description:
        "Gets all Visual Studio Team Services project resources created in the specified Team Services account.",
      method: "GET",
      path: ACCOUNT_PATH,
      operationId: "Projects_ListByAccountResource",
      inputSchema: listInputSchema,
      handler: (input) =>
        run(
          listInputSchema,
          input,
          async (parsed): Promise<ProjectResourceListResult> => client.listByAccountResource(parsed)
        ),
    },
    {
      name: "projects_get",
      description: "Gets the details of a Team Services project resource.",
      method: "GET",
      path: PROJECT_PATH,
      operationId: "Projects_Get",
      inputSchema: getInputSchema,
      handler: (input) =>
        run(getInputSchema, input, async (parsed): Promise<ProjectResource> => client.get(parsed)),
    },
    {
      name: "projects_update",
      description: "Updates the tags of the specified Team Services project.",
      method: "PATCH",
      path: PROJECT_PATH,
      operationId: "Projects_Update",
      inputSchema: updateInputSchema,
      handler: (input) =>
        run(updateInputSchema, input, async (parsed): Promise<ProjectResource> => {
          const { tags, pipelineBootstrapConfigurations, ...params } = parsed;
          return client.update(params, {
            tags,
            properties:
              pipelineBootstrapConfigurations === undefined
                ? undefined
                : { pipelineBootstrapConfigurations },
          });
        }),
    },
    {
      name: "projects_create_or_update",
      description:
        "Creates or updates a Team Services project in the collection with the specified name. VersionControlOption and ProcessTemplateId must be specified in the resource properties.",
      method: "PUT",
      path: PROJECT_PATH,
      operationId: "Projects_CreateOrUpdate",
      inputSchema: createOrUpdateInputSchema,
      handler: (input) =>
        run(createOrUpdateInputSchema, input, async (parsed): Promise<ProjectResource> => {
          const { resource, ...params } = parsed;
          return client.createOrUpdate(params, resource);
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: VisualStudioProjectsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new VisualStudioProjectsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new VisualStudioProjectsClient());
