import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Association,
  type AssociationsList,
  type ClientOptions,
  type CustomRPManifest,
  type ListByCustomRPManifest,
  type ResourceProviderOperationList,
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

/** Semantic MCP server exposing every operation of the Azure Custom Providers Web API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-customproviders-2018-09-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const RP_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomProviders/resourceProviders/{resourceProviderName}";
const ASSOCIATIONS_BASE = "/{scope}/providers/Microsoft.CustomProviders/associations";
const ASSOCIATION_BASE = "/{scope}/providers/Microsoft.CustomProviders/associations/{associationName}";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The Azure subscription ID.");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2018-09-01-preview)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group.");

const resourceProviderNameSchema = z
  .string()
  .min(3)
  .max(64)
  .describe("The name of the resource provider.");

const scopeSchema = z
  .string()
  .min(1)
  .max(1024)
  .regex(/^\/[^\r\n\\]+$/)
  .describe(
    "The scope of the association. The scope can be any valid REST resource instance, e.g. '/subscriptions/{subscription-id}/resourceGroups/{resource-group-name}/providers/Microsoft.Compute/virtualMachines/{vm-name}'."
  );

const associationNameSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("The name of the association.");

const tagsSchema = z.record(z.string()).optional().describe("Resource tags");

const routeDefinitionSchema = z
  .object({
    name: z.string().min(1).describe("The name of the route definition."),
    endpoint: z
      .string()
      .regex(/^https:\/\/.+/)
      .describe("The route definition endpoint URI that the custom resource provider will proxy requests to."),
  })
  .strict();

const actionRouteSchema = routeDefinitionSchema
  .extend({ routingType: z.enum(["Proxy"]).optional() })
  .describe("An action implemented by the custom resource provider.");

const resourceTypeRouteSchema = routeDefinitionSchema
  .extend({ routingType: z.enum(["Proxy", "Proxy,Cache"]).optional() })
  .describe("A resource type implemented by the custom resource provider.");

const validationSchema = z
  .object({
    specification: z
      .string()
      .regex(/^https:\/\/raw\.githubusercontent\.com\/.+/)
      .describe("A link to the validation specification hosted on raw.githubusercontent.com."),
    validationType: z.enum(["Swagger"]).optional(),
  })
  .strict();

const manifestPropertiesSchema = z
  .object({
    actions: z.array(actionRouteSchema).optional(),
    resourceTypes: z.array(resourceTypeRouteSchema).optional(),
    validations: z.array(validationSchema).optional(),
  })
  .strict();

const manifestSchema = z
  .object({
    location: z.string().min(1).describe("Resource location"),
    tags: tagsSchema,
    properties: manifestPropertiesSchema.optional(),
  })
  .strict();

const updateSchema = z
  .object({
    tags: tagsSchema,
  })
  .strict();

const associationSchema = z
  .object({
    properties: z
      .object({
        targetResourceId: z
          .string()
          .min(1)
          .describe("The REST resource instance of the target resource for this association."),
      })
      .strict()
      .optional(),
  })
  .strict();

const subscriptionOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceProviderSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceProviderName: resourceProviderNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateProviderSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceProviderName: resourceProviderNameSchema,
    manifest: manifestSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateProviderSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceProviderName: resourceProviderNameSchema,
    parameters: updateSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const scopeOnlySchema = z
  .object({
    scope: scopeSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const associationSchemaInput = z
  .object({
    scope: scopeSchema,
    associationName: associationNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateAssociationSchema = z
  .object({
    scope: scopeSchema,
    associationName: associationNameSchema,
    association: associationSchema,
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
      description: "The list of operations provided by Microsoft CustomProviders.",
      method: "GET",
      path: "/providers/Microsoft.CustomProviders/operations",
      operationId: "Operations_List",
      inputSchema: z.object({ apiVersion: apiVersionSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ apiVersion: apiVersionSchema }).strict(),
          input,
          async (parsed): Promise<ResourceProviderOperationList> =>
            client.listOperations({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "custom_resource_provider_list_by_subscription",
      description: "Gets all the custom resource providers within a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.CustomProviders/resourceProviders",
      operationId: "CustomResourceProvider_ListBySubscription",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<ListByCustomRPManifest> =>
          client.listBySubscription({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "custom_resource_provider_list_by_resource_group",
      description: "Gets all the custom resource providers within a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomProviders/resourceProviders",
      operationId: "CustomResourceProvider_ListByResourceGroup",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<ListByCustomRPManifest> =>
          client.listByResourceGroup(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "custom_resource_provider_delete",
      description: "Deletes the custom resource provider (long running operation).",
      method: "DELETE",
      path: RP_BASE,
      operationId: "CustomResourceProvider_Delete",
      inputSchema: resourceProviderSchema,
      handler: (input) =>
        run(resourceProviderSchema, input, async (parsed): Promise<null> => {
          await client.deleteResourceProvider(
            {
              resourceGroupName: parsed.resourceGroupName,
              resourceProviderName: parsed.resourceProviderName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "custom_resource_provider_get",
      description: "Gets the custom resource provider manifest.",
      method: "GET",
      path: RP_BASE,
      operationId: "CustomResourceProvider_Get",
      inputSchema: resourceProviderSchema,
      handler: (input) =>
        run(resourceProviderSchema, input, async (parsed): Promise<CustomRPManifest> =>
          client.get(
            {
              resourceGroupName: parsed.resourceGroupName,
              resourceProviderName: parsed.resourceProviderName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "custom_resource_provider_update",
      description:
        "Updates an existing custom resource provider. The only value that can be updated via PATCH currently is the tags.",
      method: "PATCH",
      path: RP_BASE,
      operationId: "CustomResourceProvider_Update",
      inputSchema: updateProviderSchema,
      handler: (input) =>
        run(updateProviderSchema, input, async (parsed): Promise<CustomRPManifest> =>
          client.update(
            {
              resourceGroupName: parsed.resourceGroupName,
              resourceProviderName: parsed.resourceProviderName,
            },
            parsed.parameters,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "custom_resource_provider_create_or_update",
      description: "Creates or updates the custom resource provider (long running operation).",
      method: "PUT",
      path: RP_BASE,
      operationId: "CustomResourceProvider_CreateOrUpdate",
      inputSchema: createOrUpdateProviderSchema,
      handler: (input) =>
        run(createOrUpdateProviderSchema, input, async (parsed): Promise<CustomRPManifest> =>
          client.createOrUpdate(
            {
              resourceGroupName: parsed.resourceGroupName,
              resourceProviderName: parsed.resourceProviderName,
            },
            parsed.manifest,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "associations_list_all",
      description: "Gets all association for the given scope.",
      method: "GET",
      path: ASSOCIATIONS_BASE,
      operationId: "Associations_ListAll",
      inputSchema: scopeOnlySchema,
      handler: (input) =>
        run(scopeOnlySchema, input, async (parsed): Promise<AssociationsList> =>
          client.listAssociations(parsed.scope, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "associations_delete",
      description: "Delete an association (long running operation).",
      method: "DELETE",
      path: ASSOCIATION_BASE,
      operationId: "Associations_Delete",
      inputSchema: associationSchemaInput,
      handler: (input) =>
        run(associationSchemaInput, input, async (parsed): Promise<null> => {
          await client.deleteAssociation(
            { scope: parsed.scope, associationName: parsed.associationName },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "associations_get",
      description: "Get an association.",
      method: "GET",
      path: ASSOCIATION_BASE,
      operationId: "Associations_Get",
      inputSchema: associationSchemaInput,
      handler: (input) =>
        run(associationSchemaInput, input, async (parsed): Promise<Association> =>
          client.getAssociation(
            { scope: parsed.scope, associationName: parsed.associationName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "associations_create_or_update",
      description: "Create or update an association (long running operation).",
      method: "PUT",
      path: ASSOCIATION_BASE,
      operationId: "Associations_CreateOrUpdate",
      inputSchema: createOrUpdateAssociationSchema,
      handler: (input) =>
        run(createOrUpdateAssociationSchema, input, async (parsed): Promise<Association> =>
          client.createOrUpdateAssociation(
            { scope: parsed.scope, associationName: parsed.associationName },
            parsed.association,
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

export type { ClientOptions };
