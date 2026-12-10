/**
 * Semantic MCP (Model Context Protocol) server surface for the Vertex AI
 * Search for Retail API (v2alpha).
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link RetailClient}.
 */
import { z } from "zod";
import { RetailClient } from "./client";

/** A single MCP tool exposing one Retail API operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: RetailClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: RetailClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: RetailClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const gax = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format"),
  access_token: z.string().optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().optional().describe("JSONP callback"),
  fields: z.string().optional().describe("Selector specifying which fields to include"),
  key: z.string().optional().describe("API key"),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return indented responses"),
  quotaUser: z.string().optional().describe("Quota identifier for server-side applications"),
  upload_protocol: z.string().optional().describe("Upload protocol, e.g. raw or multipart"),
  uploadType: z.string().optional().describe("Legacy upload protocol for media"),
};

const resourceName = (label: string) =>
  z
    .string()
    .min(1)
    .max(1024)
    .describe(`${label} resource name, e.g. projects/123/locations/global/catalogs/default_catalog`);

const body = z.record(z.string(), z.unknown()).describe("JSON request body matching the API request resource");

const pageSize = z.number().int().positive().optional().describe("Maximum number of resources to return");
const pageToken = z.string().optional().describe("Page token from a previous response");

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "add_catalog_attribute",
    description: "Adds a CatalogAttribute to an AttributesConfig.",
    method: "POST",
    path: "/v2alpha/{attributesConfig}:addCatalogAttribute",
    inputSchema: z.object({ attributesConfig: resourceName("AttributesConfig"), body }).strict(),
    handler: ({ attributesConfig, body: payload }, client) => client.addCatalogAttribute(attributesConfig, payload),
  }),
  defineTool({
    name: "batch_remove_catalog_attributes",
    description: "Removes all specified CatalogAttributes from an AttributesConfig.",
    method: "POST",
    path: "/v2alpha/{attributesConfig}:batchRemoveCatalogAttributes",
    inputSchema: z.object({ attributesConfig: resourceName("AttributesConfig"), body }).strict(),
    handler: ({ attributesConfig, body: payload }, client) =>
      client.batchRemoveCatalogAttributes(attributesConfig, payload),
  }),
  defineTool({
    name: "remove_catalog_attribute",
    description: "Removes a CatalogAttribute from an AttributesConfig.",
    method: "POST",
    path: "/v2alpha/{attributesConfig}:removeCatalogAttribute",
    inputSchema: z.object({ attributesConfig: resourceName("AttributesConfig"), body }).strict(),
    handler: ({ attributesConfig, body: payload }, client) =>
      client.removeCatalogAttribute(attributesConfig, payload),
  }),
  defineTool({
    name: "replace_catalog_attribute",
    description: "Replaces a CatalogAttribute in an AttributesConfig by key.",
    method: "POST",
    path: "/v2alpha/{attributesConfig}:replaceCatalogAttribute",
    inputSchema: z.object({ attributesConfig: resourceName("AttributesConfig"), body }).strict(),
    handler: ({ attributesConfig, body: payload }, client) =>
      client.replaceCatalogAttribute(attributesConfig, payload),
  }),
  defineTool({
    name: "complete_query",
    description: "Completes a prefix with keyword suggestions for a catalog.",
    method: "GET",
    path: "/v2alpha/{catalog}:completeQuery",
    inputSchema: z
      .object({
        catalog: resourceName("Catalog"),
        dataset: z.enum(["user-data", "cloud-retail"]).optional().describe("Dataset used for completion"),
        deviceType: z.string().optional().describe("Device type context, e.g. DESKTOP or MOBILE"),
        enableAttributeSuggestions: z.boolean().optional().describe("Return attribute suggestions"),
        entity: z.string().optional().describe("Entity for multi-entity customers"),
        languageCodes: z.array(z.string()).max(3).optional().describe("BCP-47 language codes"),
        maxSuggestions: z.number().int().min(1).max(20).optional().describe("Maximum suggestions to return"),
        query: z.string().max(255).optional().describe("Query prefix used to generate suggestions"),
        visitorId: z.string().max(128).optional().describe("Unique visitor identifier"),
        ...gax,
      })
      .strict(),
    handler: ({ catalog, ...params }, client) => client.completeQuery(catalog, params),
  }),
  defineTool({
    name: "export_analytics_metrics",
    description: "Exports analytics metrics to the configured output location.",
    method: "POST",
    path: "/v2alpha/{catalog}:exportAnalyticsMetrics",
    inputSchema: z.object({ catalog: resourceName("Catalog"), body }).strict(),
    handler: ({ catalog, body: payload }, client) => client.exportAnalyticsMetrics(catalog, payload),
  }),
  defineTool({
    name: "get_default_branch",
    description: "Gets the branch currently set as default for a catalog.",
    method: "GET",
    path: "/v2alpha/{catalog}:getDefaultBranch",
    inputSchema: z.object({ catalog: resourceName("Catalog"), ...gax }).strict(),
    handler: ({ catalog, ...params }, client) => client.getDefaultBranch(catalog, params),
  }),
  defineTool({
    name: "set_default_branch",
    description: "Sets the default branch of a catalog.",
    method: "POST",
    path: "/v2alpha/{catalog}:setDefaultBranch",
    inputSchema: z.object({ catalog: resourceName("Catalog"), body }).strict(),
    handler: ({ catalog, body: payload }, client) => client.setDefaultBranch(catalog, payload),
  }),
  defineTool({
    name: "delete_serving_config",
    description: "Deletes a ServingConfig.",
    method: "DELETE",
    path: "/v2alpha/{name}",
    inputSchema: z
      .object({
        name: resourceName("ServingConfig"),
        force: z.boolean().optional().describe("Also delete variant products of a primary product"),
        ...gax,
      })
      .strict(),
    handler: ({ name, ...params }, client) => client.deleteServingConfig(name, params),
  }),
  defineTool({
    name: "get_operation",
    description: "Gets the latest state of a long-running operation.",
    method: "GET",
    path: "/v2alpha/{name}",
    inputSchema: z.object({ name: resourceName("Operation"), ...gax }).strict(),
    handler: ({ name, ...params }, client) => client.getOperation(name, params),
  }),
  defineTool({
    name: "patch_serving_config",
    description: "Updates a ServingConfig.",
    method: "PATCH",
    path: "/v2alpha/{name}",
    inputSchema: z
      .object({
        name: resourceName("ServingConfig"),
        updateMask: z.string().optional().describe("Fields of the ServingConfig to update"),
        body,
        ...gax,
      })
      .strict(),
    handler: ({ name, body: payload, ...params }, client) => client.patchServingConfig(name, payload, params),
  }),
  defineTool({
    name: "list_operations",
    description: "Lists long-running operations that match a filter.",
    method: "GET",
    path: "/v2alpha/{name}/operations",
    inputSchema: z
      .object({
        name: resourceName("Operation parent"),
        filter: z.string().optional().describe("Standard list filter"),
        pageSize,
        pageToken,
        ...gax,
      })
      .strict(),
    handler: ({ name, ...params }, client) => client.listOperations(name, params),
  }),
  defineTool({
    name: "pause_model",
    description: "Pauses training of an existing model.",
    method: "POST",
    path: "/v2alpha/{name}:pause",
    inputSchema: z.object({ name: resourceName("Model"), body }).strict(),
    handler: ({ name, body: payload }, client) => client.pauseModel(name, payload),
  }),
  defineTool({
    name: "resume_model",
    description: "Resumes training of an existing model.",
    method: "POST",
    path: "/v2alpha/{name}:resume",
    inputSchema: z.object({ name: resourceName("Model"), body }).strict(),
    handler: ({ name, body: payload }, client) => client.resumeModel(name, payload),
  }),
  defineTool({
    name: "set_inventory",
    description: "Updates inventory information for a Product.",
    method: "POST",
    path: "/v2alpha/{name}:setInventory",
    inputSchema: z.object({ name: resourceName("Product"), body }).strict(),
    handler: ({ name, body: payload }, client) => client.setInventory(name, payload),
  }),
  defineTool({
    name: "tune_model",
    description: "Tunes an existing model.",
    method: "POST",
    path: "/v2alpha/{name}:tune",
    inputSchema: z.object({ name: resourceName("Model"), body }).strict(),
    handler: ({ name, body: payload }, client) => client.tuneModel(name, payload),
  }),
  defineTool({
    name: "list_catalogs",
    description: "Lists all Catalogs associated with a location.",
    method: "GET",
    path: "/v2alpha/{parent}/catalogs",
    inputSchema: z.object({ parent: resourceName("Location"), pageSize, pageToken, ...gax }).strict(),
    handler: ({ parent, ...params }, client) => client.listCatalogs(parent, params),
  }),
  defineTool({
    name: "import_completion_data",
    description: "Bulk imports a processed completion dataset.",
    method: "POST",
    path: "/v2alpha/{parent}/completionData:import",
    inputSchema: z.object({ parent: resourceName("Catalog"), body }).strict(),
    handler: ({ parent, body: payload }, client) => client.importCompletionData(parent, payload),
  }),
  defineTool({
    name: "list_controls",
    description: "Lists all Controls under a Catalog.",
    method: "GET",
    path: "/v2alpha/{parent}/controls",
    inputSchema: z
      .object({
        parent: resourceName("Catalog"),
        filter: z.string().optional().describe("Filter applied to the list results"),
        pageSize,
        pageToken,
        ...gax,
      })
      .strict(),
    handler: ({ parent, ...params }, client) => client.listControls(parent, params),
  }),
  defineTool({
    name: "create_control",
    description: "Creates a Control under a Catalog.",
    method: "POST",
    path: "/v2alpha/{parent}/controls",
    inputSchema: z
      .object({
        parent: resourceName("Catalog"),
        controlId: z.string().min(4).max(63).optional().describe("ID of the new Control"),
        body,
        ...gax,
      })
      .strict(),
    handler: ({ parent, body: payload, ...params }, client) => client.createControl(parent, payload, params),
  }),
  defineTool({
    name: "list_merchant_center_account_links",
    description: "Lists MerchantCenterAccountLinks under a Catalog.",
    method: "GET",
    path: "/v2alpha/{parent}/merchantCenterAccountLinks",
    inputSchema: z.object({ parent: resourceName("Catalog"), ...gax }).strict(),
    handler: ({ parent, ...params }, client) => client.listMerchantCenterAccountLinks(parent, params),
  }),
  defineTool({
    name: "create_merchant_center_account_link",
    description: "Creates a MerchantCenterAccountLink.",
    method: "POST",
    path: "/v2alpha/{parent}/merchantCenterAccountLinks",
    inputSchema: z.object({ parent: resourceName("Catalog"), body }).strict(),
    handler: ({ parent, body: payload }, client) => client.createMerchantCenterAccountLink(parent, payload),
  }),
  defineTool({
    name: "list_models",
    description: "Lists all models linked to an event store.",
    method: "GET",
    path: "/v2alpha/{parent}/models",
    inputSchema: z.object({ parent: resourceName("Catalog"), pageSize, pageToken, ...gax }).strict(),
    handler: ({ parent, ...params }, client) => client.listModels(parent, params),
  }),
  defineTool({
    name: "create_model",
    description: "Creates a new model.",
    method: "POST",
    path: "/v2alpha/{parent}/models",
    inputSchema: z
      .object({
        parent: resourceName("Catalog"),
        dryRun: z.boolean().optional().describe("Validate the request without creating the model"),
        body,
        ...gax,
      })
      .strict(),
    handler: ({ parent, body: payload, ...params }, client) => client.createModel(parent, payload, params),
  }),
  defineTool({
    name: "list_products",
    description: "Lists Products under a branch.",
    method: "GET",
    path: "/v2alpha/{parent}/products",
    inputSchema: z
      .object({
        parent: resourceName("Branch"),
        filter: z.string().optional().describe("Filter applied to the list results"),
        pageSize,
        pageToken,
        readMask: z.string().optional().describe("Fields of Product to return"),
        requireTotalSize: z.boolean().optional().describe("Populate the total matched count"),
        ...gax,
      })
      .strict(),
    handler: ({ parent, ...params }, client) => client.listProducts(parent, params),
  }),
  defineTool({
    name: "create_product",
    description: "Creates a Product.",
    method: "POST",
    path: "/v2alpha/{parent}/products",
    inputSchema: z
      .object({
        parent: resourceName("Branch"),
        productId: z.string().max(128).optional().describe("ID used as the final component of the product name"),
        body,
        ...gax,
      })
      .strict(),
    handler: ({ parent, body: payload, ...params }, client) => client.createProduct(parent, payload, params),
  }),
  defineTool({
    name: "import_products",
    description: "Bulk imports multiple Products.",
    method: "POST",
    path: "/v2alpha/{parent}/products:import",
    inputSchema: z.object({ parent: resourceName("Branch"), body }).strict(),
    handler: ({ parent, body: payload }, client) => client.importProducts(parent, payload),
  }),
  defineTool({
    name: "purge_products",
    description: "Permanently deletes all selected Products under a branch.",
    method: "POST",
    path: "/v2alpha/{parent}/products:purge",
    inputSchema: z.object({ parent: resourceName("Branch"), body }).strict(),
    handler: ({ parent, body: payload }, client) => client.purgeProducts(parent, payload),
  }),
  defineTool({
    name: "list_serving_configs",
    description: "Lists all ServingConfigs linked to a catalog.",
    method: "GET",
    path: "/v2alpha/{parent}/servingConfigs",
    inputSchema: z.object({ parent: resourceName("Catalog"), pageSize, pageToken, ...gax }).strict(),
    handler: ({ parent, ...params }, client) => client.listServingConfigs(parent, params),
  }),
  defineTool({
    name: "create_serving_config",
    description: "Creates a ServingConfig.",
    method: "POST",
    path: "/v2alpha/{parent}/servingConfigs",
    inputSchema: z
      .object({
        parent: resourceName("Catalog"),
        servingConfigId: z.string().min(4).max(63).optional().describe("ID of the new ServingConfig"),
        body,
        ...gax,
      })
      .strict(),
    handler: ({ parent, body: payload, ...params }, client) => client.createServingConfig(parent, payload, params),
  }),
  defineTool({
    name: "collect_user_event",
    description: "Writes a single user event from the browser.",
    method: "GET",
    path: "/v2alpha/{parent}/userEvents:collect",
    inputSchema: z
      .object({
        parent: resourceName("Catalog"),
        ets: z.string().optional().describe("Event timestamp in milliseconds"),
        prebuiltRule: z.string().optional().describe("Prebuilt rule used to convert raw JSON"),
        rawJson: z.string().optional().describe("Serialized JSON user event"),
        uri: z.string().max(5000).optional().describe("Referring URI"),
        userEvent: z.string().max(2_000_000).optional().describe("URL encoded UserEvent proto"),
        ...gax,
      })
      .strict(),
    handler: ({ parent, ...params }, client) => client.collectUserEvent(parent, params),
  }),
  defineTool({
    name: "import_user_events",
    description: "Bulk imports User events.",
    method: "POST",
    path: "/v2alpha/{parent}/userEvents:import",
    inputSchema: z.object({ parent: resourceName("Catalog"), body }).strict(),
    handler: ({ parent, body: payload }, client) => client.importUserEvents(parent, payload),
  }),
  defineTool({
    name: "purge_user_events",
    description: "Deletes permanently all user events specified by the filter.",
    method: "POST",
    path: "/v2alpha/{parent}/userEvents:purge",
    inputSchema: z.object({ parent: resourceName("Catalog"), body }).strict(),
    handler: ({ parent, body: payload }, client) => client.purgeUserEvents(parent, payload),
  }),
  defineTool({
    name: "rejoin_user_events",
    description: "Starts a user-event rejoin operation with the latest product catalog.",
    method: "POST",
    path: "/v2alpha/{parent}/userEvents:rejoin",
    inputSchema: z.object({ parent: resourceName("Catalog"), body }).strict(),
    handler: ({ parent, body: payload }, client) => client.rejoinUserEvents(parent, payload),
  }),
  defineTool({
    name: "write_user_event",
    description: "Writes a single user event.",
    method: "POST",
    path: "/v2alpha/{parent}/userEvents:write",
    inputSchema: z
      .object({
        parent: resourceName("Catalog"),
        writeAsync: z.boolean().optional().describe("Write asynchronously after validation"),
        body,
        ...gax,
      })
      .strict(),
    handler: ({ parent, body: payload, ...params }, client) => client.writeUserEvent(parent, payload, params),
  }),
  defineTool({
    name: "list_enrolled_solutions",
    description: "Lists all Retail API solutions the project has enrolled.",
    method: "GET",
    path: "/v2alpha/{parent}:enrolledSolutions",
    inputSchema: z.object({ parent: resourceName("Project"), ...gax }).strict(),
    handler: ({ parent, ...params }, client) => client.listEnrolledSolutions(parent, params),
  }),
  defineTool({
    name: "predict",
    description: "Makes a recommendation prediction.",
    method: "POST",
    path: "/v2alpha/{placement}:predict",
    inputSchema: z.object({ placement: resourceName("Placement"), body }).strict(),
    handler: ({ placement, body: payload }, client) => client.predict(placement, payload),
  }),
  defineTool({
    name: "search",
    description: "Performs a product search.",
    method: "POST",
    path: "/v2alpha/{placement}:search",
    inputSchema: z.object({ placement: resourceName("Placement"), body }).strict(),
    handler: ({ placement, body: payload }, client) => client.search(placement, payload),
  }),
  defineTool({
    name: "add_fulfillment_places",
    description: "Incrementally adds place IDs to a Product's fulfillment info.",
    method: "POST",
    path: "/v2alpha/{product}:addFulfillmentPlaces",
    inputSchema: z.object({ product: resourceName("Product"), body }).strict(),
    handler: ({ product, body: payload }, client) => client.addFulfillmentPlaces(product, payload),
  }),
  defineTool({
    name: "add_local_inventories",
    description: "Updates local inventory information for a Product at a list of places.",
    method: "POST",
    path: "/v2alpha/{product}:addLocalInventories",
    inputSchema: z.object({ product: resourceName("Product"), body }).strict(),
    handler: ({ product, body: payload }, client) => client.addLocalInventories(product, payload),
  }),
  defineTool({
    name: "remove_fulfillment_places",
    description: "Incrementally removes place IDs from a Product's fulfillment info.",
    method: "POST",
    path: "/v2alpha/{product}:removeFulfillmentPlaces",
    inputSchema: z.object({ product: resourceName("Product"), body }).strict(),
    handler: ({ product, body: payload }, client) => client.removeFulfillmentPlaces(product, payload),
  }),
  defineTool({
    name: "remove_local_inventories",
    description: "Removes local inventory information for a Product at a list of places.",
    method: "POST",
    path: "/v2alpha/{product}:removeLocalInventories",
    inputSchema: z.object({ product: resourceName("Product"), body }).strict(),
    handler: ({ product, body: payload }, client) => client.removeLocalInventories(product, payload),
  }),
  defineTool({
    name: "accept_terms",
    description: "Accepts service terms for a project.",
    method: "POST",
    path: "/v2alpha/{project}:acceptTerms",
    inputSchema: z.object({ project: resourceName("Project"), body }).strict(),
    handler: ({ project, body: payload }, client) => client.acceptTerms(project, payload),
  }),
  defineTool({
    name: "enroll_solution",
    description: "Enrolls a solution of type Retail Search into a project.",
    method: "POST",
    path: "/v2alpha/{project}:enrollSolution",
    inputSchema: z.object({ project: resourceName("Project"), body }).strict(),
    handler: ({ project, body: payload }, client) => client.enrollSolution(project, payload),
  }),
  defineTool({
    name: "add_control",
    description: "Enables a Control on a ServingConfig.",
    method: "POST",
    path: "/v2alpha/{servingConfig}:addControl",
    inputSchema: z.object({ servingConfig: resourceName("ServingConfig"), body }).strict(),
    handler: ({ servingConfig, body: payload }, client) => client.addControl(servingConfig, payload),
  }),
  defineTool({
    name: "remove_control",
    description: "Disables a Control on a ServingConfig.",
    method: "POST",
    path: "/v2alpha/{servingConfig}:removeControl",
    inputSchema: z.object({ servingConfig: resourceName("ServingConfig"), body }).strict(),
    handler: ({ servingConfig, body: payload }, client) => client.removeControl(servingConfig, payload),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: RetailClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
