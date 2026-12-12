/**
 * The MCP tool catalogue as one data table: every row is one OpenAPI
 * operation, its Zod input schema and the SDK call that executes it. The tool
 * objects are then built from the table with a loop.
 */
import type { z } from "zod";
import type { OrchidClient } from "./client";
import { PATHS } from "./routes";
import { SCHEMAS } from "./schemas";

/** One catalogue row: the OpenAPI operation plus its schema and executor. */
export interface ToolRow {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: z.ZodTypeAny;
  readonly run: (client: OrchidClient, input: z.output<z.ZodTypeAny>) => Promise<unknown>;
}

/** Parsed tool input, read field by field (no per-call schema inference). */
type Args = Record<string, unknown>;

function text(input: Args, key: string): string {
  return String(input[key]);
}

function optionalText(input: Args, key: string): string | undefined {
  const value = input[key];
  return typeof value === "string" ? value : undefined;
}

function serviceArgs(input: Args): {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
} {
  return {
    subscriptionId: text(input, "subscriptionId"),
    resourceGroupName: text(input, "resourceGroupName"),
    serviceName: text(input, "serviceName"),
  };
}

function apiArgs(input: Args): ReturnType<typeof serviceArgs> & { apiId: string } {
  return { ...serviceArgs(input), apiId: text(input, "apiId") };
}

function operationArgs(input: Args): ReturnType<typeof apiArgs> & { operationId: string } {
  return { ...apiArgs(input), operationId: text(input, "operationId") };
}

function productArgs(input: Args): ReturnType<typeof serviceArgs> & { productId: string } {
  return { ...serviceArgs(input), productId: text(input, "productId") };
}

function listArgs(input: Args): { filter?: string; top?: number; skip?: number } {
  const top = input["top"];
  const skip = input["skip"];
  return {
    filter: optionalText(input, "filter"),
    top: typeof top === "number" ? top : undefined,
    skip: typeof skip === "number" ? skip : undefined,
  };
}

function options(input: Args): { apiVersion?: string } {
  return { apiVersion: optionalText(input, "apiVersion") };
}

function done(action: string, status: number): string {
  return `${status} ${action}`;
}

const S = PATHS.service;
const A = PATHS.api;
const O = PATHS.operation;
const P = PATHS.product;

/** 100% of the OpenAPI operations, in document order. */
export const TOOL_ROWS: readonly ToolRow[] = [
  {
    name: "tag_list_by_operation",
    description: "Lists all tags associated with an API operation: GET .../operations/{operationId}/tags.",
    method: "GET",
    path: `${O}/tags`,
    operationId: "Tag_ListByOperation",
    schema: SCHEMAS.operationList,
    run: (client, input) => client.tagListByOperation(operationArgs(input), listArgs(input), options(input)),
  },
  {
    name: "tag_detach_from_operation",
    description: "Detaches a tag from an operation: DELETE .../operations/{operationId}/tags/{tagId}.",
    method: "DELETE",
    path: `${O}/tags/{tagId}`,
    operationId: "Tag_DetachFromOperation",
    schema: SCHEMAS.operationTagDelete,
    run: async (client, input) => {
      await client.tagDetachFromOperation(
        { ...operationArgs(input), tagId: text(input, "tagId") },
        text(input, "ifMatch"),
        options(input)
      );
      return done("tag detached from operation", 204);
    },
  },
  {
    name: "tag_get_by_operation",
    description: "Gets the tag associated with an operation: GET .../operations/{operationId}/tags/{tagId}.",
    method: "GET",
    path: `${O}/tags/{tagId}`,
    operationId: "Tag_GetByOperation",
    schema: SCHEMAS.operationTag,
    run: (client, input) =>
      client.tagGetByOperation({ ...operationArgs(input), tagId: text(input, "tagId") }, options(input)),
  },
  {
    name: "tag_get_entity_state_by_operation",
    description: "Entity state version of a tag on an operation: HEAD .../operations/{operationId}/tags/{tagId}.",
    method: "HEAD",
    path: `${O}/tags/{tagId}`,
    operationId: "Tag_GetEntityStateByOperation",
    schema: SCHEMAS.operationTag,
    run: async (client, input) => {
      await client.tagGetEntityStateByOperation(
        { ...operationArgs(input), tagId: text(input, "tagId") },
        options(input)
      );
      return done("operation tag entity state read", 200);
    },
  },
  {
    name: "tag_assign_to_operation",
    description: "Assigns a tag to an operation: PUT .../operations/{operationId}/tags/{tagId}.",
    method: "PUT",
    path: `${O}/tags/{tagId}`,
    operationId: "Tag_AssignToOperation",
    schema: SCHEMAS.operationTagAssign,
    run: (client, input) =>
      client.tagAssignToOperation(
        { ...operationArgs(input), tagId: text(input, "tagId") },
        optionalText(input, "ifMatch"),
        options(input)
      ),
  },
  {
    name: "operation_list_by_tags",
    description: "Lists operations associated with tags: GET .../apis/{apiId}/operationsByTags.",
    method: "GET",
    path: PATHS.operationsByTags,
    operationId: "Operation_ListByTags",
    schema: SCHEMAS.operationByTags,
    run: (client, input) =>
      client.operationListByTags(
        apiArgs(input),
        { ...listArgs(input), tags: optionalText(input, "tags") },
        options(input)
      ),
  },
  {
    name: "tag_description_list_by_api",
    description: "Lists all tag descriptions in scope of an API: GET .../apis/{apiId}/tagDescriptions.",
    method: "GET",
    path: PATHS.tagDescriptions,
    operationId: "TagDescription_ListByApi",
    schema: SCHEMAS.apiList,
    run: (client, input) => client.tagDescriptionListByApi(apiArgs(input), listArgs(input), options(input)),
  },
  {
    name: "tag_description_delete",
    description: "Deletes a tag description for an API: DELETE .../apis/{apiId}/tagDescriptions/{tagId}.",
    method: "DELETE",
    path: `${PATHS.tagDescriptions}/{tagId}`,
    operationId: "TagDescription_Delete",
    schema: SCHEMAS.apiTagDescriptionDelete,
    run: async (client, input) => {
      await client.tagDescriptionDelete(
        { ...apiArgs(input), tagId: text(input, "tagId") },
        text(input, "ifMatch"),
        options(input)
      );
      return done("tag description deleted", 204);
    },
  },
  {
    name: "tag_description_get",
    description: "Gets a tag description of an API: GET .../apis/{apiId}/tagDescriptions/{tagId}.",
    method: "GET",
    path: `${PATHS.tagDescriptions}/{tagId}`,
    operationId: "TagDescription_Get",
    schema: SCHEMAS.apiTag,
    run: (client, input) =>
      client.tagDescriptionGet({ ...apiArgs(input), tagId: text(input, "tagId") }, options(input)),
  },
  {
    name: "tag_description_get_entity_state",
    description: "Entity state version of a tag description: HEAD .../apis/{apiId}/tagDescriptions/{tagId}.",
    method: "HEAD",
    path: `${PATHS.tagDescriptions}/{tagId}`,
    operationId: "TagDescription_GetEntityState",
    schema: SCHEMAS.apiTag,
    run: async (client, input) => {
      await client.tagDescriptionGetEntityState(
        { ...apiArgs(input), tagId: text(input, "tagId") },
        options(input)
      );
      return done("tag description entity state read", 200);
    },
  },
  {
    name: "tag_description_create_or_update",
    description: "Creates or updates a tag description: PUT .../apis/{apiId}/tagDescriptions/{tagId}.",
    method: "PUT",
    path: `${PATHS.tagDescriptions}/{tagId}`,
    operationId: "TagDescription_CreateOrUpdate",
    schema: SCHEMAS.tagDescriptionCreate,
    run: (client, input) =>
      client.tagDescriptionCreateOrUpdate(
        { ...apiArgs(input), tagId: text(input, "tagId") },
        input["body"] as { properties?: { description?: string } },
        optionalText(input, "ifMatch"),
        options(input)
      ),
  },
  {
    name: "tag_list_by_api",
    description: "Lists all tags associated with an API: GET .../apis/{apiId}/tags.",
    method: "GET",
    path: `${A}/tags`,
    operationId: "Tag_ListByApi",
    schema: SCHEMAS.apiList,
    run: (client, input) => client.tagListByApi(apiArgs(input), listArgs(input), options(input)),
  },
  {
    name: "tag_detach_from_api",
    description: "Detaches a tag from an API: DELETE .../apis/{apiId}/tags/{tagId}.",
    method: "DELETE",
    path: `${A}/tags/{tagId}`,
    operationId: "Tag_DetachFromApi",
    schema: SCHEMAS.apiTagDelete,
    run: async (client, input) => {
      await client.tagDetachFromApi(
        { ...apiArgs(input), tagId: text(input, "tagId") },
        text(input, "ifMatch"),
        options(input)
      );
      return done("tag detached from API", 204);
    },
  },
  {
    name: "tag_get_by_api",
    description: "Gets the tag associated with an API: GET .../apis/{apiId}/tags/{tagId}.",
    method: "GET",
    path: `${A}/tags/{tagId}`,
    operationId: "Tag_GetByApi",
    schema: SCHEMAS.apiTag,
    run: (client, input) =>
      client.tagGetByApi({ ...apiArgs(input), tagId: text(input, "tagId") }, options(input)),
  },
  {
    name: "tag_get_entity_state_by_api",
    description: "Entity state version of a tag on an API: HEAD .../apis/{apiId}/tags/{tagId}.",
    method: "HEAD",
    path: `${A}/tags/{tagId}`,
    operationId: "Tag_GetEntityStateByApi",
    schema: SCHEMAS.apiTag,
    run: async (client, input) => {
      await client.tagGetEntityStateByApi(
        { ...apiArgs(input), tagId: text(input, "tagId") },
        options(input)
      );
      return done("API tag entity state read", 200);
    },
  },
  {
    name: "tag_assign_to_api",
    description: "Assigns a tag to an API: PUT .../apis/{apiId}/tags/{tagId}.",
    method: "PUT",
    path: `${A}/tags/{tagId}`,
    operationId: "Tag_AssignToApi",
    schema: SCHEMAS.apiTagAssign,
    run: (client, input) =>
      client.tagAssignToApi(
        { ...apiArgs(input), tagId: text(input, "tagId") },
        optionalText(input, "ifMatch"),
        options(input)
      ),
  },
  {
    name: "tag_list_by_product",
    description: "Lists all tags associated with a product: GET .../products/{productId}/tags.",
    method: "GET",
    path: `${P}/tags`,
    operationId: "Tag_ListByProduct",
    schema: SCHEMAS.productList,
    run: (client, input) => client.tagListByProduct(productArgs(input), listArgs(input), options(input)),
  },
  {
    name: "tag_detach_from_product",
    description: "Detaches a tag from a product: DELETE .../products/{productId}/tags/{tagId}.",
    method: "DELETE",
    path: `${P}/tags/{tagId}`,
    operationId: "Tag_DetachFromProduct",
    schema: SCHEMAS.productTagDelete,
    run: async (client, input) => {
      await client.tagDetachFromProduct(
        { ...productArgs(input), tagId: text(input, "tagId") },
        text(input, "ifMatch"),
        options(input)
      );
      return done("tag detached from product", 204);
    },
  },
  {
    name: "tag_get_by_product",
    description: "Gets the tag associated with a product: GET .../products/{productId}/tags/{tagId}.",
    method: "GET",
    path: `${P}/tags/{tagId}`,
    operationId: "Tag_GetByProduct",
    schema: SCHEMAS.productTag,
    run: (client, input) =>
      client.tagGetByProduct({ ...productArgs(input), tagId: text(input, "tagId") }, options(input)),
  },
  {
    name: "tag_get_entity_state_by_product",
    description: "Entity state version of a tag on a product: HEAD .../products/{productId}/tags/{tagId}.",
    method: "HEAD",
    path: `${P}/tags/{tagId}`,
    operationId: "Tag_GetEntityStateByProduct",
    schema: SCHEMAS.productTag,
    run: async (client, input) => {
      await client.tagGetEntityStateByProduct(
        { ...productArgs(input), tagId: text(input, "tagId") },
        options(input)
      );
      return done("product tag entity state read", 200);
    },
  },
  {
    name: "tag_assign_to_product",
    description: "Assigns a tag to a product: PUT .../products/{productId}/tags/{tagId}.",
    method: "PUT",
    path: `${P}/tags/{tagId}`,
    operationId: "Tag_AssignToProduct",
    schema: SCHEMAS.productTagAssign,
    run: (client, input) =>
      client.tagAssignToProduct(
        { ...productArgs(input), tagId: text(input, "tagId") },
        optionalText(input, "ifMatch"),
        options(input)
      ),
  },
  {
    name: "tag_list_by_service",
    description: "Lists the tags defined within a service instance: GET .../service/{serviceName}/tags.",
    method: "GET",
    path: `${S}/tags`,
    operationId: "Tag_ListByService",
    schema: SCHEMAS.serviceList,
    run: (client, input) => client.tagListByService(serviceArgs(input), listArgs(input), options(input)),
  },
  {
    name: "tag_delete",
    description: "Deletes a specific tag of the service instance: DELETE .../tags/{tagId}.",
    method: "DELETE",
    path: `${S}/tags/{tagId}`,
    operationId: "Tag_Delete",
    schema: SCHEMAS.tagDelete,
    run: async (client, input) => {
      await client.tagDelete(
        { ...serviceArgs(input), tagId: text(input, "tagId") },
        text(input, "ifMatch"),
        options(input)
      );
      return done("tag deleted", 204);
    },
  },
  {
    name: "tag_get",
    description: "Gets the details of a tag specified by its identifier: GET .../tags/{tagId}.",
    method: "GET",
    path: `${S}/tags/{tagId}`,
    operationId: "Tag_Get",
    schema: SCHEMAS.tag,
    run: (client, input) =>
      client.tagGet({ ...serviceArgs(input), tagId: text(input, "tagId") }, options(input)),
  },
  {
    name: "tag_get_entity_state",
    description: "Entity state version of a tag: HEAD .../tags/{tagId}.",
    method: "HEAD",
    path: `${S}/tags/{tagId}`,
    operationId: "Tag_GetEntityState",
    schema: SCHEMAS.tag,
    run: async (client, input) => {
      await client.tagGetEntityState(
        { ...serviceArgs(input), tagId: text(input, "tagId") },
        options(input)
      );
      return done("tag entity state read", 200);
    },
  },
  {
    name: "tag_update",
    description: "Updates the details of a tag: PATCH .../tags/{tagId}.",
    method: "PATCH",
    path: `${S}/tags/{tagId}`,
    operationId: "Tag_Update",
    schema: SCHEMAS.tagUpdate,
    run: async (client, input) => {
      await client.tagUpdate(
        { ...serviceArgs(input), tagId: text(input, "tagId") },
        input["body"] as { properties?: { displayName: string } },
        text(input, "ifMatch"),
        options(input)
      );
      return done("tag updated", 204);
    },
  },
  {
    name: "tag_create_or_update",
    description: "Creates or updates a tag: PUT .../tags/{tagId}.",
    method: "PUT",
    path: `${S}/tags/{tagId}`,
    operationId: "Tag_CreateOrUpdate",
    schema: SCHEMAS.tagCreate,
    run: (client, input) =>
      client.tagCreateOrUpdate(
        { ...serviceArgs(input), tagId: text(input, "tagId") },
        input["body"] as { properties?: { displayName: string } },
        options(input)
      ),
  },
];
