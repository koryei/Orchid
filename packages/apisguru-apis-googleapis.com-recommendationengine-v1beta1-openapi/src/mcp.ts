import { z } from "zod";
import { RecommendationEngineClient, type ClientOptions, type JsonObject } from "./client.js";

/** Query parameters shared by every Google API method. */
const commonParams = {
  dollarXgafv: z.enum(["1", "2"]).optional().describe("V1 error format selector."),
  accessToken: z.string().min(1).optional().describe("OAuth access token (access_token query parameter)."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response."),
  callback: z.string().min(1).optional().describe("JSONP callback name."),
  fields: z.string().min(1).optional().describe("Selector of fields to include in a partial response."),
  key: z.string().min(1).optional().describe("API key identifying the calling project."),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation and line breaks."),
  quotaUser: z.string().min(1).optional().describe("Opaque quota identifier of at most 40 characters."),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol, for example raw or multipart."),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media payloads."),
};

const CommonSchema = z.object(commonParams).strict();
const pageSize = z.number().int().min(0).optional().describe("Maximum number of results per page.");
const pageToken = z.string().min(1).optional().describe("Token from the previous nextPageToken.");

const featureMap = z
  .object({
    categoricalFeatures: z
      .record(z.object({ value: z.array(z.string()).optional() }).strict())
      .optional()
      .describe("Categorical features such as brand or country."),
    numericalFeatures: z
      .record(z.object({ value: z.array(z.number()).optional() }).strict())
      .optional()
      .describe("Numerical features such as height or age."),
  })
  .strict();

const image = z
  .object({
    height: z.number().int().optional().describe("Height of the image in pixels."),
    uri: z.string().min(1).describe("URL of the image, at most 5 KiB."),
    width: z.number().int().optional().describe("Width of the image in pixels."),
  })
  .strict();

const productCatalogItem = z
  .object({
    availableQuantity: z.string().optional().describe("Available quantity of the item."),
    canonicalProductUri: z.string().optional().describe("Canonical product detail page URL."),
    costs: z.record(z.number()).optional().describe("Costs associated with the product."),
    currencyCode: z.string().optional().describe("Three-character ISO-4217 currency code."),
    exactPrice: z
      .object({ displayPrice: z.number().optional(), originalPrice: z.number().optional() })
      .strict()
      .optional(),
    images: z.array(image).optional(),
    priceRange: z.object({ max: z.number(), min: z.number() }).strict().optional(),
    stockState: z
      .enum(["STOCK_STATE_UNSPECIFIED", "IN_STOCK", "OUT_OF_STOCK", "PREORDER", "BACKORDER"])
      .optional(),
  })
  .strict();

const catalogItem = z
  .object({
    id: z.string().optional().describe("Catalog item identifier, at most 128 bytes."),
    title: z.string().optional().describe("Catalog item title, at most 1 KiB."),
    description: z.string().optional().describe("Catalog item description, at most 5 KiB."),
    languageCode: z.string().optional().describe("Deprecated language hint for the item text."),
    itemGroupId: z.string().optional().describe("Variant group identifier."),
    tags: z.array(z.string()).optional().describe("Filtering tags used by predict requests."),
    categoryHierarchies: z
      .array(z.object({ categories: z.array(z.string()).optional() }).strict())
      .optional()
      .describe("Parallel category hierarchies the item belongs to."),
    itemAttributes: featureMap.optional(),
    productMetadata: productCatalogItem.optional(),
  })
  .strict();

const userInfo = z
  .object({
    directUserRequest: z.boolean().optional(),
    ipAddress: z.string().optional(),
    userAgent: z.string().optional(),
    userId: z.string().optional(),
    visitorId: z.string().optional(),
  })
  .strict();

const eventDetail = z
  .object({
    eventAttributes: featureMap.optional(),
    experimentIds: z.array(z.string()).optional(),
    pageViewId: z.string().optional(),
    recommendationToken: z.string().optional(),
    referrerUri: z.string().optional(),
    uri: z.string().optional(),
  })
  .strict();

const productDetail = z
  .object({
    availableQuantity: z.number().int().optional(),
    currencyCode: z.string().optional(),
    displayPrice: z.number().optional(),
    id: z.string().min(1).describe("Catalog item ID, at most 128 characters."),
    itemAttributes: featureMap.optional(),
    originalPrice: z.number().optional(),
    quantity: z.number().int().optional(),
    stockState: z
      .enum(["STOCK_STATE_UNSPECIFIED", "IN_STOCK", "OUT_OF_STOCK", "PREORDER", "BACKORDER"])
      .optional(),
  })
  .strict();

const productEventDetail = z
  .object({
    cartId: z.string().optional(),
    listId: z.string().optional(),
    pageCategories: z
      .array(z.object({ categories: z.array(z.string()).optional() }).strict())
      .optional(),
    productDetails: z.array(productDetail).optional(),
    purchaseTransaction: z
      .object({
        costs: z.record(z.number()).optional(),
        currencyCode: z.string().optional(),
        id: z.string().optional(),
        revenue: z.number().optional(),
        taxes: z.record(z.number()).optional(),
      })
      .strict()
      .optional(),
    searchQuery: z.string().optional(),
  })
  .strict();

const userEvent = z
  .object({
    eventDetail: eventDetail.optional(),
    eventSource: z.enum(["EVENT_SOURCE_UNSPECIFIED", "AUTOML", "ECOMMERCE", "BATCH_UPLOAD"]).optional(),
    eventTime: z.string().optional().describe("Timestamp of the user event in RFC 3339 format."),
    eventType: z.string().optional().describe("Event type such as detail-page-view or add-to-cart."),
    productEventDetail: productEventDetail.optional(),
    userInfo: userInfo.optional(),
  })
  .strict();

const inputConfig = z
  .object({
    bigQuerySource: z
      .object({
        dataSchema: z.string().optional(),
        datasetId: z.string().optional(),
        gcsStagingDir: z.string().optional(),
        projectId: z.string().optional(),
        tableId: z.string().optional(),
      })
      .strict()
      .optional(),
    catalogInlineSource: z.object({ catalogItems: z.array(catalogItem).optional() }).strict().optional(),
    gcsSource: z
      .object({ inputUris: z.array(z.string()).optional(), jsonSchema: z.string().optional() })
      .strict()
      .optional(),
    userEventInlineSource: z.object({ userEvents: z.array(userEvent).optional() }).strict().optional(),
  })
  .strict();

const errorsConfig = z.object({ gcsPrefix: z.string().optional() }).strict();

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<JsonObject>;
}

function defineTool<TInput>(tool: McpTool<TInput>): McpTool<TInput> {
  return tool;
}

// 1. DELETE /v1beta1/{name}
const deletePredictionApiKeyRegistrationInput = z
  .object({
    name: z
      .string()
      .min(1)
      .describe(
        "Required. The API key to unregister including full resource path, projects/*/locations/global/catalogs/default_catalog/eventStores/default_event_store/predictionApiKeyRegistrations/*."
      ),
    common: CommonSchema.optional(),
  })
  .strict();

export function createDeletePredictionApiKeyRegistrationTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof deletePredictionApiKeyRegistrationInput>> {
  return defineTool({
    name: "delete_prediction_api_key_registration",
    description: "Unregisters a prediction API key so it can no longer be used with the predict method.",
    method: "DELETE",
    path: "/v1beta1/{name}",
    operationId: "recommendationengine.projects.locations.catalogs.eventStores.predictionApiKeyRegistrations.delete",
    inputSchema: deletePredictionApiKeyRegistrationInput,
    handler: async (input) => {
      const parsed = deletePredictionApiKeyRegistrationInput.parse(input);
      return new RecommendationEngineClient(options).deletePredictionApiKeyRegistration(
        parsed.name,
        parsed.common
      );
    },
  });
}

// 2. GET /v1beta1/{name}
const getOperationInput = z
  .object({
    name: z.string().min(1).describe("The name of the long-running operation resource."),
    common: CommonSchema.optional(),
  })
  .strict();

export function createGetOperationTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof getOperationInput>> {
  return defineTool({
    name: "get_operation",
    description: "Gets the latest state of a long-running operation so clients can poll for its result.",
    method: "GET",
    path: "/v1beta1/{name}",
    operationId: "recommendationengine.projects.locations.catalogs.operations.get",
    inputSchema: getOperationInput,
    handler: async (input) => {
      const parsed = getOperationInput.parse(input);
      return new RecommendationEngineClient(options).getOperation(parsed.name, parsed.common);
    },
  });
}

// 3. PATCH /v1beta1/{name}
const patchCatalogItemInput = z
  .object({
    name: z
      .string()
      .min(1)
      .describe(
        "Required. Full resource name of the catalog item, such as projects/*/locations/global/catalogs/default_catalog/catalogItems/some_catalog_item_id."
      ),
    updateMask: z
      .string()
      .min(1)
      .optional()
      .describe("Optional. Fields of the item to update; all fields are updated when omitted."),
    item: catalogItem.describe("Catalog item payload. Missing items are created."),
    common: CommonSchema.optional(),
  })
  .strict();

export function createPatchCatalogItemTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof patchCatalogItemInput>> {
  return defineTool({
    name: "patch_catalog_item",
    description: "Updates a catalog item with partial update support, creating it when it does not exist.",
    method: "PATCH",
    path: "/v1beta1/{name}",
    operationId: "recommendationengine.projects.locations.catalogs.catalogItems.patch",
    inputSchema: patchCatalogItemInput,
    handler: async (input) => {
      const parsed = patchCatalogItemInput.parse(input);
      return new RecommendationEngineClient(options).patchCatalogItem(parsed.name, parsed.item, {
        updateMask: parsed.updateMask,
        params: parsed.common,
      });
    },
  });
}

// 4. GET /v1beta1/{name}/operations
const listOperationsInput = z
  .object({
    name: z.string().min(1).describe("The name of the operation's parent resource."),
    filter: z.string().optional().describe("The standard list filter."),
    pageSize,
    pageToken,
    common: CommonSchema.optional(),
  })
  .strict();

export function createListOperationsTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof listOperationsInput>> {
  return defineTool({
    name: "list_operations",
    description: "Lists long-running operations of a resource that match the specified filter.",
    method: "GET",
    path: "/v1beta1/{name}/operations",
    operationId: "recommendationengine.projects.locations.catalogs.operations.list",
    inputSchema: listOperationsInput,
    handler: async (input) => {
      const parsed = listOperationsInput.parse(input);
      return new RecommendationEngineClient(options).listOperations(parsed.name, {
        filter: parsed.filter,
        pageSize: parsed.pageSize,
        pageToken: parsed.pageToken,
        params: parsed.common,
      });
    },
  });
}

// 5. POST /v1beta1/{name}:predict
const predictInput = z
  .object({
    name: z
      .string()
      .min(1)
      .describe(
        "Required. Placement resource name, projects/*/locations/global/catalogs/default_catalog/eventStores/default_event_store/placements/*."
      ),
    prediction: z
      .object({
        dryRun: z.boolean().optional(),
        filter: z.string().optional(),
        labels: z.record(z.string()).optional(),
        pageSize: z.number().int().optional(),
        pageToken: z.string().optional(),
        params: z.record(z.unknown()).optional(),
        userEvent: userEvent.optional(),
      })
      .strict()
      .describe("Prediction request payload."),
    common: CommonSchema.optional(),
  })
  .strict();

export function createPredictTool(options: ClientOptions = {}): McpTool<z.infer<typeof predictInput>> {
  return defineTool({
    name: "predict",
    description: "Makes a recommendation prediction for a placement using the supplied user event context.",
    method: "POST",
    path: "/v1beta1/{name}:predict",
    operationId: "recommendationengine.projects.locations.catalogs.eventStores.placements.predict",
    inputSchema: predictInput,
    handler: async (input) => {
      const parsed = predictInput.parse(input);
      return new RecommendationEngineClient(options).predict(parsed.name, parsed.prediction, parsed.common);
    },
  });
}

// 6. GET /v1beta1/{parent}/catalogItems
const listCatalogItemsInput = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe(
        "Required. The parent catalog resource name, such as projects/*/locations/global/catalogs/default_catalog."
      ),
    filter: z.string().optional().describe("Optional. Not supported by version v1beta1."),
    pageSize,
    pageToken,
    common: CommonSchema.optional(),
  })
  .strict();

export function createListCatalogItemsTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof listCatalogItemsInput>> {
  return defineTool({
    name: "list_catalog_items",
    description: "Gets a paginated list of catalog items for a catalog.",
    method: "GET",
    path: "/v1beta1/{parent}/catalogItems",
    operationId: "recommendationengine.projects.locations.catalogs.catalogItems.list",
    inputSchema: listCatalogItemsInput,
    handler: async (input) => {
      const parsed = listCatalogItemsInput.parse(input);
      return new RecommendationEngineClient(options).listCatalogItems(parsed.parent, {
        filter: parsed.filter,
        pageSize: parsed.pageSize,
        pageToken: parsed.pageToken,
        params: parsed.common,
      });
    },
  });
}

// 7. POST /v1beta1/{parent}/catalogItems
const createCatalogItemInput = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe(
        "Required. The parent catalog resource name, such as projects/*/locations/global/catalogs/default_catalog."
      ),
    item: catalogItem.describe("Catalog item to create."),
    common: CommonSchema.optional(),
  })
  .strict();

export function createCreateCatalogItemTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof createCatalogItemInput>> {
  return defineTool({
    name: "create_catalog_item",
    description: "Creates a catalog item inside the given catalog.",
    method: "POST",
    path: "/v1beta1/{parent}/catalogItems",
    operationId: "recommendationengine.projects.locations.catalogs.catalogItems.create",
    inputSchema: createCatalogItemInput,
    handler: async (input) => {
      const parsed = createCatalogItemInput.parse(input);
      return new RecommendationEngineClient(options).createCatalogItem(
        parsed.parent,
        parsed.item,
        parsed.common
      );
    },
  });
}

// 8. POST /v1beta1/{parent}/catalogItems:import
const importCatalogItemsInput = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe("Required. Catalog resource name, such as projects/1234/locations/global/catalogs/default_catalog."),
    request: z
      .object({
        errorsConfig: errorsConfig.optional(),
        inputConfig: inputConfig.optional(),
        requestId: z.string().optional(),
        updateMask: z.string().optional(),
      })
      .strict()
      .describe("Bulk import request payload."),
    common: CommonSchema.optional(),
  })
  .strict();

export function createImportCatalogItemsTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof importCatalogItemsInput>> {
  return defineTool({
    name: "import_catalog_items",
    description:
      "Bulk imports catalog items from BigQuery, Cloud Storage or inline sources, returning a long-running operation.",
    method: "POST",
    path: "/v1beta1/{parent}/catalogItems:import",
    operationId: "recommendationengine.projects.locations.catalogs.catalogItems.import",
    inputSchema: importCatalogItemsInput,
    handler: async (input) => {
      const parsed = importCatalogItemsInput.parse(input);
      return new RecommendationEngineClient(options).importCatalogItems(
        parsed.parent,
        parsed.request,
        parsed.common
      );
    },
  });
}

// 9. GET /v1beta1/{parent}/catalogs
const listCatalogsInput = z
  .object({
    parent: z.string().min(1).describe("Required. The account resource name with an associated location."),
    pageSize,
    pageToken,
    common: CommonSchema.optional(),
  })
  .strict();

export function createListCatalogsTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof listCatalogsInput>> {
  return defineTool({
    name: "list_catalogs",
    description: "Lists all catalog configurations associated with a project and location.",
    method: "GET",
    path: "/v1beta1/{parent}/catalogs",
    operationId: "recommendationengine.projects.locations.catalogs.list",
    inputSchema: listCatalogsInput,
    handler: async (input) => {
      const parsed = listCatalogsInput.parse(input);
      return new RecommendationEngineClient(options).listCatalogs(parsed.parent, {
        pageSize: parsed.pageSize,
        pageToken: parsed.pageToken,
        params: parsed.common,
      });
    },
  });
}

// 10. GET /v1beta1/{parent}/predictionApiKeyRegistrations
const listPredictionApiKeyRegistrationsInput = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe(
        "Required. The parent placement resource name, such as projects/1234/locations/global/catalogs/default_catalog/eventStores/default_event_store."
      ),
    pageSize,
    pageToken,
    common: CommonSchema.optional(),
  })
  .strict();

export function createListPredictionApiKeyRegistrationsTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof listPredictionApiKeyRegistrationsInput>> {
  return defineTool({
    name: "list_prediction_api_key_registrations",
    description: "Lists the registered API keys usable with the predict method for an event store.",
    method: "GET",
    path: "/v1beta1/{parent}/predictionApiKeyRegistrations",
    operationId: "recommendationengine.projects.locations.catalogs.eventStores.predictionApiKeyRegistrations.list",
    inputSchema: listPredictionApiKeyRegistrationsInput,
    handler: async (input) => {
      const parsed = listPredictionApiKeyRegistrationsInput.parse(input);
      return new RecommendationEngineClient(options).listPredictionApiKeyRegistrations(parsed.parent, {
        pageSize: parsed.pageSize,
        pageToken: parsed.pageToken,
        params: parsed.common,
      });
    },
  });
}

// 11. POST /v1beta1/{parent}/predictionApiKeyRegistrations
const createPredictionApiKeyRegistrationInput = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe(
        "Required. The parent resource path, projects/*/locations/global/catalogs/default_catalog/eventStores/default_event_store."
      ),
    request: z
      .object({
        predictionApiKeyRegistration: z
          .object({ apiKey: z.string().optional() })
          .strict()
          .optional(),
      })
      .strict()
      .describe("Registration request payload."),
    common: CommonSchema.optional(),
  })
  .strict();

export function createCreatePredictionApiKeyRegistrationTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof createPredictionApiKeyRegistrationInput>> {
  return defineTool({
    name: "create_prediction_api_key_registration",
    description: "Registers an API key so it can be used with the predict method.",
    method: "POST",
    path: "/v1beta1/{parent}/predictionApiKeyRegistrations",
    operationId: "recommendationengine.projects.locations.catalogs.eventStores.predictionApiKeyRegistrations.create",
    inputSchema: createPredictionApiKeyRegistrationInput,
    handler: async (input) => {
      const parsed = createPredictionApiKeyRegistrationInput.parse(input);
      return new RecommendationEngineClient(options).createPredictionApiKeyRegistration(
        parsed.parent,
        parsed.request,
        parsed.common
      );
    },
  });
}

// 12. GET /v1beta1/{parent}/userEvents
const listUserEventsInput = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe(
        "Required. The parent eventStore resource name, such as projects/*/locations/*/catalogs/default_catalog/eventStores/default_event_store."
      ),
    filter: z
      .string()
      .optional()
      .describe("Optional. Filtering expression restricting results by eventTime, eventType or catalog join state."),
    pageSize,
    pageToken,
    common: CommonSchema.optional(),
  })
  .strict();

export function createListUserEventsTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof listUserEventsInput>> {
  return defineTool({
    name: "list_user_events",
    description: "Gets a list of user events within a time range, with potential filtering.",
    method: "GET",
    path: "/v1beta1/{parent}/userEvents",
    operationId: "recommendationengine.projects.locations.catalogs.eventStores.userEvents.list",
    inputSchema: listUserEventsInput,
    handler: async (input) => {
      const parsed = listUserEventsInput.parse(input);
      return new RecommendationEngineClient(options).listUserEvents(parsed.parent, {
        filter: parsed.filter,
        pageSize: parsed.pageSize,
        pageToken: parsed.pageToken,
        params: parsed.common,
      });
    },
  });
}

// 13. GET /v1beta1/{parent}/userEvents:collect
const collectUserEventInput = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe(
        "Required. The parent eventStore name, such as projects/1234/locations/global/catalogs/default_catalog/eventStores/default_event_store."
      ),
    userEvent: z.string().min(1).describe("Required. URL encoded UserEvent proto."),
    ets: z.string().optional().describe("Optional. Event timestamp in milliseconds, used as a cache buster."),
    uri: z
      .string()
      .optional()
      .describe("Optional. The url including cgi-parameters but excluding the hash fragment, truncated to 1.5K bytes."),
    common: CommonSchema.optional(),
  })
  .strict();

export function createCollectUserEventTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof collectUserEventInput>> {
  return defineTool({
    name: "collect_user_event",
    description: "Writes a single user event from the browser, using a GET request for pixel-style collection.",
    method: "GET",
    path: "/v1beta1/{parent}/userEvents:collect",
    operationId: "recommendationengine.projects.locations.catalogs.eventStores.userEvents.collect",
    inputSchema: collectUserEventInput,
    handler: async (input) => {
      const parsed = collectUserEventInput.parse(input);
      return new RecommendationEngineClient(options).collectUserEvent(parsed.parent, parsed.userEvent, {
        ets: parsed.ets,
        uri: parsed.uri,
        params: parsed.common,
      });
    },
  });
}

// 14. POST /v1beta1/{parent}/userEvents:import
const importUserEventsInput = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe(
        "Required. projects/1234/locations/global/catalogs/default_catalog/eventStores/default_event_store."
      ),
    request: z
      .object({
        errorsConfig: errorsConfig.optional(),
        inputConfig: inputConfig.optional(),
        requestId: z.string().optional(),
      })
      .strict()
      .describe("Bulk user event import request payload."),
    common: CommonSchema.optional(),
  })
  .strict();

export function createImportUserEventsTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof importUserEventsInput>> {
  return defineTool({
    name: "import_user_events",
    description: "Bulk imports user events for backfilling historical events, returning a long-running operation.",
    method: "POST",
    path: "/v1beta1/{parent}/userEvents:import",
    operationId: "recommendationengine.projects.locations.catalogs.eventStores.userEvents.import",
    inputSchema: importUserEventsInput,
    handler: async (input) => {
      const parsed = importUserEventsInput.parse(input);
      return new RecommendationEngineClient(options).importUserEvents(
        parsed.parent,
        parsed.request,
        parsed.common
      );
    },
  });
}

// 15. POST /v1beta1/{parent}/userEvents:purge
const purgeUserEventsInput = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe(
        "Required. The resource name of the event store, projects/${projectId}/locations/global/catalogs/${catalogId}/eventStores/${eventStoreId}."
      ),
    request: z
      .object({
        filter: z.string().optional().describe("Filter selecting the events to delete."),
        force: z.boolean().optional().describe("Actually perform the purge when true."),
      })
      .strict()
      .describe("Purge request payload."),
    common: CommonSchema.optional(),
  })
  .strict();

export function createPurgeUserEventsTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof purgeUserEventsInput>> {
  return defineTool({
    name: "purge_user_events",
    description: "Permanently deletes the user events specified by the provided filter, returning a long-running operation.",
    method: "POST",
    path: "/v1beta1/{parent}/userEvents:purge",
    operationId: "recommendationengine.projects.locations.catalogs.eventStores.userEvents.purge",
    inputSchema: purgeUserEventsInput,
    handler: async (input) => {
      const parsed = purgeUserEventsInput.parse(input);
      return new RecommendationEngineClient(options).purgeUserEvents(
        parsed.parent,
        parsed.request,
        parsed.common
      );
    },
  });
}

// 16. POST /v1beta1/{parent}/userEvents:rejoin
const rejoinUserEventsInput = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe(
        "Required. Full resource name of the event store, such as projects/*/locations/*/catalogs/default_catalog/eventStores/default_event_store."
      ),
    request: z
      .object({
        userEventRejoinScope: z
          .enum(["USER_EVENT_REJOIN_SCOPE_UNSPECIFIED", "JOINED_EVENTS", "UNJOINED_EVENTS"])
          .optional(),
      })
      .strict()
      .describe("Rejoin request payload selecting the rejoin scope."),
    common: CommonSchema.optional(),
  })
  .strict();

export function createRejoinUserEventsTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof rejoinUserEventsInput>> {
  return defineTool({
    name: "rejoin_user_events",
    description: "Triggers a user event rejoin operation against the latest catalog data.",
    method: "POST",
    path: "/v1beta1/{parent}/userEvents:rejoin",
    operationId: "recommendationengine.projects.locations.catalogs.eventStores.userEvents.rejoin",
    inputSchema: rejoinUserEventsInput,
    handler: async (input) => {
      const parsed = rejoinUserEventsInput.parse(input);
      return new RecommendationEngineClient(options).rejoinUserEvents(
        parsed.parent,
        parsed.request,
        parsed.common
      );
    },
  });
}

// 17. POST /v1beta1/{parent}/userEvents:write
const writeUserEventInput = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe(
        'Required. The parent eventStore resource name, such as "projects/1234/locations/global/catalogs/default_catalog/eventStores/default_event_store".'
      ),
    event: userEvent.describe("User event to write."),
    common: CommonSchema.optional(),
  })
  .strict();

export function createWriteUserEventTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof writeUserEventInput>> {
  return defineTool({
    name: "write_user_event",
    description: "Writes a single user event to the event store.",
    method: "POST",
    path: "/v1beta1/{parent}/userEvents:write",
    operationId: "recommendationengine.projects.locations.catalogs.eventStores.userEvents.write",
    inputSchema: writeUserEventInput,
    handler: async (input) => {
      const parsed = writeUserEventInput.parse(input);
      return new RecommendationEngineClient(options).writeUserEvent(
        parsed.parent,
        parsed.event,
        parsed.common
      );
    },
  });
}

export const MCP_TOOLS = [
  createDeletePredictionApiKeyRegistrationTool(),
  createGetOperationTool(),
  createPatchCatalogItemTool(),
  createListOperationsTool(),
  createPredictTool(),
  createListCatalogItemsTool(),
  createCreateCatalogItemTool(),
  createImportCatalogItemsTool(),
  createListCatalogsTool(),
  createListPredictionApiKeyRegistrationsTool(),
  createCreatePredictionApiKeyRegistrationTool(),
  createListUserEventsTool(),
  createCollectUserEventTool(),
  createImportUserEventsTool(),
  createPurgeUserEventsTool(),
  createRejoinUserEventsTool(),
  createWriteUserEventTool(),
] as const;

export type AnyMcpTool = (typeof MCP_TOOLS)[number];

export function findTool(name: string): AnyMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
