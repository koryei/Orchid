import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Module,
  type ModuleListResult,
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

/** Semantic MCP server exposing every operation of the Python2Package RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-automation-python2package-2018-06-30-swagger";
const SERVER_VERSION = "0.0.1";

const ACCOUNT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/python2Packages";
const PACKAGE_PATH = `${ACCOUNT_PATH}/{packageName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client Api Version query parameter, e.g. 2018-06-30");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe(
    "Gets subscription credentials which uniquely identify Microsoft Azure subscription. " +
      "The subscription ID forms part of the URI for every service call."
  );

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._]+$/, "must match ^[-\\w\\._]+$")
  .describe("Name of an Azure Resource group.");

const automationAccountNameSchema = z
  .string()
  .min(1)
  .describe("The name of the automation account.");

const packageNameSchema = z.string().min(1).describe("The python package name.");

const contentHashSchema = z
  .object({
    algorithm: z.string().describe("Gets or sets the content hash algorithm used to hash the content."),
    value: z.string().describe("Gets or sets expected hash value of the content."),
  })
  .strict();

const contentLinkSchema = z
  .object({
    contentHash: contentHashSchema.optional(),
    uri: z.string().optional().describe("Gets or sets the uri of the runbook content."),
    version: z.string().optional().describe("Gets or sets the version of the content."),
  })
  .strict();

const tagsSchema = z
  .record(z.string())
  .optional()
  .describe("Gets or sets the tags attached to the resource.");

const accountInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    automationAccountName: automationAccountNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const packageInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    automationAccountName: automationAccountNameSchema,
    packageName: packageNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    automationAccountName: automationAccountNameSchema,
    packageName: packageNameSchema,
    apiVersion: apiVersionSchema,
    properties: z
      .object({ contentLink: contentLinkSchema })
      .strict()
      .describe("The parameters supplied to the create or update module properties."),
    tags: tagsSchema,
  })
  .strict();

const updateInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    automationAccountName: automationAccountNameSchema,
    packageName: packageNameSchema,
    apiVersion: apiVersionSchema,
    tags: tagsSchema,
  })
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
      name: "python2_package_list_by_automation_account",
      description: `Retrieve a list of python 2 packages from GET ${ACCOUNT_PATH}.`,
      method: "GET",
      path: ACCOUNT_PATH,
      operationId: "Python2Package_ListByAutomationAccount",
      inputSchema: accountInputSchema,
      handler: (input) =>
        run(accountInputSchema, input, async (parsed): Promise<ModuleListResult> =>
          client.listByAutomationAccount({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "python2_package_get",
      description: `Retrieve the python 2 package identified by package name from GET ${PACKAGE_PATH}.`,
      method: "GET",
      path: PACKAGE_PATH,
      operationId: "Python2Package_Get",
      inputSchema: packageInputSchema,
      handler: (input) =>
        run(packageInputSchema, input, async (parsed): Promise<Module> =>
          client.get({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            packageName: parsed.packageName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "python2_package_create_or_update",
      description: `Create or update the python 2 package identified by package name from PUT ${PACKAGE_PATH}.`,
      method: "PUT",
      path: PACKAGE_PATH,
      operationId: "Python2Package_CreateOrUpdate",
      inputSchema: createInputSchema,
      handler: (input) =>
        run(createInputSchema, input, async (parsed): Promise<Module> =>
          client.createOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              automationAccountName: parsed.automationAccountName,
              packageName: parsed.packageName,
              apiVersion: parsed.apiVersion,
            },
            {
              properties: { contentLink: parsed.properties.contentLink },
              tags: parsed.tags,
            }
          )
        ),
    },
    {
      name: "python2_package_update",
      description: `Update the python 2 package identified by package name from PATCH ${PACKAGE_PATH}.`,
      method: "PATCH",
      path: PACKAGE_PATH,
      operationId: "Python2Package_Update",
      inputSchema: updateInputSchema,
      handler: (input) =>
        run(updateInputSchema, input, async (parsed): Promise<Module> =>
          client.update(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              automationAccountName: parsed.automationAccountName,
              packageName: parsed.packageName,
              apiVersion: parsed.apiVersion,
            },
            { tags: parsed.tags }
          )
        ),
    },
    {
      name: "python2_package_delete",
      description: `Delete the python 2 package by name from DELETE ${PACKAGE_PATH}.`,
      method: "DELETE",
      path: PACKAGE_PATH,
      operationId: "Python2Package_Delete",
      inputSchema: packageInputSchema,
      handler: (input) =>
        run(packageInputSchema, input, async (parsed): Promise<void> =>
          client.delete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            packageName: parsed.packageName,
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

export type { ClientOptions };
