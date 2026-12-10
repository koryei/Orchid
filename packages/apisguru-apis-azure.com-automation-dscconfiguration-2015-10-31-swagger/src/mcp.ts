import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DscConfiguration,
  type DscConfigurationCreateOrUpdateParameters,
  type DscConfigurationListResult,
  type DscConfigurationUpdateParameters,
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

/** Semantic MCP server exposing every operation of the DSC Configuration API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-automation-dscconfiguration-2015-10-31-swagger";
const SERVER_VERSION = "0.0.1";

const CONFIGURATIONS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/configurations";
const CONFIGURATION_PATH = `${CONFIGURATIONS_PATH}/{configurationName}`;

const accountFields = {
  subscriptionId: z.string().min(1).describe("Azure subscription id"),
  resourceGroupName: z.string().min(1).max(90).describe("Azure resource group name"),
  automationAccountName: z.string().min(1).describe("Automation account name"),
  apiVersion: z.string().min(1).optional().describe("Client api version (default 2015-10-31)"),
};

const contentHashSchema = z
  .object({
    algorithm: z.string().min(1).describe("Hash algorithm used to hash the content"),
    value: z.string().min(1).describe("Expected hash value of the content"),
  })
  .strict();

const contentSourceSchema = z
  .object({
    hash: contentHashSchema.optional(),
    type: z.enum(["embeddedContent", "uri"]).optional(),
    value: z.string().optional(),
    version: z.string().optional(),
  })
  .strict();

const parameterSchema = z
  .object({
    defaultValue: z.string().optional(),
    isMandatory: z.boolean().optional(),
    position: z.number().int().optional(),
    type: z.string().optional(),
  })
  .strict();

const createOrUpdatePropertiesSchema = z
  .object({
    description: z.string().optional(),
    logProgress: z.boolean().optional(),
    logVerbose: z.boolean().optional(),
    parameters: z.record(z.string(), parameterSchema).optional(),
    source: contentSourceSchema,
  })
  .strict();

const createOrUpdateBodySchema = z
  .object({
    location: z.string().optional(),
    name: z.string().optional(),
    properties: createOrUpdatePropertiesSchema,
    tags: z.record(z.string(), z.string()).optional(),
  })
  .strict();

const updateBodySchema = z
  .object({
    name: z.string().optional(),
    properties: createOrUpdatePropertiesSchema.optional(),
    tags: z.record(z.string(), z.string()).optional(),
  })
  .strict();

const listSchema = z
  .object({
    ...accountFields,
    filter: z.string().optional().describe("OData filter, e.g. contains(name,'server')"),
    skip: z.number().int().min(0).optional().describe("Number of rows to skip"),
    top: z.number().int().min(0).optional().describe("Number of rows to take"),
    inlinecount: z.string().optional().describe("Return total rows, e.g. allpages"),
  })
  .strict();

const configurationSchema = z
  .object({
    ...accountFields,
    configurationName: z.string().min(1).describe("The configuration name"),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...accountFields,
    configurationName: z.string().min(1).describe("The configuration name"),
    body: createOrUpdateBodySchema.describe("The create or update parameters for configuration"),
  })
  .strict();

const updateSchema = z
  .object({
    ...accountFields,
    configurationName: z.string().min(1).describe("The configuration name"),
    body: updateBodySchema.describe("The update parameters for configuration"),
  })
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_configurations",
      description:
        "Retrieve a list of DSC configurations for an automation account (GET configurations, supports $filter/$skip/$top/$inlinecount).",
      method: "GET",
      path: CONFIGURATIONS_PATH,
      operationId: "DscConfiguration_ListByAutomationAccount",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<DscConfigurationListResult> =>
          client.listConfigurations({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            apiVersion: parsed.apiVersion,
            filter: parsed.filter,
            skip: parsed.skip,
            top: parsed.top,
            inlinecount: parsed.inlinecount,
          })
        ),
    },
    {
      name: "delete_configuration",
      description: "Delete the DSC configuration identified by configuration name.",
      method: "DELETE",
      path: CONFIGURATION_PATH,
      operationId: "DscConfiguration_Delete",
      inputSchema: configurationSchema,
      handler: (input) =>
        run(configurationSchema, input, async (parsed): Promise<string> => {
          await client.deleteConfiguration(parsed);
          return "deleted";
        }),
    },
    {
      name: "get_configuration",
      description: "Retrieve the DSC configuration identified by configuration name.",
      method: "GET",
      path: CONFIGURATION_PATH,
      operationId: "DscConfiguration_Get",
      inputSchema: configurationSchema,
      handler: (input) =>
        run(configurationSchema, input, async (parsed): Promise<DscConfiguration> =>
          client.getConfiguration(parsed)
        ),
    },
    {
      name: "update_configuration",
      description: "Update the DSC configuration identified by configuration name (PATCH).",
      method: "PATCH",
      path: CONFIGURATION_PATH,
      operationId: "DscConfiguration_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<DscConfiguration> =>
          client.updateConfiguration({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            configurationName: parsed.configurationName,
            apiVersion: parsed.apiVersion,
            body: parsed.body as DscConfigurationUpdateParameters,
          })
        ),
    },
    {
      name: "create_or_update_configuration",
      description: "Create or update the DSC configuration identified by configuration name (PUT).",
      method: "PUT",
      path: CONFIGURATION_PATH,
      operationId: "DscConfiguration_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<DscConfiguration> =>
          client.createOrUpdateConfiguration({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            configurationName: parsed.configurationName,
            apiVersion: parsed.apiVersion,
            body: parsed.body as DscConfigurationCreateOrUpdateParameters,
          })
        ),
    },
    {
      name: "get_configuration_content",
      description: "Retrieve the configuration script identified by configuration name as raw text.",
      method: "GET",
      path: `${CONFIGURATION_PATH}/content`,
      operationId: "DscConfiguration_GetContent",
      inputSchema: configurationSchema,
      handler: (input) =>
        run(configurationSchema, input, async (parsed): Promise<string> =>
          client.getConfigurationContent(parsed)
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
