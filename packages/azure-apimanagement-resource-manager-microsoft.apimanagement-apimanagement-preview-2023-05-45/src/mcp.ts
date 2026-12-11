/**
 * Semantic MCP server for the Azure API Management ApiVersionSet resource
 * provider. Every OpenAPI operation is exposed as a Zod-validated tool whose
 * handler is wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  ApiVersionSetClient,
  SERVICE_PATH,
  VERSION_SET_PATH,
  type ApiVersionSetContract,
  type ApiVersionSetUpdateParameters,
  type SdkResponse,
} from "./client.js";

const propertiesSchema = z
  .object({
    description: z.string().max(1000).optional().describe("Description of the API Version Set."),
    displayName: z.string().min(1).max(100).describe("Name of the API Version Set."),
    apiVersions: z.array(z.string().max(2000)).optional().describe("List of API versions in the set."),
    versionHeaderName: z
      .string()
      .max(100)
      .optional()
      .describe("Header parameter name used when versioningScheme is Header."),
    versionQueryName: z
      .string()
      .max(100)
      .optional()
      .describe("Query parameter name used when versioningScheme is Query."),
    versioningScheme: z
      .enum(["Segment", "Query", "Header"])
      .describe("Scheme used to version APIs in this set."),
  })
  .strict();

const contractSchema: z.ZodType<ApiVersionSetContract> = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: propertiesSchema,
  })
  .strict() as unknown as z.ZodType<ApiVersionSetContract>;

const updateParametersSchema: z.ZodType<ApiVersionSetUpdateParameters> = z
  .object({ properties: propertiesSchema.partial() })
  .strict() as unknown as z.ZodType<ApiVersionSetUpdateParameters>;

export interface McpTool<S extends z.ZodType> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: ApiVersionSetClient) => Promise<SdkResponse<unknown>>;
}

const listInput = z
  .object({
    filter: z.string().optional().describe("OData filter expression, e.g. \"name eq 'v1'\"."),
    top: z.number().int().min(1).max(1000).optional().describe("Number of records to return."),
    skip: z.number().int().min(0).optional().describe("Number of records to skip."),
  })
  .strict();

const idInput = z.object({ versionSetId: z.string().min(1).max(256) }).strict();

const writeInput = z
  .object({
    versionSetId: z.string().min(1).max(256),
    ifMatch: z.string().optional().describe("ETag for optimistic concurrency on update."),
    body: contractSchema,
  })
  .strict();

const updateInput = z
  .object({
    versionSetId: z.string().min(1).max(256),
    ifMatch: z.string().min(1).describe("ETag of the entity to update (required)."),
    body: updateParametersSchema,
  })
  .strict();

const deleteInput = z
  .object({
    versionSetId: z.string().min(1).max(256),
    ifMatch: z.string().min(1).describe("ETag of the entity to delete (required)."),
  })
  .strict();

export const MCP_TOOLS: McpTool<z.ZodType>[] = [
  {
    name: "ApiVersionSet_ListByService",
    description: "Lists a collection of API Version Sets in the specified API Management service instance.",
    method: "GET",
    path: SERVICE_PATH,
    operationId: "ApiVersionSet_ListByService",
    inputSchema: listInput,
    handler: (input, client) =>
      client.listByService(input as z.infer<typeof listInput>) as Promise<SdkResponse<unknown>>,
  },
  {
    name: "ApiVersionSet_GetEntityTag",
    description: "Gets the entity state (ETag) version of an API Version Set; the ETag is returned in the response.",
    method: "HEAD",
    path: VERSION_SET_PATH,
    operationId: "ApiVersionSet_GetEntityTag",
    inputSchema: idInput,
    handler: (input, client) =>
      client.getEntityTag((input as z.infer<typeof idInput>).versionSetId) as Promise<SdkResponse<unknown>>,
  },
  {
    name: "ApiVersionSet_Get",
    description: "Gets the details of the API Version Set specified by its identifier.",
    method: "GET",
    path: VERSION_SET_PATH,
    operationId: "ApiVersionSet_Get",
    inputSchema: idInput,
    handler: (input, client) =>
      client.get((input as z.infer<typeof idInput>).versionSetId) as Promise<SdkResponse<unknown>>,
  },
  {
    name: "ApiVersionSet_CreateOrUpdate",
    description: "Creates or updates an API Version Set.",
    method: "PUT",
    path: VERSION_SET_PATH,
    operationId: "ApiVersionSet_CreateOrUpdate",
    inputSchema: writeInput,
    handler: (input, client) => {
      const args = input as z.infer<typeof writeInput>;
      return client.createOrUpdate(args.versionSetId, args.body, args.ifMatch) as Promise<SdkResponse<unknown>>;
    },
  },
  {
    name: "ApiVersionSet_Update",
    description: "Updates the details of the API Version Set specified by its identifier.",
    method: "PATCH",
    path: VERSION_SET_PATH,
    operationId: "ApiVersionSet_Update",
    inputSchema: updateInput,
    handler: (input, client) => {
      const args = input as z.infer<typeof updateInput>;
      return client.update(args.versionSetId, args.body, args.ifMatch) as Promise<SdkResponse<unknown>>;
    },
  },
  {
    name: "ApiVersionSet_Delete",
    description: "Deletes a specific API Version Set.",
    method: "DELETE",
    path: VERSION_SET_PATH,
    operationId: "ApiVersionSet_Delete",
    inputSchema: deleteInput,
    handler: (input, client) => {
      const args = input as z.infer<typeof deleteInput>;
      return client.remove(args.versionSetId, args.ifMatch) as Promise<SdkResponse<unknown>>;
    },
  },
];

export function findTool(name: string): McpTool<z.ZodType> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

export async function callTool(
  name: string,
  rawInput: unknown,
  client: ApiVersionSetClient,
): Promise<SdkResponse<unknown>> {
  const tool = findTool(name);
  if (!tool) throw new Error(`unknown MCP tool: ${name}`);
  const parsed = tool.inputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error(`invalid input for ${name}: ${parsed.error.issues.map((i) => i.message).join("; ")}`);
  }
  return tool.handler(parsed.data, client);
}
