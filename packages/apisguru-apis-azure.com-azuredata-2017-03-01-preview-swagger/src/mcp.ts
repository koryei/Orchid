import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type OperationListResult,
  type SqlServer,
  type SqlServerListResult,
  type SqlServerRegistration,
  type SqlServerRegistrationListResult,
  type SqlServerRegistrationUpdate,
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

/** Semantic MCP server exposing every operation of the Azure Data Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azuredata-2017-03-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const REGISTRATIONS_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AzureData/sqlServerRegistrations";
const REGISTRATION_BASE = `${REGISTRATIONS_BASE}/{sqlServerRegistrationName}`;
const SQL_SERVER_BASE = `${REGISTRATION_BASE}/sqlServers/{sqlServerName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription ID that identifies an Azure subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2017-03-01-preview)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("Name of the resource group that contains the resource");

const registrationNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[-\w.()]+$/)
  .describe("Name of the SQL Server registration");

const sqlServerNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[-\w.()]+$/)
  .describe("Name of the SQL Server");

const expandSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The child resources to include in the response");

const tagsSchema = z.record(z.string()).describe("Resource tags as key/value pairs");

const propertiesBagSchema = z
  .object({
    propertyBag: z.string().optional().describe("Optional properties as a JSON string"),
    resourceGroup: z.string().optional().describe("Resource group name"),
    subscriptionId: z.string().optional().describe("Subscription id"),
  })
  .strict();

const registrationSchema = z
  .object({
    location: z.string().min(1).describe("Resource location"),
    tags: tagsSchema.optional(),
    properties: propertiesBagSchema.optional(),
  })
  .strict();

const registrationUpdateSchema = z
  .object({
    tags: tagsSchema.optional(),
  })
  .strict();

const sqlServerPropertiesSchema = z
  .object({
    cores: z.number().int().optional().describe("Cores of the SQL Server"),
    edition: z.string().optional().describe("SQL Server edition"),
    propertyBag: z.string().optional().describe("SQL Server JSON property bag"),
    registrationID: z.string().optional().describe("ID of the parent SQL Server registration"),
    version: z.string().optional().describe("Version of the SQL Server"),
  })
  .strict();

const sqlServerSchema = z
  .object({
    properties: sqlServerPropertiesSchema.optional(),
  })
  .strict();

const operationsSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const registrationsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const registrationSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    sqlServerRegistrationName: registrationNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const registrationBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    sqlServerRegistrationName: registrationNameSchema,
    registration: registrationSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const registrationUpdateSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    sqlServerRegistrationName: registrationNameSchema,
    parameters: registrationUpdateSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const sqlServersListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    sqlServerRegistrationName: registrationNameSchema,
    expand: expandSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const sqlServerSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    sqlServerRegistrationName: registrationNameSchema,
    sqlServerName: sqlServerNameSchema,
    expand: expandSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const sqlServerBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    sqlServerRegistrationName: registrationNameSchema,
    sqlServerName: sqlServerNameSchema,
    sqlServer: sqlServerSchema,
    apiVersion: apiVersionSchema,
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
      description: "Lists all of the available SQL Server Registration API operations.",
      method: "GET",
      path: "/providers/Microsoft.AzureData/operations",
      operationId: "Operations_List",
      inputSchema: operationsSchema,
      handler: (input) =>
        run(operationsSchema, input, async (parsed): Promise<OperationListResult> =>
          client.listOperations({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "sql_server_registrations_list",
      description: "Gets all SQL Server registrations in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.AzureData/sqlServerRegistrations",
      operationId: "SqlServerRegistrations_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<SqlServerRegistrationListResult> =>
          client.listRegistrations({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "sql_server_registrations_list_by_resource_group",
      description: "Gets all SQL Server registrations in a resource group.",
      method: "GET",
      path: REGISTRATIONS_BASE,
      operationId: "SqlServerRegistrations_ListByResourceGroup",
      inputSchema: registrationsSchema,
      handler: (input) =>
        run(registrationsSchema, input, async (parsed): Promise<SqlServerRegistrationListResult> =>
          client.listRegistrationsByResourceGroup(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "sql_server_registrations_get",
      description: "Gets a SQL Server registration.",
      method: "GET",
      path: REGISTRATION_BASE,
      operationId: "SqlServerRegistrations_Get",
      inputSchema: registrationSchemaInput,
      handler: (input) =>
        run(registrationSchemaInput, input, async (parsed): Promise<SqlServerRegistration> =>
          client.getRegistration(
            {
              resourceGroupName: parsed.resourceGroupName,
              sqlServerRegistrationName: parsed.sqlServerRegistrationName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "sql_server_registrations_create_or_update",
      description: "Creates or updates a SQL Server registration.",
      method: "PUT",
      path: REGISTRATION_BASE,
      operationId: "SqlServerRegistrations_CreateOrUpdate",
      inputSchema: registrationBodySchema,
      handler: (input) =>
        run(registrationBodySchema, input, async (parsed): Promise<SqlServerRegistration> => {
          const body: SqlServerRegistration = parsed.registration;
          return client.createOrUpdateRegistration(
            {
              resourceGroupName: parsed.resourceGroupName,
              sqlServerRegistrationName: parsed.sqlServerRegistrationName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "sql_server_registrations_update",
      description: "Updates SQL Server Registration tags.",
      method: "PATCH",
      path: REGISTRATION_BASE,
      operationId: "SqlServerRegistrations_Update",
      inputSchema: registrationUpdateSchemaInput,
      handler: (input) =>
        run(registrationUpdateSchemaInput, input, async (parsed): Promise<SqlServerRegistration> => {
          const body: SqlServerRegistrationUpdate = parsed.parameters;
          return client.updateRegistration(
            {
              resourceGroupName: parsed.resourceGroupName,
              sqlServerRegistrationName: parsed.sqlServerRegistrationName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "sql_server_registrations_delete",
      description: "Deletes a SQL Server registration.",
      method: "DELETE",
      path: REGISTRATION_BASE,
      operationId: "SqlServerRegistrations_Delete",
      inputSchema: registrationSchemaInput,
      handler: (input) =>
        run(registrationSchemaInput, input, async (parsed): Promise<null> => {
          await client.deleteRegistration(
            {
              resourceGroupName: parsed.resourceGroupName,
              sqlServerRegistrationName: parsed.sqlServerRegistrationName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "sql_servers_list_by_resource_group",
      description: "Gets all SQL Servers in a SQL Server Registration.",
      method: "GET",
      path: `${REGISTRATION_BASE}/sqlServers`,
      operationId: "SqlServers_ListByResourceGroup",
      inputSchema: sqlServersListSchema,
      handler: (input) =>
        run(sqlServersListSchema, input, async (parsed): Promise<SqlServerListResult> =>
          client.listSqlServers(
            {
              resourceGroupName: parsed.resourceGroupName,
              sqlServerRegistrationName: parsed.sqlServerRegistrationName,
              expand: parsed.expand,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "sql_servers_get",
      description: "Gets a SQL Server.",
      method: "GET",
      path: SQL_SERVER_BASE,
      operationId: "SqlServers_Get",
      inputSchema: sqlServerSchemaInput,
      handler: (input) =>
        run(sqlServerSchemaInput, input, async (parsed): Promise<SqlServer> =>
          client.getSqlServer(
            {
              resourceGroupName: parsed.resourceGroupName,
              sqlServerRegistrationName: parsed.sqlServerRegistrationName,
              sqlServerName: parsed.sqlServerName,
              expand: parsed.expand,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "sql_servers_create_or_update",
      description: "Creates or updates a SQL Server.",
      method: "PUT",
      path: SQL_SERVER_BASE,
      operationId: "SqlServers_CreateOrUpdate",
      inputSchema: sqlServerBodySchema,
      handler: (input) =>
        run(sqlServerBodySchema, input, async (parsed): Promise<SqlServer> => {
          const body: SqlServer = parsed.sqlServer;
          return client.createOrUpdateSqlServer(
            {
              resourceGroupName: parsed.resourceGroupName,
              sqlServerRegistrationName: parsed.sqlServerRegistrationName,
              sqlServerName: parsed.sqlServerName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "sql_servers_delete",
      description: "Deletes a SQL Server.",
      method: "DELETE",
      path: SQL_SERVER_BASE,
      operationId: "SqlServers_Delete",
      inputSchema: sqlServerSchemaInput,
      handler: (input) =>
        run(sqlServerSchemaInput, input, async (parsed): Promise<null> => {
          await client.deleteSqlServer(
            {
              resourceGroupName: parsed.resourceGroupName,
              sqlServerRegistrationName: parsed.sqlServerRegistrationName,
              sqlServerName: parsed.sqlServerName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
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
