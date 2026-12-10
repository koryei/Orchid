/**
 * Semantic MCP server for the Azure API Management global Schema resource.
 *
 * Every OpenAPI operation in specs/valid/<slug>.json is exposed as an MCP tool
 * with a strict Zod input schema and an executable handler wired to the SDK.
 */
import { z } from "zod";
import {
  createClient,
  SCHEMAS_PATH,
  SCHEMA_PATH,
  type GlobalSchemaContract,
} from "./client";

export interface McpToolResult {
  ok: boolean;
  result?: unknown;
  error?: string;
}

export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodTypeAny;
  handler: (args: unknown) => Promise<McpToolResult>;
}

export interface McpServerConfig {
  baseUrl?: string;
  accessToken?: string;
  fetch?: typeof fetch;
}

let serverConfig: McpServerConfig = {};

export function configureMcpServer(config: McpServerConfig): void {
  serverConfig = { ...serverConfig, ...config };
}

function clientFor(args: { subscriptionId: string }) {
  return createClient({
    subscriptionId: args.subscriptionId,
    baseUrl: serverConfig.baseUrl,
    accessToken: serverConfig.accessToken,
    fetch: serverConfig.fetch,
  });
}

function ok(result: unknown): McpToolResult {
  return { ok: true, result };
}

function fail(error: unknown): McpToolResult {
  return { ok: false, error: error instanceof Error ? error.message : String(error) };
}

const serviceScopeShape = {
  subscriptionId: z.string().min(1).describe("Azure subscription identifier."),
  resourceGroupName: z.string().min(1).describe("Resource group containing the service."),
  serviceName: z.string().min(1).describe("API Management service instance name."),
};

const schemaScopeShape = {
  ...serviceScopeShape,
  schemaId: z.string().min(1).describe("Global schema identifier."),
};

const schemaPropertiesSchema = z
  .object({
    description: z.string().optional(),
    schemaType: z.enum(["xml", "json"]).optional(),
    value: z.string().optional(),
    document: z.unknown().optional(),
    provisioningState: z.string().optional(),
  })
  .strict();

const schemaContractSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: schemaPropertiesSchema.optional(),
  })
  .strict();

const listSchema = z
  .object({
    ...serviceScopeShape,
    filter: z.string().min(1).optional().describe("OData filter on the schema name field."),
    top: z.number().int().min(1).max(500).optional().describe("Maximum number of records."),
    skip: z.number().int().min(0).optional().describe("Number of records to skip."),
  })
  .strict();

const entityTagSchema = z.object({ ...schemaScopeShape }).strict();

const getSchema = z.object({ ...schemaScopeShape }).strict();

const createOrUpdateSchema = z
  .object({
    ...schemaScopeShape,
    ifMatch: z.string().min(1).optional().describe("ETag for optimistic concurrency."),
    body: schemaContractSchema.describe("Global schema contract payload."),
  })
  .strict();

const deleteSchema = z
  .object({
    ...schemaScopeShape,
    ifMatch: z.string().min(1).describe("ETag of the entity to delete."),
  })
  .strict();

export const MCP_TOOLS: McpTool[] = [
  {
    name: "global_schema_list_by_service",
    description:
      "Lists a collection of global schemas registered with the API Management service instance.",
    method: "GET",
    path: SCHEMAS_PATH,
    operationId: "GlobalSchema_ListByService",
    inputSchema: listSchema,
    handler: async (rawArgs) => {
      const args = listSchema.parse(rawArgs);
      try {
        const result = await clientFor(args).listSchemas({
          resourceGroupName: args.resourceGroupName,
          serviceName: args.serviceName,
          filter: args.filter,
          top: args.top,
          skip: args.skip,
        });
        return ok(result);
      } catch (error) {
        return fail(error);
      }
    },
  },
  {
    name: "global_schema_get_entity_tag",
    description: "Gets the entity state (ETag) version of the global schema by identifier.",
    method: "HEAD",
    path: SCHEMA_PATH,
    operationId: "GlobalSchema_GetEntityTag",
    inputSchema: entityTagSchema,
    handler: async (rawArgs) => {
      const args = entityTagSchema.parse(rawArgs);
      try {
        const result = await clientFor(args).getSchemaEntityTag(args);
        return ok(result);
      } catch (error) {
        return fail(error);
      }
    },
  },
  {
    name: "global_schema_get",
    description: "Gets the details of the global schema specified by its identifier.",
    method: "GET",
    path: SCHEMA_PATH,
    operationId: "GlobalSchema_Get",
    inputSchema: getSchema,
    handler: async (rawArgs) => {
      const args = getSchema.parse(rawArgs);
      try {
        const result = await clientFor(args).getSchema(args);
        return ok(result);
      } catch (error) {
        return fail(error);
      }
    },
  },
  {
    name: "global_schema_create_or_update",
    description: "Creates a new or updates an existing global schema of the service instance.",
    method: "PUT",
    path: SCHEMA_PATH,
    operationId: "GlobalSchema_CreateOrUpdate",
    inputSchema: createOrUpdateSchema,
    handler: async (rawArgs) => {
      const args = createOrUpdateSchema.parse(rawArgs);
      try {
        const body = args.body as GlobalSchemaContract;
        const result = await clientFor(args).createOrUpdateSchema({
          resourceGroupName: args.resourceGroupName,
          serviceName: args.serviceName,
          schemaId: args.schemaId,
          ifMatch: args.ifMatch,
          body,
        });
        return ok(result);
      } catch (error) {
        return fail(error);
      }
    },
  },
  {
    name: "global_schema_delete",
    description: "Deletes the global schema specified by its identifier.",
    method: "DELETE",
    path: SCHEMA_PATH,
    operationId: "GlobalSchema_Delete",
    inputSchema: deleteSchema,
    handler: async (rawArgs) => {
      const args = deleteSchema.parse(rawArgs);
      try {
        await clientFor(args).deleteSchema(args);
        return ok({ deleted: true, schemaId: args.schemaId });
      } catch (error) {
        return fail(error);
      }
    },
  },
];

export function listTools(): McpTool[] {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    method: tool.method,
    path: tool.path,
    operationId: tool.operationId,
    inputSchema: tool.inputSchema,
    handler: tool.handler,
  }));
}

export async function callTool(name: string, rawArgs: unknown): Promise<McpToolResult> {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) {
    return { ok: false, error: `unknown tool: ${name}` };
  }
  const parsed = tool.inputSchema.safeParse(rawArgs);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.map((issue) => issue.message).join("; ") };
  }
  return tool.handler(parsed.data);
}
