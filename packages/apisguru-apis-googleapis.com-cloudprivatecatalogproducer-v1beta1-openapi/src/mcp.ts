import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Association,
  type Catalog,
  type ClientOptions,
  type CopyProductRequest,
  type Policy,
  type Product,
  type SetIamPolicyRequest,
  type TestIamPermissionsRequest,
  type UploadIconRequest,
  type Version,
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

/** Semantic MCP server exposing every operation of the API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-cloudprivatecatalogproducer-v1beta1-openapi";
const SERVER_VERSION = "v1beta1";

/** Query parameters shared by every operation of this API. */
const commonFields = {
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  key: z.string().min(1).optional().describe("API key"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  prettyPrint: z.boolean().optional().describe("Return indented response"),
  quotaUser: z.string().optional().describe("Quota bucket identifier"),
  fields: z.string().optional().describe("Partial response field selector"),
  uploadProtocol: z.string().optional().describe("Upload protocol"),
  uploadType: z.string().optional().describe("Legacy upload protocol"),
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  callback: z.string().optional().describe("JSONP callback name"),
};

const commonShape = z.object(commonFields).strict();

const pagingFields = {
  pageSize: z.number().int().min(0).optional().describe("Maximum number of resources to return"),
  pageToken: z.string().optional().describe("Pagination token from a previous call"),
};

const jsonObjectSchema = z.record(z.string(), z.unknown());

const catalogSchema = z
  .object({
    createTime: z.string().optional(),
    description: z.string().optional(),
    displayName: z.string().optional(),
    name: z.string().optional(),
    parent: z.string().optional(),
    updateTime: z.string().optional(),
  })
  .strict();

const associationSchema = z
  .object({
    createTime: z.string().optional(),
    name: z.string().optional(),
    resource: z.string().optional(),
  })
  .strict();

const productSchema = z
  .object({
    assetType: z.string().optional(),
    createTime: z.string().optional(),
    displayMetadata: jsonObjectSchema.optional(),
    iconUri: z.string().optional(),
    name: z.string().optional(),
    updateTime: z.string().optional(),
  })
  .strict();

const versionSchema = z
  .object({
    asset: jsonObjectSchema.optional(),
    createTime: z.string().optional(),
    description: z.string().optional(),
    name: z.string().optional(),
    originalAsset: jsonObjectSchema.optional(),
    updateTime: z.string().optional(),
  })
  .strict();

const policySchema = z
  .object({
    auditConfigs: z.array(jsonObjectSchema).optional(),
    bindings: z.array(jsonObjectSchema).optional(),
    etag: z.string().optional(),
    version: z.number().int().min(0).optional(),
  })
  .strict();

const nameField = z
  .string()
  .min(1)
  .describe("Resource name, e.g. catalogs/123/products/456/versions/789");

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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const listCatalogsSchema = commonShape
    .extend({ ...pagingFields, parent: z.string().optional().describe("Parent resource name") })
    .strict();
  const createCatalogSchema = commonShape.extend({ body: catalogSchema }).strict();
  const listOperationsSchema = commonShape
    .extend({
      ...pagingFields,
      filter: z.string().optional().describe("Standard list filter"),
      name: z.string().optional().describe("Parent resource name of the operations"),
    })
    .strict();
  const deleteVersionSchema = commonShape
    .extend({ name: nameField, force: z.boolean().optional().describe("Force deletion of the catalog") })
    .strict();
  const getVersionSchema = commonShape.extend({ name: nameField }).strict();
  const patchVersionSchema = commonShape
    .extend({ name: nameField, updateMask: z.string().optional(), body: versionSchema })
    .strict();
  const cancelOperationSchema = commonShape.extend({ name: nameField }).strict();
  const copyProductSchema = commonShape
    .extend({ name: nameField, destinationProductName: z.string().min(1).optional() })
    .strict();
  const undeleteCatalogSchema = commonShape.extend({ name: nameField }).strict();
  const listAssociationsSchema = commonShape.extend({ ...pagingFields, parent: nameField }).strict();
  const createAssociationSchema = commonShape
    .extend({ parent: nameField, association: associationSchema.optional() })
    .strict();
  const listProductsSchema = commonShape
    .extend({ ...pagingFields, parent: nameField, filter: z.string().optional() })
    .strict();
  const createProductSchema = commonShape.extend({ parent: nameField, body: productSchema }).strict();
  const listVersionsSchema = commonShape.extend({ ...pagingFields, parent: nameField }).strict();
  const createVersionSchema = commonShape.extend({ parent: nameField, body: versionSchema }).strict();
  const uploadIconSchema = commonShape
    .extend({ product: nameField, icon: z.string().min(1).describe("Base64 encoded PNG or JPEG icon") })
    .strict();
  const getIamPolicySchema = commonShape
    .extend({ resource: nameField, requestedPolicyVersion: z.number().int().min(0).optional() })
    .strict();
  const setIamPolicySchema = commonShape
    .extend({
      resource: nameField,
      policy: policySchema.optional(),
      updateMask: z.string().optional(),
    })
    .strict();
  const testIamPermissionsSchema = commonShape
    .extend({ resource: nameField, permissions: z.array(z.string().min(1)).min(1) })
    .strict();

  const strip = <T extends Record<string, unknown>>(parsed: T, keys: readonly string[]): Record<string, unknown> => {
    const rest: Record<string, unknown> = { ...parsed };
    for (const key of keys) {
      delete rest[key];
    }
    return rest;
  };

  return [
    {
      name: "catalogs_list",
      description: "Lists Catalog resources that the producer has access to. GET /v1beta1/catalogs.",
      method: "GET",
      path: "/v1beta1/catalogs",
      operationId: "cloudprivatecatalogproducer.catalogs.list",
      inputSchema: listCatalogsSchema,
      handler: (input) =>
        run(listCatalogsSchema, input, async (parsed) => client.listCatalogs(parsed)),
    },
    {
      name: "catalogs_create",
      description: "Creates a new Catalog resource. POST /v1beta1/catalogs.",
      method: "POST",
      path: "/v1beta1/catalogs",
      operationId: "cloudprivatecatalogproducer.catalogs.create",
      inputSchema: createCatalogSchema,
      handler: (input) =>
        run(createCatalogSchema, input, async (parsed) =>
          client.createCatalog(parsed.body as Catalog, strip(parsed, ["body"]))
        ),
    },
    {
      name: "operations_list",
      description: "Lists long-running operations matching a filter. GET /v1beta1/operations.",
      method: "GET",
      path: "/v1beta1/operations",
      operationId: "cloudprivatecatalogproducer.operations.list",
      inputSchema: listOperationsSchema,
      handler: (input) => run(listOperationsSchema, input, async (parsed) => client.listOperations(parsed)),
    },
    {
      name: "versions_delete",
      description: "Hard deletes a Version. DELETE /v1beta1/{name}.",
      method: "DELETE",
      path: "/v1beta1/{name}",
      operationId: "cloudprivatecatalogproducer.catalogs.products.versions.delete",
      inputSchema: deleteVersionSchema,
      handler: (input) =>
        run(deleteVersionSchema, input, async (parsed) =>
          client.deleteVersion(parsed.name, {
            force: parsed.force,
            ...strip(parsed, ["name", "force"]),
          })
        ),
    },
    {
      name: "versions_get",
      description: "Returns the requested Version resource. GET /v1beta1/{name}.",
      method: "GET",
      path: "/v1beta1/{name}",
      operationId: "cloudprivatecatalogproducer.catalogs.products.versions.get",
      inputSchema: getVersionSchema,
      handler: (input) =>
        run(getVersionSchema, input, async (parsed) =>
          client.getVersion(parsed.name, strip(parsed, ["name"]))
        ),
    },
    {
      name: "versions_patch",
      description: "Updates a specific Version resource. PATCH /v1beta1/{name}.",
      method: "PATCH",
      path: "/v1beta1/{name}",
      operationId: "cloudprivatecatalogproducer.catalogs.products.versions.patch",
      inputSchema: patchVersionSchema,
      handler: (input) =>
        run(patchVersionSchema, input, async (parsed) =>
          client.patchVersion(parsed.name, parsed.body as Version, {
            updateMask: parsed.updateMask,
            ...strip(parsed, ["name", "updateMask", "body"]),
          })
        ),
    },
    {
      name: "operations_cancel",
      description: "Starts asynchronous cancellation of a long-running operation. POST /v1beta1/{name}:cancel.",
      method: "POST",
      path: "/v1beta1/{name}:cancel",
      operationId: "cloudprivatecatalogproducer.operations.cancel",
      inputSchema: cancelOperationSchema,
      handler: (input) =>
        run(cancelOperationSchema, input, async (parsed) =>
          client.cancelOperation(parsed.name, {}, strip(parsed, ["name"]))
        ),
    },
    {
      name: "products_copy",
      description: "Copies a Product under another Catalog. POST /v1beta1/{name}:copy.",
      method: "POST",
      path: "/v1beta1/{name}:copy",
      operationId: "cloudprivatecatalogproducer.catalogs.products.copy",
      inputSchema: copyProductSchema,
      handler: (input) =>
        run(copyProductSchema, input, async (parsed) => {
          const body: CopyProductRequest = { destinationProductName: parsed.destinationProductName };
          return client.copyProduct(parsed.name, body, strip(parsed, ["name", "destinationProductName"]));
        }),
    },
    {
      name: "catalogs_undelete",
      description: "Undeletes a deleted Catalog and all resources under it. POST /v1beta1/{name}:undelete.",
      method: "POST",
      path: "/v1beta1/{name}:undelete",
      operationId: "cloudprivatecatalogproducer.catalogs.undelete",
      inputSchema: undeleteCatalogSchema,
      handler: (input) =>
        run(undeleteCatalogSchema, input, async (parsed) =>
          client.undeleteCatalog(parsed.name, {}, strip(parsed, ["name"]))
        ),
    },
    {
      name: "associations_list",
      description: "Lists all Association resources under a catalog. GET /v1beta1/{parent}/associations.",
      method: "GET",
      path: "/v1beta1/{parent}/associations",
      operationId: "cloudprivatecatalogproducer.catalogs.associations.list",
      inputSchema: listAssociationsSchema,
      handler: (input) =>
        run(listAssociationsSchema, input, async (parsed) =>
          client.listAssociations(
            parsed.parent,
            { pageSize: parsed.pageSize, pageToken: parsed.pageToken, ...strip(parsed, ["parent", "pageSize", "pageToken"]) }
          )
        ),
    },
    {
      name: "associations_create",
      description: "Creates an Association instance under a given Catalog. POST /v1beta1/{parent}/associations.",
      method: "POST",
      path: "/v1beta1/{parent}/associations",
      operationId: "cloudprivatecatalogproducer.catalogs.associations.create",
      inputSchema: createAssociationSchema,
      handler: (input) =>
        run(createAssociationSchema, input, async (parsed) =>
          client.createAssociation(
            parsed.parent,
            { association: parsed.association as Association | undefined },
            strip(parsed, ["parent", "association"])
          )
        ),
    },
    {
      name: "products_list",
      description: "Lists Product resources under the parent catalog. GET /v1beta1/{parent}/products.",
      method: "GET",
      path: "/v1beta1/{parent}/products",
      operationId: "cloudprivatecatalogproducer.catalogs.products.list",
      inputSchema: listProductsSchema,
      handler: (input) =>
        run(listProductsSchema, input, async (parsed) =>
          client.listProducts(parsed.parent, {
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            ...strip(parsed, ["parent", "filter", "pageSize", "pageToken"]),
          })
        ),
    },
    {
      name: "products_create",
      description: "Creates a Product instance under a given Catalog. POST /v1beta1/{parent}/products.",
      method: "POST",
      path: "/v1beta1/{parent}/products",
      operationId: "cloudprivatecatalogproducer.catalogs.products.create",
      inputSchema: createProductSchema,
      handler: (input) =>
        run(createProductSchema, input, async (parsed) =>
          client.createProduct(parsed.parent, parsed.body as Product, strip(parsed, ["parent", "body"]))
        ),
    },
    {
      name: "versions_list",
      description: "Lists Version resources under the parent Product. GET /v1beta1/{parent}/versions.",
      method: "GET",
      path: "/v1beta1/{parent}/versions",
      operationId: "cloudprivatecatalogproducer.catalogs.products.versions.list",
      inputSchema: listVersionsSchema,
      handler: (input) =>
        run(listVersionsSchema, input, async (parsed) =>
          client.listVersions(parsed.parent, {
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            ...strip(parsed, ["parent", "pageSize", "pageToken"]),
          })
        ),
    },
    {
      name: "versions_create",
      description: "Creates a Version instance under a given Product. POST /v1beta1/{parent}/versions.",
      method: "POST",
      path: "/v1beta1/{parent}/versions",
      operationId: "cloudprivatecatalogproducer.catalogs.products.versions.create",
      inputSchema: createVersionSchema,
      handler: (input) =>
        run(createVersionSchema, input, async (parsed) =>
          client.createVersion(parsed.parent, parsed.body as Version, strip(parsed, ["parent", "body"]))
        ),
    },
    {
      name: "icons_upload",
      description: "Creates an Icon instance under a given Product. POST /v1beta1/{product}/icons:upload.",
      method: "POST",
      path: "/v1beta1/{product}/icons:upload",
      operationId: "cloudprivatecatalogproducer.catalogs.products.icons.upload",
      inputSchema: uploadIconSchema,
      handler: (input) =>
        run(uploadIconSchema, input, async (parsed) => {
          const body: UploadIconRequest = { icon: parsed.icon };
          return client.uploadIcon(parsed.product, body, strip(parsed, ["product", "icon"]));
        }),
    },
    {
      name: "catalogs_get_iam_policy",
      description: "Gets the IAM policy for the specified Catalog. GET /v1beta1/{resource}:getIamPolicy.",
      method: "GET",
      path: "/v1beta1/{resource}:getIamPolicy",
      operationId: "cloudprivatecatalogproducer.catalogs.getIamPolicy",
      inputSchema: getIamPolicySchema,
      handler: (input) =>
        run(getIamPolicySchema, input, async (parsed) =>
          client.getIamPolicy(parsed.resource, {
            requestedPolicyVersion: parsed.requestedPolicyVersion,
            ...strip(parsed, ["resource", "requestedPolicyVersion"]),
          })
        ),
    },
    {
      name: "catalogs_set_iam_policy",
      description: "Sets the IAM policy for the specified Catalog. POST /v1beta1/{resource}:setIamPolicy.",
      method: "POST",
      path: "/v1beta1/{resource}:setIamPolicy",
      operationId: "cloudprivatecatalogproducer.catalogs.setIamPolicy",
      inputSchema: setIamPolicySchema,
      handler: (input) =>
        run(setIamPolicySchema, input, async (parsed) => {
          const body: SetIamPolicyRequest = {
            policy: parsed.policy as Policy | undefined,
            updateMask: parsed.updateMask,
          };
          return client.setIamPolicy(parsed.resource, body, strip(parsed, ["resource", "policy", "updateMask"]));
        }),
    },
    {
      name: "catalogs_test_iam_permissions",
      description: "Tests the IAM permissions for the specified Catalog. POST /v1beta1/{resource}:testIamPermissions.",
      method: "POST",
      path: "/v1beta1/{resource}:testIamPermissions",
      operationId: "cloudprivatecatalogproducer.catalogs.testIamPermissions",
      inputSchema: testIamPermissionsSchema,
      handler: (input) =>
        run(testIamPermissionsSchema, input, async (parsed) => {
          const body: TestIamPermissionsRequest = { permissions: parsed.permissions };
          return client.testIamPermissions(parsed.resource, body, strip(parsed, ["resource", "permissions"]));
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
