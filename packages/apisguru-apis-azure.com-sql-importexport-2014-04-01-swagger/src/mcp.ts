import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ExportRequest,
  type ImportExportResponse,
  type ImportExtensionRequest,
  type ImportRequest,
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

/** Semantic MCP server exposing every operation of the Azure SQL Import/Export API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-importexport-2014-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const DATABASE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}";
const SERVER_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription ID that identifies an Azure subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2014-04-01)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe(
    "The name of the resource group that contains the resource; obtain it from the Azure Resource Manager API or the portal"
  );

const serverNameSchema = z.string().min(1).max(256).describe("The name of the server");

const databaseNameSchema = z.string().min(1).max(256).describe("The name of the database");

const extensionNameSchema = z.literal("import").describe("The name of the operation to perform; always import");

const storageKeyTypeSchema = z
  .enum(["StorageAccessKey", "SharedAccessKey"])
  .describe("The type of the storage key to use");

const storageKeySchema = z
  .string()
  .min(1)
  .describe('The storage key to use; preceded with a "?" when the storage key type is SharedAccessKey');

const storageUriSchema = z.string().min(1).describe("The storage uri to use");

const administratorLoginSchema = z.string().min(1).describe("The name of the SQL administrator");

const administratorLoginPasswordSchema = z.string().min(1).describe("The password of the SQL administrator");

const authenticationTypeSchema = z
  .enum(["SQL", "ADPassword"])
  .optional()
  .describe("The authentication type (defaults to SQL)");

const exportRequestBodySchema = z
  .object({
    administratorLogin: administratorLoginSchema,
    administratorLoginPassword: administratorLoginPasswordSchema,
    authenticationType: authenticationTypeSchema,
    storageKey: storageKeySchema,
    storageKeyType: storageKeyTypeSchema,
    storageUri: storageUriSchema,
  })
  .strict();

const importExtensionRequestBodySchema = z
  .object({
    name: z.string().min(1).optional().describe("The name of the extension"),
    properties: z
      .object({
        administratorLogin: administratorLoginSchema,
        administratorLoginPassword: administratorLoginPasswordSchema,
        authenticationType: authenticationTypeSchema,
        storageKey: storageKeySchema,
        storageKeyType: storageKeyTypeSchema,
        storageUri: storageUriSchema,
        operationMode: z.literal("Import").describe("The type of import operation being performed"),
      })
      .strict()
      .describe("The properties for the import operation"),
    type: z.string().min(1).optional().describe("The type of the extension"),
  })
  .strict();

const importRequestBodySchema = z
  .object({
    administratorLogin: administratorLoginSchema,
    administratorLoginPassword: administratorLoginPasswordSchema,
    authenticationType: authenticationTypeSchema,
    storageKey: storageKeySchema,
    storageKeyType: storageKeyTypeSchema,
    storageUri: storageUriSchema,
    databaseName: databaseNameSchema.describe("The name of the database to import"),
    edition: z.string().min(1).describe("The edition for the database being created"),
    maxSizeBytes: z.string().min(1).describe("The maximum size for the newly imported database"),
    serviceObjectiveName: z.string().min(1).describe("The service objective to assign to the database"),
  })
  .strict();

const databaseScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    databaseName: databaseNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const serverScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const exportToolSchema = databaseScopeSchema.extend({ requestBody: exportRequestBodySchema }).strict();

const createImportOperationToolSchema = databaseScopeSchema
  .extend({ extensionName: extensionNameSchema, requestBody: importExtensionRequestBodySchema })
  .strict();

const importToolSchema = serverScopeSchema.extend({ requestBody: importRequestBodySchema }).strict();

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
      name: "databases_export",
      description: "Exports a database to a bacpac.",
      method: "POST",
      path: `${DATABASE_BASE}/export`,
      operationId: "Databases_Export",
      inputSchema: exportToolSchema,
      handler: (input) =>
        run(exportToolSchema, input, async (parsed): Promise<ImportExportResponse | undefined> => {
          const body: ExportRequest = parsed.requestBody;
          return client.exportDatabase(
            {
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              databaseName: parsed.databaseName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "databases_create_import_operation",
      description: "Creates an import operation that imports a bacpac into an existing database.",
      method: "PUT",
      path: `${DATABASE_BASE}/extensions/{extensionName}`,
      operationId: "Databases_CreateImportOperation",
      inputSchema: createImportOperationToolSchema,
      handler: (input) =>
        run(createImportOperationToolSchema, input, async (parsed): Promise<ImportExportResponse | undefined> => {
          const body: ImportExtensionRequest = parsed.requestBody;
          return client.createImportOperation(
            {
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              databaseName: parsed.databaseName,
              extensionName: parsed.extensionName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "databases_import",
      description: "Imports a bacpac into a new database.",
      method: "POST",
      path: `${SERVER_BASE}/import`,
      operationId: "Databases_Import",
      inputSchema: importToolSchema,
      handler: (input) =>
        run(importToolSchema, input, async (parsed): Promise<ImportExportResponse | undefined> => {
          const body: ImportRequest = parsed.requestBody;
          return client.importDatabase(
            { resourceGroupName: parsed.resourceGroupName, serverName: parsed.serverName },
            body,
            { apiVersion: parsed.apiVersion }
          );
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
