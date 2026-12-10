import { z } from "zod";
import {
  ApiError,
  SourceControlClient,
  type SourceControl,
  type SourceControlListResult,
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

/** Semantic MCP server exposing every operation of the Source Control API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-automation-sourcecontrol-2017-05-15-preview-swagger";
const SERVER_VERSION = "0.0.1";

const SOURCE_CONTROLS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/sourceControls";
const SOURCE_CONTROL_PATH = `${SOURCE_CONTROLS_PATH}/{sourceControlName}`;

const securityTokenSchema = z
  .object({
    accessToken: z.string().max(1024).optional().describe("The access token."),
    refreshToken: z.string().max(1024).optional().describe("The refresh token."),
    tokenType: z
      .enum(["PersonalAccessToken", "Oauth"])
      .optional()
      .describe("The token type. Must be either PersonalAccessToken or Oauth."),
  })
  .strict()
  .describe("The authorization token for the repo of the source control.");

const scopeShape = {
  subscriptionId: z
    .string()
    .min(1)
    .describe(
      "Gets subscription credentials which uniquely identify a Microsoft Azure subscription. The subscription ID forms part of the URI for every service call."
    ),
  resourceGroupName: z
    .string()
    .min(1)
    .max(90)
    .regex(/^[-\w._]+$/)
    .describe("Name of an Azure Resource group."),
  automationAccountName: z.string().min(1).describe("The name of the automation account."),
};

const listSchema = z
  .object({
    ...scopeShape,
    filter: z.string().optional().describe("The filter to apply on the operation."),
  })
  .strict();

const nameSchema = z
  .object({
    ...scopeShape,
    sourceControlName: z.string().min(1).describe("The name of the source control."),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...scopeShape,
    sourceControlName: z.string().min(1).describe("The name of the source control."),
    properties: z
      .object({
        autoSync: z.boolean().optional().describe("The auto async of the source control. Default is false."),
        branch: z
          .string()
          .max(255)
          .optional()
          .describe("The repo branch of the source control. Include branch as empty string for VsoTfvc."),
        description: z.string().max(512).optional().describe("The user description of the source control."),
        folderPath: z
          .string()
          .max(255)
          .optional()
          .describe("The folder path of the source control. Path must be relative."),
        publishRunbook: z.boolean().optional().describe("The auto publish of the source control. Default is true."),
        repoUrl: z.string().max(2000).optional().describe("The repo url of the source control."),
        securityToken: securityTokenSchema.optional(),
        sourceType: z
          .enum(["VsoGit", "VsoTfvc", "GitHub"])
          .optional()
          .describe("The source type. Must be one of VsoGit, VsoTfvc, GitHub, case sensitive."),
      })
      .strict()
      .describe("The properties of the create source control operation."),
  })
  .strict();

const updateSchema = z
  .object({
    ...scopeShape,
    sourceControlName: z.string().min(1).describe("The name of the source control."),
    properties: z
      .object({
        autoSync: z.boolean().optional().describe("The auto sync of the source control. Default is false."),
        branch: z.string().optional().describe("The repo branch of the source control."),
        description: z.string().optional().describe("The user description of the source control."),
        folderPath: z
          .string()
          .optional()
          .describe("The folder path of the source control. Path must be relative."),
        publishRunbook: z.boolean().optional().describe("The auto publish of the source control. Default is true."),
        securityToken: securityTokenSchema.optional(),
      })
      .strict()
      .optional()
      .describe("The properties of the update source control."),
  })
  .strict();

const sourceControlSchema: z.ZodType<SourceControl> = z
  .object({
    id: z.string().optional().describe("Fully qualified resource Id for the resource."),
    name: z.string().optional().describe("The name of the resource."),
    type: z.string().optional().describe("The type of the resource."),
    properties: z
      .object({
        autoSync: z.boolean().optional(),
        branch: z.string().optional(),
        creationTime: z.string().optional(),
        description: z.string().optional(),
        folderPath: z.string().optional(),
        lastModifiedTime: z.string().optional(),
        publishRunbook: z.boolean().optional(),
        repoUrl: z.string().optional(),
        sourceType: z.enum(["VsoGit", "VsoTfvc", "GitHub"]).optional(),
      })
      .optional()
      .describe("The properties of the source control."),
  })
  .describe("Definition of the source control.");

const listResultSchema: z.ZodType<SourceControlListResult> = z
  .object({
    nextLink: z.string().optional().describe("The next link."),
    value: z.array(sourceControlSchema).optional().describe("The list of source controls."),
  })
  .describe("The response model for the list source controls operation.");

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
export function createMcpTools(client: SourceControlClient): readonly McpTool[] {
  return [
    {
      name: "source_control_list_by_automation_account",
      description:
        "Retrieve the source controls configured on an Azure Automation account, optionally filtered with an OData $filter expression.",
      method: "GET",
      path: SOURCE_CONTROLS_PATH,
      operationId: "SourceControl_ListByAutomationAccount",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<SourceControlListResult> =>
          client.listByAutomationAccount({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            filter: parsed.filter,
          })
        ),
    },
    {
      name: "source_control_get",
      description: "Retrieve the source control identified by source control name.",
      method: "GET",
      path: SOURCE_CONTROL_PATH,
      operationId: "SourceControl_Get",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed): Promise<SourceControl> =>
          client.get({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            sourceControlName: parsed.sourceControlName,
          })
        ),
    },
    {
      name: "source_control_create_or_update",
      description:
        "Create or replace a source control on an Azure Automation account, linking it to a GitHub, VsoGit or VsoTfvc repository.",
      method: "PUT",
      path: SOURCE_CONTROL_PATH,
      operationId: "SourceControl_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<SourceControl> =>
          client.createOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            sourceControlName: parsed.sourceControlName,
            body: { properties: parsed.properties },
          })
        ),
    },
    {
      name: "source_control_update",
      description: "Update the mutable properties (branch, folder path, auto sync, token) of a source control.",
      method: "PATCH",
      path: SOURCE_CONTROL_PATH,
      operationId: "SourceControl_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<SourceControl> =>
          client.update({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            sourceControlName: parsed.sourceControlName,
            body: { properties: parsed.properties },
          })
        ),
    },
    {
      name: "source_control_delete",
      description: "Delete the source control from the automation account.",
      method: "DELETE",
      path: SOURCE_CONTROL_PATH,
      operationId: "SourceControl_Delete",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed): Promise<{ deleted: boolean }> => {
          await client.delete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            sourceControlName: parsed.sourceControlName,
          });
          return { deleted: true };
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SourceControlClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SourceControlClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SourceControlClient());

/** Response schemas exported for consumers that validate MCP payloads. */
export const SOURCE_CONTROL_RESPONSE_SCHEMA = sourceControlSchema;
export const SOURCE_CONTROL_LIST_RESPONSE_SCHEMA = listResultSchema;
