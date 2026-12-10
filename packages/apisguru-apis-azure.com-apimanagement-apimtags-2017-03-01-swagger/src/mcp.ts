import { z } from "zod";
import {
  ApiManagementTagsClient,
  API_TAG_DESCRIPTION_PATH,
  API_TAG_DESCRIPTIONS_PATH,
  API_TAG_PATH,
  API_TAGS_PATH,
  OPERATION_TAG_PATH,
  OPERATION_TAGS_PATH,
  OPERATIONS_BY_TAGS_PATH,
  PRODUCT_TAG_PATH,
  PRODUCT_TAGS_PATH,
  TAG_PATH,
  TAGS_PATH,
  type ClientOptions,
} from "./client.js";

const subscriptionId = z.string().min(1).describe("Subscription ID that forms part of the URI for every service call.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const serviceName = z
  .string()
  .min(1)
  .max(50)
  .describe("The name of the API Management service instance.");
const apiId = z
  .string()
  .min(1)
  .max(256)
  .describe("API identifier. Must be unique in the current API Management service instance.");
const operationId = z
  .string()
  .min(1)
  .max(256)
  .describe("Operation identifier within an API. Must be unique in the service instance.");
const productId = z
  .string()
  .min(1)
  .max(256)
  .describe("Product identifier. Must be unique in the current API Management service instance.");
const tagId = z
  .string()
  .min(1)
  .max(256)
  .describe("Tag identifier. Must be unique in the current API Management service instance.");
const ifMatch = z
  .string()
  .min(1)
  .describe('ETag of the entity. Use "*" for unconditional apply of the operation.');
const optionalIfMatch = ifMatch.optional().describe('Optional ETag. Use "*" to unconditionally apply.');
const filter = z.string().optional().describe("OData filter expression applied to the collection.");
const top = z.number().int().min(1).optional().describe("Number of records to return.");
const skip = z.number().int().min(0).optional().describe("Number of records to skip.");

const serviceScope = { subscriptionId, resourceGroupName, serviceName };
const apiScope = { ...serviceScope, apiId };
const operationScope = { ...apiScope, operationId };
const productScope = { ...serviceScope, productId };
const tagScope = { ...serviceScope, tagId };
const listQuery = { $filter: filter, $top: top, $skip: skip };

const tagContractProperties = z
  .object({
    displayName: z.string().min(1).max(160).describe("Tag name."),
  })
  .strict();

const tagDescriptionProperties = z
  .object({
    displayName: z.string().min(1).max(160).optional().describe("Tag name."),
    description: z.string().optional().describe("Description of the Tag."),
    externalDocsDescription: z
      .string()
      .optional()
      .describe("Description of the external resources describing the tag."),
    externalDocsUrl: z
      .string()
      .max(2000)
      .optional()
      .describe("Absolute URL of external resources describing the tag."),
  })
  .strict();

export const TagListByOperationInput = z.object({ ...operationScope, ...listQuery }).strict();
export const TagDetachFromOperationInput = z
  .object({ ...operationScope, tagId, ifMatch })
  .strict();
export const TagGetByOperationInput = z.object({ ...operationScope, tagId }).strict();
export const TagGetEntityStateByOperationInput = z.object({ ...operationScope, tagId }).strict();
export const TagAssignToOperationInput = z
  .object({ ...operationScope, tagId, ifMatch: optionalIfMatch })
  .strict();
export const OperationListByTagsInput = z.object({ ...apiScope, ...listQuery }).strict();
export const TagDescriptionListByApiInput = z.object({ ...apiScope, ...listQuery }).strict();
export const TagDescriptionDeleteInput = z.object({ ...apiScope, tagId, ifMatch }).strict();
export const TagDescriptionGetInput = z.object({ ...apiScope, tagId }).strict();
export const TagDescriptionGetEntityStateInput = z.object({ ...apiScope, tagId }).strict();
export const TagDescriptionCreateOrUpdateInput = z
  .object({ ...apiScope, tagId, ifMatch: optionalIfMatch, body: tagDescriptionProperties })
  .strict();
export const TagListByApiInput = z.object({ ...apiScope, ...listQuery }).strict();
export const TagDetachFromApiInput = z.object({ ...apiScope, tagId, ifMatch }).strict();
export const TagGetByApiInput = z.object({ ...apiScope, tagId }).strict();
export const TagGetEntityStateByApiInput = z.object({ ...apiScope, tagId }).strict();
export const TagAssignToApiInput = z.object({ ...apiScope, tagId, ifMatch: optionalIfMatch }).strict();
export const TagListByProductInput = z.object({ ...productScope, ...listQuery }).strict();
export const TagDetachFromProductInput = z.object({ ...productScope, tagId, ifMatch }).strict();
export const TagGetByProductInput = z.object({ ...productScope, tagId }).strict();
export const TagGetEntityStateByProductInput = z.object({ ...productScope, tagId }).strict();
export const TagAssignToProductInput = z
  .object({ ...productScope, tagId, ifMatch: optionalIfMatch })
  .strict();
export const TagListByServiceInput = z.object({ ...serviceScope, ...listQuery }).strict();
export const TagDeleteInput = z.object({ ...tagScope, ifMatch }).strict();
export const TagGetInput = z.object({ ...tagScope }).strict();
export const TagGetEntityStateInput = z.object({ ...tagScope }).strict();
export const TagUpdateInput = z.object({ ...tagScope, ifMatch, body: tagContractProperties }).strict();
export const TagCreateOrUpdateInput = z.object({ ...tagScope, body: tagContractProperties }).strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new ApiManagementTagsClient(options);
  return [
    {
      name: "apim_tag_list_by_operation",
      description: "Lists all Tags associated with the Operation.",
      method: "GET",
      path: OPERATION_TAGS_PATH,
      operationId: "Tag_ListByOperation",
      inputSchema: TagListByOperationInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = TagListByOperationInput.parse(input);
        return client.tagListByOperation(parsed);
      },
    },
    {
      name: "apim_tag_detach_from_operation",
      description: "Detach the tag from the Operation.",
      method: "DELETE",
      path: OPERATION_TAG_PATH,
      operationId: "Tag_DetachFromOperation",
      inputSchema: TagDetachFromOperationInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = TagDetachFromOperationInput.parse(input);
        const result = await client.tagDetachFromOperation(parsed);
        return { status: result.status, detached: true };
      },
    },
    {
      name: "apim_tag_get_by_operation",
      description: "Get tag associated with the Operation.",
      method: "GET",
      path: OPERATION_TAG_PATH,
      operationId: "Tag_GetByOperation",
      inputSchema: TagGetByOperationInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = TagGetByOperationInput.parse(input);
        return client.tagGetByOperation(parsed);
      },
    },
    {
      name: "apim_tag_get_entity_state_by_operation",
      description: "Gets the entity state version of the tag specified by its identifier.",
      method: "HEAD",
      path: OPERATION_TAG_PATH,
      operationId: "Tag_GetEntityStateByOperation",
      inputSchema: TagGetEntityStateByOperationInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = TagGetEntityStateByOperationInput.parse(input);
        const result = await client.tagGetEntityStateByOperation(parsed);
        return { status: result.status, etag: result.etag };
      },
    },
    {
      name: "apim_tag_assign_to_operation",
      description: "Assign tag to the Operation.",
      method: "PUT",
      path: OPERATION_TAG_PATH,
      operationId: "Tag_AssignToOperation",
      inputSchema: TagAssignToOperationInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = TagAssignToOperationInput.parse(input);
        return client.tagAssignToOperation(parsed);
      },
    },
    {
      name: "apim_operation_list_by_tags",
      description: "Lists a collection of operations associated with tags.",
      method: "GET",
      path: OPERATIONS_BY_TAGS_PATH,
      operationId: "Operation_ListByTags",
      inputSchema: OperationListByTagsInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = OperationListByTagsInput.parse(input);
        return client.operationListByTags(parsed);
      },
    },
    {
      name: "apim_tag_description_list_by_api",
      description:
        "Lists all Tags descriptions in scope of API. Model similar to swagger - tagDescription is defined on API level but tag may be assigned to the Operations.",
      method: "GET",
      path: API_TAG_DESCRIPTIONS_PATH,
      operationId: "TagDescription_ListByApi",
      inputSchema: TagDescriptionListByApiInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = TagDescriptionListByApiInput.parse(input);
        return client.tagDescriptionListByApi(parsed);
      },
    },
    {
      name: "apim_tag_description_delete",
      description: "Delete tag description for the Api.",
      method: "DELETE",
      path: API_TAG_DESCRIPTION_PATH,
      operationId: "TagDescription_Delete",
      inputSchema: TagDescriptionDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = TagDescriptionDeleteInput.parse(input);
        const result = await client.tagDescriptionDelete(parsed);
        return { status: result.status, deleted: true };
      },
    },
    {
      name: "apim_tag_description_get",
      description: "Get tag associated with the API.",
      method: "GET",
      path: API_TAG_DESCRIPTION_PATH,
      operationId: "TagDescription_Get",
      inputSchema: TagDescriptionGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = TagDescriptionGetInput.parse(input);
        return client.tagDescriptionGet(parsed);
      },
    },
    {
      name: "apim_tag_description_get_entity_state",
      description: "Gets the entity state version of the tag specified by its identifier.",
      method: "HEAD",
      path: API_TAG_DESCRIPTION_PATH,
      operationId: "TagDescription_GetEntityState",
      inputSchema: TagDescriptionGetEntityStateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = TagDescriptionGetEntityStateInput.parse(input);
        const result = await client.tagDescriptionGetEntityState(parsed);
        return { status: result.status, etag: result.etag };
      },
    },
    {
      name: "apim_tag_description_create_or_update",
      description: "Create/Update tag description in scope of the Api.",
      method: "PUT",
      path: API_TAG_DESCRIPTION_PATH,
      operationId: "TagDescription_CreateOrUpdate",
      inputSchema: TagDescriptionCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = TagDescriptionCreateOrUpdateInput.parse(input);
        return client.tagDescriptionCreateOrUpdate(parsed);
      },
    },
    {
      name: "apim_tag_list_by_api",
      description: "Lists all Tags associated with the API.",
      method: "GET",
      path: API_TAGS_PATH,
      operationId: "Tag_ListByApi",
      inputSchema: TagListByApiInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = TagListByApiInput.parse(input);
        return client.tagListByApi(parsed);
      },
    },
    {
      name: "apim_tag_detach_from_api",
      description: "Detach the tag from the Api.",
      method: "DELETE",
      path: API_TAG_PATH,
      operationId: "Tag_DetachFromApi",
      inputSchema: TagDetachFromApiInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = TagDetachFromApiInput.parse(input);
        const result = await client.tagDetachFromApi(parsed);
        return { status: result.status, detached: true };
      },
    },
    {
      name: "apim_tag_get_by_api",
      description: "Get tag associated with the API.",
      method: "GET",
      path: API_TAG_PATH,
      operationId: "Tag_GetByApi",
      inputSchema: TagGetByApiInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = TagGetByApiInput.parse(input);
        return client.tagGetByApi(parsed);
      },
    },
    {
      name: "apim_tag_get_entity_state_by_api",
      description: "Gets the entity state version of the tag specified by its identifier.",
      method: "HEAD",
      path: API_TAG_PATH,
      operationId: "Tag_GetEntityStateByApi",
      inputSchema: TagGetEntityStateByApiInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = TagGetEntityStateByApiInput.parse(input);
        const result = await client.tagGetEntityStateByApi(parsed);
        return { status: result.status, etag: result.etag };
      },
    },
    {
      name: "apim_tag_assign_to_api",
      description: "Assign tag to the Api.",
      method: "PUT",
      path: API_TAG_PATH,
      operationId: "Tag_AssignToApi",
      inputSchema: TagAssignToApiInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = TagAssignToApiInput.parse(input);
        return client.tagAssignToApi(parsed);
      },
    },
    {
      name: "apim_tag_list_by_product",
      description: "Lists all Tags associated with the Product.",
      method: "GET",
      path: PRODUCT_TAGS_PATH,
      operationId: "Tag_ListByProduct",
      inputSchema: TagListByProductInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = TagListByProductInput.parse(input);
        return client.tagListByProduct(parsed);
      },
    },
    {
      name: "apim_tag_detach_from_product",
      description: "Detach the tag from the Product.",
      method: "DELETE",
      path: PRODUCT_TAG_PATH,
      operationId: "Tag_DetachFromProduct",
      inputSchema: TagDetachFromProductInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = TagDetachFromProductInput.parse(input);
        const result = await client.tagDetachFromProduct(parsed);
        return { status: result.status, detached: true };
      },
    },
    {
      name: "apim_tag_get_by_product",
      description: "Get tag associated with the Product.",
      method: "GET",
      path: PRODUCT_TAG_PATH,
      operationId: "Tag_GetByProduct",
      inputSchema: TagGetByProductInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = TagGetByProductInput.parse(input);
        return client.tagGetByProduct(parsed);
      },
    },
    {
      name: "apim_tag_get_entity_state_by_product",
      description: "Gets the entity state version of the tag specified by its identifier.",
      method: "HEAD",
      path: PRODUCT_TAG_PATH,
      operationId: "Tag_GetEntityStateByProduct",
      inputSchema: TagGetEntityStateByProductInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = TagGetEntityStateByProductInput.parse(input);
        const result = await client.tagGetEntityStateByProduct(parsed);
        return { status: result.status, etag: result.etag };
      },
    },
    {
      name: "apim_tag_assign_to_product",
      description: "Assign tag to the Product.",
      method: "PUT",
      path: PRODUCT_TAG_PATH,
      operationId: "Tag_AssignToProduct",
      inputSchema: TagAssignToProductInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = TagAssignToProductInput.parse(input);
        return client.tagAssignToProduct(parsed);
      },
    },
    {
      name: "apim_tag_list_by_service",
      description: "Lists a collection of tags defined within a service instance.",
      method: "GET",
      path: TAGS_PATH,
      operationId: "Tag_ListByService",
      inputSchema: TagListByServiceInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = TagListByServiceInput.parse(input);
        return client.tagListByService(parsed);
      },
    },
    {
      name: "apim_tag_delete",
      description: "Deletes specific tag of the API Management service instance.",
      method: "DELETE",
      path: TAG_PATH,
      operationId: "Tag_Delete",
      inputSchema: TagDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = TagDeleteInput.parse(input);
        const result = await client.tagDelete(parsed);
        return { status: result.status, deleted: true };
      },
    },
    {
      name: "apim_tag_get",
      description: "Gets the details of the tag specified by its identifier.",
      method: "GET",
      path: TAG_PATH,
      operationId: "Tag_Get",
      inputSchema: TagGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = TagGetInput.parse(input);
        return client.tagGet(parsed);
      },
    },
    {
      name: "apim_tag_get_entity_state",
      description: "Gets the entity state version of the tag specified by its identifier.",
      method: "HEAD",
      path: TAG_PATH,
      operationId: "Tag_GetEntityState",
      inputSchema: TagGetEntityStateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = TagGetEntityStateInput.parse(input);
        const result = await client.tagGetEntityState(parsed);
        return { status: result.status, etag: result.etag };
      },
    },
    {
      name: "apim_tag_update",
      description: "Updates the details of the tag specified by its identifier.",
      method: "PATCH",
      path: TAG_PATH,
      operationId: "Tag_Update",
      inputSchema: TagUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = TagUpdateInput.parse(input);
        const result = await client.tagUpdate(parsed);
        return { status: result.status, updated: true };
      },
    },
    {
      name: "apim_tag_create_or_update",
      description: "Creates a tag.",
      method: "PUT",
      path: TAG_PATH,
      operationId: "Tag_CreateOrUpdate",
      inputSchema: TagCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = TagCreateOrUpdateInput.parse(input);
        return client.tagCreateOrUpdate(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
