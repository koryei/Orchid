import { z } from "zod";
import {
  ApiManagementClient,
  type ClientOptions,
  type EntityTagResult,
  type GlobalSchemaCollection,
  type GlobalSchemaContract,
} from "./client.js";

const SubscriptionId = z
  .string()
  .min(1)
  .describe("The ID of the target subscription.");
const ResourceGroupName = z
  .string()
  .min(1)
  .describe("The name of the resource group. The name is case insensitive.");
const ServiceName = z
  .string()
  .min(1)
  .describe("The name of the API Management service.");
const SchemaId = z
  .string()
  .min(1)
  .describe("Schema id identifier. Must be unique in the current API Management service instance.");

const SchemaContract = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        description: z.string().optional(),
        schemaType: z.string().optional(),
        value: z.string().optional(),
        provisioningState: z.string().optional(),
        document: z.record(z.unknown()).optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Global Schema contract payload.");

export const ListSchemasInput = z.object({ subscriptionId: SubscriptionId, resourceGroupName: ResourceGroupName, serviceName: ServiceName, filter: z.string().min(1).optional(), top: z.number().int().positive().optional(), skip: z.number().int().nonnegative().optional() }).strict();
export const GetSchemaEntityTagInput = z.object({ subscriptionId: SubscriptionId, resourceGroupName: ResourceGroupName, serviceName: ServiceName, schemaId: SchemaId }).strict();
export const GetSchemaInput = GetSchemaEntityTagInput;
export const CreateOrUpdateSchemaInput = z.object({ subscriptionId: SubscriptionId, resourceGroupName: ResourceGroupName, serviceName: ServiceName, schemaId: SchemaId, ifMatch: z.string().min(1).optional(), body: SchemaContract }).strict();
export const DeleteSchemaInput = z.object({ subscriptionId: SubscriptionId, resourceGroupName: ResourceGroupName, serviceName: ServiceName, schemaId: SchemaId, ifMatch: z.string().min(1).describe("ETag of the entity. In case of a delete request, ETag is always required.") }).strict();

export type ListSchemasInput = z.infer<typeof ListSchemasInput>;
export type GetSchemaEntityTagInput = z.infer<typeof GetSchemaEntityTagInput>;
export type GetSchemaInput = z.infer<typeof GetSchemaInput>;
export type CreateOrUpdateSchemaInput = z.infer<typeof CreateOrUpdateSchemaInput>;
export type DeleteSchemaInput = z.infer<typeof DeleteSchemaInput>;

export interface McpTool<TInput, TResult> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TResult>;
}

export function createTool<TInput, TResult>(
  name: string,
  description: string,
  method: string,
  path: string,
  operationId: string,
  inputSchema: z.ZodType<TInput>,
  run: (client: ApiManagementClient, input: TInput) => Promise<TResult>,
  options: ClientOptions = {},
): McpTool<TInput, TResult> {
  return {
    name,
    description,
    method,
    path,
    operationId,
    inputSchema,
    handler: async (input: TInput): Promise<TResult> => {
      const parsed = inputSchema.parse(input);
      return run(new ApiManagementClient(options), parsed);
    },
  };
}

const SCHEMAS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/schemas";
const SCHEMA_PATH = `${SCHEMAS_PATH}/{schemaId}`;

export function createListSchemasTool(options: ClientOptions = {}) {
  return createTool<ListSchemasInput, GlobalSchemaCollection>(
    "global_schema_list_by_service",
    "Lists a collection of schemas registered with the API Management service instance.",
    "GET",
    SCHEMAS_PATH,
    "GlobalSchema_ListByService",
    ListSchemasInput,
    (client, input) => client.listSchemas(input),
    options,
  );
}

export function createGetSchemaEntityTagTool(options: ClientOptions = {}) {
  return createTool<GetSchemaEntityTagInput, EntityTagResult>(
    "global_schema_get_entity_tag",
    "Gets the entity state (Etag) version of the Schema specified by its identifier.",
    "HEAD",
    SCHEMA_PATH,
    "GlobalSchema_GetEntityTag",
    GetSchemaEntityTagInput,
    (client, input) => client.getSchemaEntityTag(input),
    options,
  );
}

export function createGetSchemaTool(options: ClientOptions = {}) {
  return createTool<GetSchemaInput, GlobalSchemaContract>(
    "global_schema_get",
    "Gets the details of the Schema specified by its identifier.",
    "GET",
    SCHEMA_PATH,
    "GlobalSchema_Get",
    GetSchemaInput,
    (client, input) => client.getSchema(input),
    options,
  );
}

export function createCreateOrUpdateSchemaTool(options: ClientOptions = {}) {
  return createTool<CreateOrUpdateSchemaInput, GlobalSchemaContract>(
    "global_schema_create_or_update",
    "Creates a new or updates an existing Schema of the API Management service instance.",
    "PUT",
    SCHEMA_PATH,
    "GlobalSchema_CreateOrUpdate",
    CreateOrUpdateSchemaInput,
    (client, input) => client.createOrUpdateSchema(input),
    options,
  );
}

export function createDeleteSchemaTool(options: ClientOptions = {}) {
  return createTool<DeleteSchemaInput, void>(
    "global_schema_delete",
    "Deletes the specific Schema of the API Management service instance.",
    "DELETE",
    SCHEMA_PATH,
    "GlobalSchema_Delete",
    DeleteSchemaInput,
    (client, input) => client.deleteSchema(input),
    options,
  );
}

export type McpToolEntry =
  | ReturnType<typeof createListSchemasTool>
  | ReturnType<typeof createGetSchemaEntityTagTool>
  | ReturnType<typeof createGetSchemaTool>
  | ReturnType<typeof createCreateOrUpdateSchemaTool>
  | ReturnType<typeof createDeleteSchemaTool>;

export const MCP_TOOLS: readonly [
  ReturnType<typeof createListSchemasTool>,
  ReturnType<typeof createGetSchemaEntityTagTool>,
  ReturnType<typeof createGetSchemaTool>,
  ReturnType<typeof createCreateOrUpdateSchemaTool>,
  ReturnType<typeof createDeleteSchemaTool>,
] = [
  createListSchemasTool(),
  createGetSchemaEntityTagTool(),
  createGetSchemaTool(),
  createCreateOrUpdateSchemaTool(),
  createDeleteSchemaTool(),
];

export function findTool(name: string): McpToolEntry | undefined {
  return (MCP_TOOLS as readonly McpToolEntry[]).find((tool) => tool.name === name);
}
