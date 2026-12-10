import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Activity,
  type ActivityListResult,
  type Module,
  type ModuleCreateOrUpdateParameters,
  type ModuleListResult,
  type ModuleUpdateParameters,
  type TypeFieldListResult,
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

/** Semantic MCP server exposing every operation of the automation module service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-automation-module-2015-10-31-swagger";
const SERVER_VERSION = "0.0.1";

const ACCOUNT_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}";
const MODULES_PATH = `${ACCOUNT_BASE}/modules`;
const MODULE_PATH = `${MODULES_PATH}/{moduleName}`;
const ACTIVITIES_PATH = `${MODULE_PATH}/activities`;
const ACTIVITY_PATH = `${ACTIVITIES_PATH}/{activityName}`;
const MODULE_OBJECT_TYPES_PATH = `${MODULE_PATH}/objectDataTypes/{typeName}/fields`;
const MODULE_TYPES_PATH = `${MODULE_PATH}/types/{typeName}/fields`;
const OBJECT_TYPES_PATH = `${ACCOUNT_BASE}/objectDataTypes/{typeName}/fields`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._]+$/)
  .describe("Name of an Azure Resource group");

const automationAccountNameSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("The name of the automation account");

const moduleNameSchema = z.string().min(1).max(256).describe("The module name");

const activityNameSchema = z.string().min(1).max(256).describe("The name of activity");

const typeNameSchema = z.string().min(1).max(256).describe("The name of type");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2015-10-31)");

const accountFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  automationAccountName: automationAccountNameSchema,
  apiVersion: apiVersionSchema,
};

const moduleFields = { ...accountFields, moduleName: moduleNameSchema };
const activityFields = { ...moduleFields, activityName: activityNameSchema };
const moduleTypeFields = { ...moduleFields, typeName: typeNameSchema };
const typeFields = { ...accountFields, typeName: typeNameSchema };

const accountSchema = z.object(accountFields).strict();
const moduleSchema = z.object(moduleFields).strict();
const activitySchema = z.object(activityFields).strict();
const moduleTypeSchema = z.object(moduleTypeFields).strict();
const typeSchema = z.object(typeFields).strict();

const contentHashSchema = z
  .object({
    algorithm: z.string().min(1),
    value: z.string().min(1),
  })
  .strict();

const contentLinkSchema = z
  .object({
    uri: z.string().optional(),
    contentHash: contentHashSchema.optional(),
    version: z.string().optional(),
  })
  .strict();

const tagsSchema = z.record(z.string()).optional();

const moduleCreateOrUpdateSchema = z
  .object({
    name: z.string().optional(),
    location: z.string().optional(),
    tags: tagsSchema,
    properties: z.object({ contentLink: contentLinkSchema }).strict(),
  })
  .strict();

const moduleUpdateSchema = z
  .object({
    name: z.string().optional(),
    location: z.string().optional(),
    tags: tagsSchema,
    properties: z.object({ contentLink: contentLinkSchema.optional() }).strict().optional(),
  })
  .strict();

const modulePutSchema = z
  .object({ ...moduleFields, body: moduleCreateOrUpdateSchema })
  .strict();
const modulePatchSchema = z
  .object({ ...moduleFields, body: moduleUpdateSchema })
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

type AccountArgs = { subscriptionId: string; resourceGroupName: string; automationAccountName: string };

function accountArgs(parsed: AccountArgs): AccountArgs {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    automationAccountName: parsed.automationAccountName,
  };
}

function moduleArgs(parsed: AccountArgs & { moduleName: string }): AccountArgs & { moduleName: string } {
  return { ...accountArgs(parsed), moduleName: parsed.moduleName };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "module_list_by_automation_account",
      description:
        "Retrieve a list of modules of an automation account: GET .../automationAccounts/{automationAccountName}/modules.",
      method: "GET",
      path: MODULES_PATH,
      operationId: "Module_ListByAutomationAccount",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed): Promise<ModuleListResult> =>
          client.moduleListByAutomationAccount(accountArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "module_delete",
      description: "Delete the module by name: DELETE .../modules/{moduleName}.",
      method: "DELETE",
      path: MODULE_PATH,
      operationId: "Module_Delete",
      inputSchema: moduleSchema,
      handler: (input) =>
        run(moduleSchema, input, async (parsed): Promise<string> => {
          await client.moduleDelete(moduleArgs(parsed), { apiVersion: parsed.apiVersion });
          return "Module deleted";
        }),
    },
    {
      name: "module_get",
      description: "Retrieve the module identified by module name: GET .../modules/{moduleName}.",
      method: "GET",
      path: MODULE_PATH,
      operationId: "Module_Get",
      inputSchema: moduleSchema,
      handler: (input) =>
        run(moduleSchema, input, async (parsed): Promise<Module> =>
          client.moduleGet(moduleArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "module_update",
      description: "Update the module identified by module name: PATCH .../modules/{moduleName}.",
      method: "PATCH",
      path: MODULE_PATH,
      operationId: "Module_Update",
      inputSchema: modulePatchSchema,
      handler: (input) =>
        run(modulePatchSchema, input, async (parsed): Promise<Module> =>
          client.moduleUpdate(
            moduleArgs(parsed),
            parsed.body as ModuleUpdateParameters,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "module_create_or_update",
      description: "Create or update the module identified by module name: PUT .../modules/{moduleName}.",
      method: "PUT",
      path: MODULE_PATH,
      operationId: "Module_CreateOrUpdate",
      inputSchema: modulePutSchema,
      handler: (input) =>
        run(modulePutSchema, input, async (parsed): Promise<Module> =>
          client.moduleCreateOrUpdate(
            moduleArgs(parsed),
            parsed.body as ModuleCreateOrUpdateParameters,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "activity_list_by_module",
      description:
        "Retrieve a list of activities in the module identified by module name: GET .../modules/{moduleName}/activities.",
      method: "GET",
      path: ACTIVITIES_PATH,
      operationId: "Activity_ListByModule",
      inputSchema: moduleSchema,
      handler: (input) =>
        run(moduleSchema, input, async (parsed): Promise<ActivityListResult> =>
          client.activityListByModule(moduleArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "activity_get",
      description:
        "Retrieve the activity in the module identified by module name and activity name: GET .../activities/{activityName}.",
      method: "GET",
      path: ACTIVITY_PATH,
      operationId: "Activity_Get",
      inputSchema: activitySchema,
      handler: (input) =>
        run(activitySchema, input, async (parsed): Promise<Activity> =>
          client.activityGet(
            { ...moduleArgs(parsed), activityName: parsed.activityName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "object_data_types_list_fields_by_module_and_type",
      description:
        "Retrieve a list of fields of a given type identified by module name: GET .../modules/{moduleName}/objectDataTypes/{typeName}/fields.",
      method: "GET",
      path: MODULE_OBJECT_TYPES_PATH,
      operationId: "ObjectDataTypes_ListFieldsByModuleAndType",
      inputSchema: moduleTypeSchema,
      handler: (input) =>
        run(moduleTypeSchema, input, async (parsed): Promise<TypeFieldListResult> =>
          client.objectDataTypesListFieldsByModuleAndType(
            { ...moduleArgs(parsed), typeName: parsed.typeName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "fields_list_by_type",
      description:
        "Retrieve a list of fields of a given type identified by module name: GET .../modules/{moduleName}/types/{typeName}/fields.",
      method: "GET",
      path: MODULE_TYPES_PATH,
      operationId: "Fields_ListByType",
      inputSchema: moduleTypeSchema,
      handler: (input) =>
        run(moduleTypeSchema, input, async (parsed): Promise<TypeFieldListResult> =>
          client.fieldsListByType(
            { ...moduleArgs(parsed), typeName: parsed.typeName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "object_data_types_list_fields_by_type",
      description:
        "Retrieve a list of fields of a given type across all accessible modules: GET .../objectDataTypes/{typeName}/fields.",
      method: "GET",
      path: OBJECT_TYPES_PATH,
      operationId: "ObjectDataTypes_ListFieldsByType",
      inputSchema: typeSchema,
      handler: (input) =>
        run(typeSchema, input, async (parsed): Promise<TypeFieldListResult> =>
          client.objectDataTypesListFieldsByType(
            { ...accountArgs(parsed), typeName: parsed.typeName },
            { apiVersion: parsed.apiVersion }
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
