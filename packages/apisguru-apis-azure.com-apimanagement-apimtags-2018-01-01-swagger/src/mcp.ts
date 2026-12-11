import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type TagCollection,
  type TagContract,
  type TagDescriptionCollection,
  type TagDescriptionContract,
  type TagResourceCollection,
} from "./client";
import { redactText } from "./security";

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

/** Semantic MCP server exposing every operation of the Tag service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimtags-2018-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const API_PATH = `${SERVICE_BASE}/apis/{apiId}`;
const OP_PATH = `${API_PATH}/operations/{operationId}`;
const PRODUCT_PATH = `${SERVICE_BASE}/products/{productId}`;
const TAG_PATH = `${SERVICE_BASE}/tags/{tagId}`;

const OP_TAGS = `${OP_PATH}/tags`;
const OP_TAG = `${OP_TAGS}/{tagId}`;
const API_TAGS = `${API_PATH}/tags`;
const API_TAG = `${API_TAGS}/{tagId}`;
const API_TAG_DESCS = `${API_PATH}/tagDescriptions`;
const API_TAG_DESC = `${API_TAG_DESCS}/{tagId}`;
const PRODUCT_TAGS = `${PRODUCT_PATH}/tags`;
const PRODUCT_TAG = `${PRODUCT_TAGS}/{tagId}`;
const SERVICE_TAGS = `${SERVICE_BASE}/tags`;
const OPERATIONS_BY_TAGS = `${API_PATH}/operationsByTags`;

/** Longest string any MCP field accepts, bounding payload size. */
const MAX_FIELD = 4096;
/** Deepest object/array nesting any MCP body accepts. */
const MAX_DEPTH = 8;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the resource group");

const serviceNameSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service");

const apiIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("API revision identifier, unique in the current API Management service instance");

const operationIdSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^(?:[\w]+|[\w][\w-]+[\w])$/)
  .describe("Operation identifier within an API, unique in the current API Management service instance");

const productIdSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^(?:[\w]+|[\w][\w-]+[\w])$/)
  .describe("Product identifier, unique in the current API Management service instance");

const tagIdSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^(?:[\w]+|[\w][\w-]+[\w])$/)
  .describe("Tag identifier, unique in the current API Management service instance");

const ifMatchSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[\w.:/*+-]+$/)
  .describe("ETag of the entity; use * for an unconditional operation");

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional()
  .describe("Client API version override (defaults to 2018-01-01)");

const filterSchema = z.string().max(MAX_FIELD).optional().describe("OData filter expression");
const topSchema = z.number().int().min(1).max(1000).optional().describe("Number of records to return");
const skipSchema = z.number().int().min(0).max(1_000_000).optional().describe("Number of records to skip");
const tagsFilterSchema = z.string().max(MAX_FIELD).optional().describe("Comma separated tag names");

const serviceFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const apiFields = { ...serviceFields, apiId: apiIdSchema };
const operationFields = { ...apiFields, operationId: operationIdSchema };
const productFields = { ...serviceFields, productId: productIdSchema };
const tagFields = { ...serviceFields, tagId: tagIdSchema };
const operationTagFields = { ...operationFields, tagId: tagIdSchema };
const apiTagFields = { ...apiFields, tagId: tagIdSchema };
const productTagFields = { ...productFields, tagId: tagIdSchema };
const listFields = { filter: filterSchema, top: topSchema, skip: skipSchema };

const serviceListSchema = z.object({ ...serviceFields, ...listFields }).strict();
const apiListSchema = z.object({ ...apiFields, ...listFields }).strict();
const operationListSchema = z.object({ ...operationFields, ...listFields }).strict();
const operationByTagsSchema = z.object({ ...apiFields, ...listFields, tags: tagsFilterSchema }).strict();
const productListSchema = z.object({ ...productFields, ...listFields }).strict();
const tagSchema = z.object(tagFields).strict();
const operationTagSchema = z.object(operationTagFields).strict();
const apiTagSchema = z.object(apiTagFields).strict();
const productTagSchema = z.object(productTagFields).strict();
const operationTagAssignSchema = z.object({ ...operationTagFields, ifMatch: ifMatchSchema.optional() }).strict();
const apiTagAssignSchema = z.object({ ...apiTagFields, ifMatch: ifMatchSchema.optional() }).strict();
const productTagAssignSchema = z.object({ ...productTagFields, ifMatch: ifMatchSchema.optional() }).strict();
const operationTagDeleteSchema = z.object({ ...operationTagFields, ifMatch: ifMatchSchema }).strict();
const apiTagDeleteSchema = z.object({ ...apiTagFields, ifMatch: ifMatchSchema }).strict();
const productTagDeleteSchema = z.object({ ...productTagFields, ifMatch: ifMatchSchema }).strict();
const apiTagDescriptionDeleteSchema = z.object({ ...apiTagFields, ifMatch: ifMatchSchema }).strict();
const tagDeleteSchema = z.object({ ...tagFields, ifMatch: ifMatchSchema }).strict();

const tagCreateUpdateParametersSchema = z
  .object({
    properties: z
      .object({
        displayName: z.string().min(1).max(160).describe("Tag name"),
      })
      .strict()
      .optional(),
  })
  .strict();

const tagDescriptionCreateParametersSchema = z
  .object({
    properties: z
      .object({
        description: z.string().max(MAX_FIELD).optional(),
        externalDocsDescription: z.string().max(MAX_FIELD).optional(),
        externalDocsUrl: z.string().max(2000).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const tagUpdateSchema = z
  .object({ ...tagFields, ifMatch: ifMatchSchema, body: tagCreateUpdateParametersSchema })
  .strict();
const tagCreateSchema = z.object({ ...tagFields, body: tagCreateUpdateParametersSchema }).strict();
const tagDescriptionCreateSchema = z
  .object({ ...apiTagFields, ifMatch: ifMatchSchema.optional(), body: tagDescriptionCreateParametersSchema })
  .strict();

/**
 * Reject prototype-polluting payloads before Zod even looks at them: a key
 * named `__proto__`, `constructor` or `prototype` anywhere in the tree is an
 * injection attempt, and absurdly deep nesting is a denial-of-service attempt.
 */
function assertSafeInput(input: unknown, depth = 0): void {
  if (depth > MAX_DEPTH) {
    throw new Error("Input nesting too deep");
  }
  if (input === null || typeof input !== "object") {
    return;
  }
  if (Array.isArray(input)) {
    for (const item of input) {
      assertSafeInput(item, depth + 1);
    }
    return;
  }
  for (const key of Object.getOwnPropertyNames(input)) {
    if (key === "__proto__" || key === "constructor" || key === "prototype") {
      throw new Error(`Unsafe object key in tool input: ${key}`);
    }
    const descriptor = Object.getOwnPropertyDescriptor(input, key);
    if (descriptor && "value" in descriptor) {
      assertSafeInput(descriptor.value, depth + 1);
    }
  }
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown, secret?: string): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const message = redactText(raw, secret);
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
    assertSafeInput(input);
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

interface ServiceArgs {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

interface ApiArgs extends ServiceArgs {
  apiId: string;
}

interface OperationArgs extends ApiArgs {
  operationId: string;
}

interface ProductArgs extends ServiceArgs {
  productId: string;
}

function serviceArgs(parsed: ServiceArgs): ServiceArgs {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
  };
}

function apiArgs(parsed: ApiArgs): ApiArgs {
  return { ...serviceArgs(parsed), apiId: parsed.apiId };
}

function operationArgs(parsed: OperationArgs): OperationArgs {
  return { ...apiArgs(parsed), operationId: parsed.operationId };
}

function productArgs(parsed: ProductArgs): ProductArgs {
  return { ...serviceArgs(parsed), productId: parsed.productId };
}

function listArgs(parsed: { filter?: string; top?: number; skip?: number }): {
  filter?: string;
  top?: number;
  skip?: number;
} {
  return { filter: parsed.filter, top: parsed.top, skip: parsed.skip };
}

function done(action: string, status: number): string {
  return `${status} ${action}`;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "tag_list_by_operation",
      description:
        "Lists all tags associated with an API operation: GET .../apis/{apiId}/operations/{operationId}/tags.",
      method: "GET",
      path: OP_TAGS,
      operationId: "Tag_ListByOperation",
      inputSchema: operationListSchema,
      handler: (input) =>
        run(operationListSchema, input, async (parsed): Promise<TagCollection> =>
          client.tagListByOperation(operationArgs(parsed), listArgs(parsed), {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "tag_detach_from_operation",
      description:
        "Detaches a tag from an API operation: DELETE .../operations/{operationId}/tags/{tagId}. Requires If-Match.",
      method: "DELETE",
      path: OP_TAG,
      operationId: "Tag_DetachFromOperation",
      inputSchema: operationTagDeleteSchema,
      handler: (input) =>
        run(operationTagDeleteSchema, input, async (parsed): Promise<string> => {
          await client.tagDetachFromOperation(
            { ...operationArgs(parsed), tagId: parsed.tagId },
            parsed.ifMatch,
            { apiVersion: parsed.apiVersion }
          );
          return done("tag detached from operation", 204);
        }),
    },
    {
      name: "tag_get_by_operation",
      description: "Gets the tag associated with an API operation: GET .../operations/{operationId}/tags/{tagId}.",
      method: "GET",
      path: OP_TAG,
      operationId: "Tag_GetByOperation",
      inputSchema: operationTagSchema,
      handler: (input) =>
        run(operationTagSchema, input, async (parsed): Promise<TagContract> =>
          client.tagGetByOperation(
            { ...operationArgs(parsed), tagId: parsed.tagId },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "tag_get_entity_state_by_operation",
      description:
        "Gets the entity state version of a tag on an operation: HEAD .../operations/{operationId}/tags/{tagId}.",
      method: "HEAD",
      path: OP_TAG,
      operationId: "Tag_GetEntityStateByOperation",
      inputSchema: operationTagSchema,
      handler: (input) =>
        run(operationTagSchema, input, async (parsed): Promise<string> => {
          await client.tagGetEntityStateByOperation(
            { ...operationArgs(parsed), tagId: parsed.tagId },
            { apiVersion: parsed.apiVersion }
          );
          return done("operation tag entity state read", 200);
        }),
    },
    {
      name: "tag_assign_to_operation",
      description: "Assigns a tag to an API operation: PUT .../operations/{operationId}/tags/{tagId}.",
      method: "PUT",
      path: OP_TAG,
      operationId: "Tag_AssignToOperation",
      inputSchema: operationTagAssignSchema,
      handler: (input) =>
        run(operationTagAssignSchema, input, async (parsed): Promise<TagContract> =>
          client.tagAssignToOperation(
            { ...operationArgs(parsed), tagId: parsed.tagId },
            parsed.ifMatch,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "operation_list_by_tags",
      description: "Lists a collection of operations associated with tags: GET .../apis/{apiId}/operationsByTags.",
      method: "GET",
      path: OPERATIONS_BY_TAGS,
      operationId: "Operation_ListByTags",
      inputSchema: operationByTagsSchema,
      handler: (input) =>
        run(operationByTagsSchema, input, async (parsed): Promise<TagResourceCollection> =>
          client.operationListByTags(
            apiArgs(parsed),
            { ...listArgs(parsed), tags: parsed.tags },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "tag_description_list_by_api",
      description: "Lists all tag descriptions in scope of an API: GET .../apis/{apiId}/tagDescriptions.",
      method: "GET",
      path: API_TAG_DESCS,
      operationId: "TagDescription_ListByApi",
      inputSchema: apiListSchema,
      handler: (input) =>
        run(apiListSchema, input, async (parsed): Promise<TagDescriptionCollection> =>
          client.tagDescriptionListByApi(apiArgs(parsed), listArgs(parsed), {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "tag_description_delete",
      description:
        "Deletes a tag description for an API: DELETE .../apis/{apiId}/tagDescriptions/{tagId}. Requires If-Match.",
      method: "DELETE",
      path: API_TAG_DESC,
      operationId: "TagDescription_Delete",
      inputSchema: apiTagDescriptionDeleteSchema,
      handler: (input) =>
        run(apiTagDescriptionDeleteSchema, input, async (parsed): Promise<string> => {
          await client.tagDescriptionDelete({ ...apiArgs(parsed), tagId: parsed.tagId }, parsed.ifMatch, {
            apiVersion: parsed.apiVersion,
          });
          return done("tag description deleted", 204);
        }),
    },
    {
      name: "tag_description_get",
      description: "Gets a tag description of an API: GET .../apis/{apiId}/tagDescriptions/{tagId}.",
      method: "GET",
      path: API_TAG_DESC,
      operationId: "TagDescription_Get",
      inputSchema: apiTagSchema,
      handler: (input) =>
        run(apiTagSchema, input, async (parsed): Promise<TagDescriptionContract> =>
          client.tagDescriptionGet({ ...apiArgs(parsed), tagId: parsed.tagId }, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "tag_description_get_entity_state",
      description:
        "Gets the entity state version of a tag description: HEAD .../apis/{apiId}/tagDescriptions/{tagId}.",
      method: "HEAD",
      path: API_TAG_DESC,
      operationId: "TagDescription_GetEntityState",
      inputSchema: apiTagSchema,
      handler: (input) =>
        run(apiTagSchema, input, async (parsed): Promise<string> => {
          await client.tagDescriptionGetEntityState(
            { ...apiArgs(parsed), tagId: parsed.tagId },
            { apiVersion: parsed.apiVersion }
          );
          return done("tag description entity state read", 200);
        }),
    },
    {
      name: "tag_description_create_or_update",
      description:
        "Creates or updates a tag description in scope of an API: PUT .../apis/{apiId}/tagDescriptions/{tagId}.",
      method: "PUT",
      path: API_TAG_DESC,
      operationId: "TagDescription_CreateOrUpdate",
      inputSchema: tagDescriptionCreateSchema,
      handler: (input) =>
        run(tagDescriptionCreateSchema, input, async (parsed): Promise<TagDescriptionContract> =>
          client.tagDescriptionCreateOrUpdate(
            { ...apiArgs(parsed), tagId: parsed.tagId },
            parsed.body,
            parsed.ifMatch,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "tag_list_by_api",
      description: "Lists all tags associated with an API: GET .../apis/{apiId}/tags.",
      method: "GET",
      path: API_TAGS,
      operationId: "Tag_ListByApi",
      inputSchema: apiListSchema,
      handler: (input) =>
        run(apiListSchema, input, async (parsed): Promise<TagCollection> =>
          client.tagListByApi(apiArgs(parsed), listArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "tag_detach_from_api",
      description: "Detaches a tag from an API: DELETE .../apis/{apiId}/tags/{tagId}. Requires If-Match.",
      method: "DELETE",
      path: API_TAG,
      operationId: "Tag_DetachFromApi",
      inputSchema: apiTagDeleteSchema,
      handler: (input) =>
        run(apiTagDeleteSchema, input, async (parsed): Promise<string> => {
          await client.tagDetachFromApi({ ...apiArgs(parsed), tagId: parsed.tagId }, parsed.ifMatch, {
            apiVersion: parsed.apiVersion,
          });
          return done("tag detached from API", 204);
        }),
    },
    {
      name: "tag_get_by_api",
      description: "Gets the tag associated with an API: GET .../apis/{apiId}/tags/{tagId}.",
      method: "GET",
      path: API_TAG,
      operationId: "Tag_GetByApi",
      inputSchema: apiTagSchema,
      handler: (input) =>
        run(apiTagSchema, input, async (parsed): Promise<TagContract> =>
          client.tagGetByApi({ ...apiArgs(parsed), tagId: parsed.tagId }, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "tag_get_entity_state_by_api",
      description: "Gets the entity state version of a tag on an API: HEAD .../apis/{apiId}/tags/{tagId}.",
      method: "HEAD",
      path: API_TAG,
      operationId: "Tag_GetEntityStateByApi",
      inputSchema: apiTagSchema,
      handler: (input) =>
        run(apiTagSchema, input, async (parsed): Promise<string> => {
          await client.tagGetEntityStateByApi(
            { ...apiArgs(parsed), tagId: parsed.tagId },
            { apiVersion: parsed.apiVersion }
          );
          return done("API tag entity state read", 200);
        }),
    },
    {
      name: "tag_assign_to_api",
      description: "Assigns a tag to an API: PUT .../apis/{apiId}/tags/{tagId}.",
      method: "PUT",
      path: API_TAG,
      operationId: "Tag_AssignToApi",
      inputSchema: apiTagAssignSchema,
      handler: (input) =>
        run(apiTagAssignSchema, input, async (parsed): Promise<TagContract> =>
          client.tagAssignToApi({ ...apiArgs(parsed), tagId: parsed.tagId }, parsed.ifMatch, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "tag_list_by_product",
      description: "Lists all tags associated with a product: GET .../products/{productId}/tags.",
      method: "GET",
      path: PRODUCT_TAGS,
      operationId: "Tag_ListByProduct",
      inputSchema: productListSchema,
      handler: (input) =>
        run(productListSchema, input, async (parsed): Promise<TagCollection> =>
          client.tagListByProduct(productArgs(parsed), listArgs(parsed), {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "tag_detach_from_product",
      description: "Detaches a tag from a product: DELETE .../products/{productId}/tags/{tagId}. Requires If-Match.",
      method: "DELETE",
      path: PRODUCT_TAG,
      operationId: "Tag_DetachFromProduct",
      inputSchema: productTagDeleteSchema,
      handler: (input) =>
        run(productTagDeleteSchema, input, async (parsed): Promise<string> => {
          await client.tagDetachFromProduct(
            { ...productArgs(parsed), tagId: parsed.tagId },
            parsed.ifMatch,
            { apiVersion: parsed.apiVersion }
          );
          return done("tag detached from product", 204);
        }),
    },
    {
      name: "tag_get_by_product",
      description: "Gets the tag associated with a product: GET .../products/{productId}/tags/{tagId}.",
      method: "GET",
      path: PRODUCT_TAG,
      operationId: "Tag_GetByProduct",
      inputSchema: productTagSchema,
      handler: (input) =>
        run(productTagSchema, input, async (parsed): Promise<TagContract> =>
          client.tagGetByProduct(
            { ...productArgs(parsed), tagId: parsed.tagId },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "tag_get_entity_state_by_product",
      description:
        "Gets the entity state version of a tag on a product: HEAD .../products/{productId}/tags/{tagId}.",
      method: "HEAD",
      path: PRODUCT_TAG,
      operationId: "Tag_GetEntityStateByProduct",
      inputSchema: productTagSchema,
      handler: (input) =>
        run(productTagSchema, input, async (parsed): Promise<string> => {
          await client.tagGetEntityStateByProduct(
            { ...productArgs(parsed), tagId: parsed.tagId },
            { apiVersion: parsed.apiVersion }
          );
          return done("product tag entity state read", 200);
        }),
    },
    {
      name: "tag_assign_to_product",
      description: "Assigns a tag to a product: PUT .../products/{productId}/tags/{tagId}.",
      method: "PUT",
      path: PRODUCT_TAG,
      operationId: "Tag_AssignToProduct",
      inputSchema: productTagAssignSchema,
      handler: (input) =>
        run(productTagAssignSchema, input, async (parsed): Promise<TagContract> =>
          client.tagAssignToProduct(
            { ...productArgs(parsed), tagId: parsed.tagId },
            parsed.ifMatch,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "tag_list_by_service",
      description: "Lists a collection of tags defined within a service instance: GET .../service/{serviceName}/tags.",
      method: "GET",
      path: SERVICE_TAGS,
      operationId: "Tag_ListByService",
      inputSchema: serviceListSchema,
      handler: (input) =>
        run(serviceListSchema, input, async (parsed): Promise<TagCollection> =>
          client.tagListByService(serviceArgs(parsed), listArgs(parsed), {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "tag_delete",
      description: "Deletes a specific tag of the service instance: DELETE .../tags/{tagId}. Requires If-Match.",
      method: "DELETE",
      path: TAG_PATH,
      operationId: "Tag_Delete",
      inputSchema: tagDeleteSchema,
      handler: (input) =>
        run(tagDeleteSchema, input, async (parsed): Promise<string> => {
          await client.tagDelete({ ...serviceArgs(parsed), tagId: parsed.tagId }, parsed.ifMatch, {
            apiVersion: parsed.apiVersion,
          });
          return done("tag deleted", 204);
        }),
    },
    {
      name: "tag_get",
      description: "Gets the details of a tag specified by its identifier: GET .../tags/{tagId}.",
      method: "GET",
      path: TAG_PATH,
      operationId: "Tag_Get",
      inputSchema: tagSchema,
      handler: (input) =>
        run(tagSchema, input, async (parsed): Promise<TagContract> =>
          client.tagGet({ ...serviceArgs(parsed), tagId: parsed.tagId }, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "tag_get_entity_state",
      description: "Gets the entity state version of a tag: HEAD .../tags/{tagId}.",
      method: "HEAD",
      path: TAG_PATH,
      operationId: "Tag_GetEntityState",
      inputSchema: tagSchema,
      handler: (input) =>
        run(tagSchema, input, async (parsed): Promise<string> => {
          await client.tagGetEntityState(
            { ...serviceArgs(parsed), tagId: parsed.tagId },
            { apiVersion: parsed.apiVersion }
          );
          return done("tag entity state read", 200);
        }),
    },
    {
      name: "tag_update",
      description: "Updates the details of a tag: PATCH .../tags/{tagId}. Requires If-Match.",
      method: "PATCH",
      path: TAG_PATH,
      operationId: "Tag_Update",
      inputSchema: tagUpdateSchema,
      handler: (input) =>
        run(tagUpdateSchema, input, async (parsed): Promise<string> => {
          await client.tagUpdate(
            { ...serviceArgs(parsed), tagId: parsed.tagId },
            parsed.body,
            parsed.ifMatch,
            { apiVersion: parsed.apiVersion }
          );
          return done("tag updated", 204);
        }),
    },
    {
      name: "tag_create_or_update",
      description: "Creates or updates a tag: PUT .../tags/{tagId}.",
      method: "PUT",
      path: TAG_PATH,
      operationId: "Tag_CreateOrUpdate",
      inputSchema: tagCreateSchema,
      handler: (input) =>
        run(tagCreateSchema, input, async (parsed): Promise<TagContract> =>
          client.tagCreateOrUpdate(
            { ...serviceArgs(parsed), tagId: parsed.tagId },
            parsed.body,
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
