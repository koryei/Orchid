/**
 * Semantic MCP (Model Context Protocol) server surface for the Google My
 * Business Business Information API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link MyBusinessClient}.
 */
import { z } from "zod";
import { MyBusinessClient } from "./client";
import type { QueryParams } from "./client";
import type { JsonValue } from "./types";

/** A single MCP tool exposing one API operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: MyBusinessClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: MyBusinessClient) => Promise<unknown>;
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
    handler: (args: unknown, client: MyBusinessClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

/** Recursive JSON value schema, mirroring `JsonValue` from the SDK types. */
const jsonValueSchema: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonValueSchema),
    z.record(z.string(), jsonValueSchema),
  ])
);

const queryValue = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.array(z.union([z.string(), z.number(), z.boolean()])),
]);

/** Common Google API query parameters shared by every operation. */
const googleQuery = z
  .object({
    "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format"),
    access_token: z.string().optional().describe("OAuth access token"),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
    callback: z.string().optional().describe("JSONP callback name"),
    fields: z.string().optional().describe("Selector specifying which fields to include in a partial response"),
    key: z.string().optional().describe("API key identifying the calling project"),
    oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user"),
    prettyPrint: z.boolean().optional().describe("Return response with indentations and line breaks"),
    quotaUser: z.string().max(40).optional().describe("Quota bucket for the request, max 40 characters"),
    uploadType: z.string().optional().describe("Legacy upload protocol for media"),
    upload_protocol: z.string().optional().describe("Upload protocol for media"),
  })
  .catchall(queryValue)
  .describe("Common Google API query parameters");

const resourceName = (label: string) => z.string().min(1).max(1024).describe(label);

const nameParam = resourceName("Resource name, e.g. locations/{location_id}/attributes");
const parentParam = resourceName("Account resource name, e.g. accounts/{account_id}");

const timeOfDaySchema = z
  .object({
    hours: z.number().int().min(0).max(24).optional().describe("Hours of day in 24 hour format"),
    minutes: z.number().int().min(0).max(59).optional().describe("Minutes of hour of day"),
    nanos: z.number().int().min(0).max(999_999_999).optional().describe("Fractions of seconds in nanoseconds"),
    seconds: z.number().int().min(0).max(60).optional().describe("Seconds of minutes of the time"),
  })
  .strict();

const dateSchema = z
  .object({
    day: z.number().int().min(0).max(31).optional().describe("Day of a month"),
    month: z.number().int().min(0).max(12).optional().describe("Month of a year"),
    year: z.number().int().min(0).max(9999).optional().describe("Year of the date"),
  })
  .strict();

const latLngSchema = z
  .object({
    latitude: z.number().min(-90).max(90).optional().describe("Latitude in degrees"),
    longitude: z.number().min(-180).max(180).optional().describe("Longitude in degrees"),
  })
  .strict();

const moneySchema = z
  .object({
    currencyCode: z.string().optional().describe("Three-letter ISO 4217 currency code"),
    nanos: z.number().int().optional().describe("Nano units of the amount"),
    units: z.string().optional().describe("Whole units of the amount"),
  })
  .strict();

const postalAddressSchema = z
  .object({
    addressLines: z.array(z.string()).optional().describe("Unstructured address lines"),
    administrativeArea: z.string().optional().describe("Highest administrative subdivision"),
    languageCode: z.string().optional().describe("BCP-47 language code of the address"),
    locality: z.string().optional().describe("City or town portion of the address"),
    organization: z.string().optional().describe("Organization name at the address"),
    postalCode: z.string().optional().describe("Postal code of the address"),
    recipients: z.array(z.string()).optional().describe("Recipients at the address"),
    regionCode: z.string().optional().describe("CLDR region code of the country"),
    revision: z.number().int().optional().describe("Schema revision, must be 0"),
    sortingCode: z.string().optional().describe("Country-specific sorting code"),
    sublocality: z.string().optional().describe("Sublocality of the address"),
  })
  .strict();

const labelSchema = z
  .object({
    description: z.string().optional().describe("Description of the item"),
    displayName: z.string().describe("Display name of the item"),
    languageCode: z.string().optional().describe("BCP-47 language code these strings apply for"),
  })
  .strict();

const timePeriodSchema = z
  .object({
    closeDay: z.string().optional().describe("Day of week this period ends on"),
    closeTime: timeOfDaySchema.optional().describe("Closing time"),
    openDay: z.string().optional().describe("Day of week this period starts on"),
    openTime: timeOfDaySchema.optional().describe("Opening time"),
  })
  .strict();

const businessHoursSchema = z
  .object({ periods: z.array(timePeriodSchema).optional().describe("Weekly open periods") })
  .strict();

const moreHoursTypeSchema = z
  .object({
    displayName: z.string().optional().describe("Human-readable English display name, output only"),
    hoursTypeId: z.string().optional().describe("Stable Google hours type ID, output only"),
    localizedDisplayName: z.string().optional().describe("Localized display name, output only"),
  })
  .strict();

const serviceTypeSchema = z
  .object({
    displayName: z.string().optional().describe("Human-readable display name, output only"),
    serviceTypeId: z.string().optional().describe("Stable Google service type ID, output only"),
  })
  .strict();

const categorySchema = z
  .object({
    displayName: z.string().optional().describe("Human-readable category name, output only"),
    moreHoursTypes: z.array(moreHoursTypeSchema).optional().describe("More hours types, output only"),
    name: z.string().describe("Stable Google category ID"),
    serviceTypes: z.array(serviceTypeSchema).optional().describe("Service types, output only"),
  })
  .strict();

const categoriesSchema = z
  .object({
    additionalCategories: z.array(categorySchema).optional().describe("Additional categories"),
    primaryCategory: categorySchema.optional().describe("Primary category"),
  })
  .strict();

const openInfoSchema = z
  .object({
    canReopen: z.boolean().optional().describe("Whether the business is eligible for re-open, output only"),
    openingDate: dateSchema.optional().describe("Date the location first opened"),
    status: z
      .enum(["OPEN_FOR_BUSINESS_UNSPECIFIED", "OPEN", "CLOSED_PERMANENTLY", "CLOSED_TEMPORARILY"])
      .optional()
      .describe("Whether the location is currently open"),
  })
  .strict();

const phoneNumbersSchema = z
  .object({
    additionalPhones: z.array(z.string()).max(2).optional().describe("Up to two additional phone numbers"),
    primaryPhone: z.string().optional().describe("Primary phone number"),
  })
  .strict();

const relevantLocationSchema = z
  .object({
    placeId: z.string().optional().describe("Place ID of the related location"),
    relationType: z
      .enum(["RELATION_TYPE_UNSPECIFIED", "DEPARTMENT_OF", "INDEPENDENT_ESTABLISHMENT_IN"])
      .optional()
      .describe("Type of the relationship"),
  })
  .strict();

const locationSchema = z
  .object({
    adWordsLocationExtensions: z
      .object({ adPhone: z.string().optional().describe("Alternate phone for AdWords") })
      .strict()
      .optional(),
    categories: categoriesSchema.optional(),
    labels: z.array(z.string()).optional().describe("Free-form labels, 1-255 chars each"),
    languageCode: z.string().optional().describe("Immutable language of the location"),
    latlng: latLngSchema.optional(),
    moreHours: z
      .array(
        z
          .object({
            hoursTypeId: z.string().optional().describe("Type of hours"),
            periods: z.array(timePeriodSchema).optional().describe("Open periods"),
          })
          .strict()
      )
      .optional(),
    name: z.string().optional().describe("Google identifier, locations/{location_id}"),
    openInfo: openInfoSchema.optional(),
    phoneNumbers: phoneNumbersSchema.optional(),
    profile: z.object({ description: z.string().optional() }).strict().optional(),
    regularHours: businessHoursSchema.optional(),
    relationshipData: z
      .object({
        childrenLocations: z.array(relevantLocationSchema).optional(),
        parentChain: z.string().optional().describe("Resource name of the parent chain"),
        parentLocation: relevantLocationSchema.optional(),
      })
      .strict()
      .optional(),
    serviceArea: z
      .object({
        businessType: z
          .enum(["BUSINESS_TYPE_UNSPECIFIED", "CUSTOMER_LOCATION_ONLY", "CUSTOMER_AND_BUSINESS_LOCATION"])
          .optional(),
        places: z
          .object({
            placeInfos: z
              .array(
                z
                  .object({
                    placeId: z.string().optional(),
                    placeName: z.string().optional(),
                  })
                  .strict()
              )
              .max(20)
              .optional(),
          })
          .strict()
          .optional(),
        regionCode: z.string().optional(),
      })
      .strict()
      .optional(),
    serviceItems: z
      .array(
        z
          .object({
            freeFormServiceItem: z
              .object({ category: z.string().optional(), label: labelSchema.optional() })
              .strict()
              .optional(),
            price: moneySchema.optional(),
            structuredServiceItem: z
              .object({ description: z.string().max(300).optional(), serviceTypeId: z.string().optional() })
              .strict()
              .optional(),
          })
          .strict()
      )
      .optional(),
    specialHours: z
      .object({
        specialHourPeriods: z
          .array(
            z
              .object({
                closeTime: timeOfDaySchema.optional(),
                closed: z.boolean().optional(),
                endDate: dateSchema.optional(),
                openTime: timeOfDaySchema.optional(),
                startDate: dateSchema.optional(),
              })
              .strict()
          )
          .optional(),
      })
      .strict()
      .optional(),
    storeCode: z.string().optional().describe("External identifier unique within an account"),
    storefrontAddress: postalAddressSchema.optional(),
    title: z.string().optional().describe("Business name as used in the real world"),
    websiteUri: z.string().optional().describe("URL for this business"),
  })
  .strict();

const attributeSchema = z
  .object({
    name: z.string().optional().describe("Resource name of this attribute"),
    repeatedEnumValue: z
      .object({
        setValues: z.array(z.string()).optional().describe("Enum values that are set"),
        unsetValues: z.array(z.string()).optional().describe("Enum values that are unset"),
      })
      .strict()
      .optional(),
    uriValues: z
      .array(z.object({ uri: z.string().optional() }).strict())
      .optional()
      .describe("URL values, when the attribute value type is URL"),
    valueType: z
      .enum(["ATTRIBUTE_VALUE_TYPE_UNSPECIFIED", "BOOL", "ENUM", "URL", "REPEATED_ENUM"])
      .optional()
      .describe("Type of value this attribute contains, output only"),
    values: z.array(jsonValueSchema).optional().describe("Attribute values matching the attribute value type"),
  })
  .strict();

const attributesSchema = z
  .object({
    attributes: z.array(attributeSchema).optional().describe("Attributes to update"),
    name: z.string().optional().describe("Google identifier, locations/{location_id}/attributes"),
  })
  .strict();

const searchGoogleLocationsRequestSchema = z
  .object({
    location: locationSchema.optional().describe("Location to search for"),
    pageSize: z.number().int().min(0).max(10).optional().describe("Number of matches to return, max 10"),
    query: z.string().optional().describe("Free-text query, less accurate than an exact location"),
  })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "list_attributes",
    description:
      "Returns the list of attributes available for a location with the given primary category and country.",
    method: "GET",
    path: "/v1/attributes",
    inputSchema: z
      .object({
        categoryName: z.string().optional().describe("Primary category ID, categories/{category_id}"),
        languageCode: z.string().optional().describe("BCP 47 language code for attribute display names"),
        pageSize: z.number().int().min(1).optional().describe("Attributes per page, default 200"),
        pageToken: z.string().optional().describe("Token for the next page of attribute metadata"),
        parent: z.string().optional().describe("Resource name of the location to look up attributes for"),
        regionCode: z.string().optional().describe("ISO 3166-1 alpha-2 country code"),
        showAll: z.boolean().optional().describe("Return metadata for all attributes"),
        query: googleQuery.optional(),
      })
      .strict(),
    handler: (input, client) => {
      const { query, ...params } = input;
      return client.listAttributes({ ...query, ...params });
    },
  }),
  defineTool({
    name: "list_categories",
    description: "Returns a list of business categories matching the search filter and region.",
    method: "GET",
    path: "/v1/categories",
    inputSchema: z
      .object({
        filter: z.string().optional().describe("Filter string, only displayName is supported"),
        languageCode: z.string().optional().describe("Required BCP 47 language code"),
        pageSize: z.number().int().min(1).max(100).optional().describe("Categories per page, max 100"),
        pageToken: z.string().optional().describe("Token for the next page of categories"),
        regionCode: z.string().optional().describe("Required ISO 3166-1 alpha-2 country code"),
        view: z
          .enum(["CATEGORY_VIEW_UNSPECIFIED", "BASIC", "FULL"])
          .optional()
          .describe("Which parts of the Category resource to return"),
        query: googleQuery.optional(),
      })
      .strict(),
    handler: (input, client) => {
      const { query, ...params } = input;
      return client.listCategories({ ...query, ...params });
    },
  }),
  defineTool({
    name: "batch_get_categories",
    description: "Returns business categories for the provided language and GConcept ids.",
    method: "GET",
    path: "/v1/categories:batchGet",
    inputSchema: z
      .object({
        languageCode: z.string().optional().describe("Required BCP 47 language code"),
        names: z.array(z.string()).min(1).optional().describe("GConcept ids to return category names for"),
        regionCode: z.string().optional().describe("ISO 3166-1 alpha-2 country code"),
        view: z
          .enum(["CATEGORY_VIEW_UNSPECIFIED", "BASIC", "FULL"])
          .optional()
          .describe("Which parts of the Category resource to return"),
        query: googleQuery.optional(),
      })
      .strict(),
    handler: (input, client) => {
      const { query, ...params } = input;
      return client.batchGetCategories({ ...query, ...params });
    },
  }),
  defineTool({
    name: "search_chains",
    description: "Searches chains by chain name, supporting exact, partial, fuzzy and related queries.",
    method: "GET",
    path: "/v1/chains:search",
    inputSchema: z
      .object({
        chainName: z.string().optional().describe("Required chain name to search for"),
        pageSize: z.number().int().min(1).max(500).optional().describe("Maximum matched chains to return, max 500"),
        query: googleQuery.optional(),
      })
      .strict(),
    handler: (input, client) => {
      const { query, ...params } = input;
      return client.searchChains({ ...query, ...params });
    },
  }),
  defineTool({
    name: "search_google_locations",
    description: "Search all of the possible Google locations that match the specified request.",
    method: "POST",
    path: "/v1/googleLocations:search",
    inputSchema: z
      .object({
        body: searchGoogleLocationsRequestSchema.describe("Search criteria"),
        query: googleQuery.optional(),
      })
      .strict(),
    handler: (input, client) => client.searchGoogleLocations(input.body, input.query),
  }),
  defineTool({
    name: "delete_location",
    description:
      "Deletes a location. If the location cannot be deleted through the API, use the Google Business Profile website.",
    method: "DELETE",
    path: "/v1/{name}",
    inputSchema: z
      .object({
        name: nameParam.describe("Required resource name of the location to delete"),
        query: googleQuery.optional(),
      })
      .strict(),
    handler: (input, client) => client.deleteLocation(input.name, input.query),
  }),
  defineTool({
    name: "get_location_attributes",
    description: "Looks up all the attributes set for a given location.",
    method: "GET",
    path: "/v1/{name}",
    inputSchema: z
      .object({
        name: nameParam.describe("Required resource name, locations/{location_id}/attributes"),
        query: googleQuery.optional(),
      })
      .strict(),
    handler: (input, client) => client.getLocationAttributes(input.name, input.query),
  }),
  defineTool({
    name: "update_location_attributes",
    description: "Update attributes for a given location using an attribute mask.",
    method: "PATCH",
    path: "/v1/{name}",
    inputSchema: z
      .object({
        name: nameParam.describe("Required resource name, locations/{location_id}/attributes"),
        attributeMask: z.string().optional().describe("Attribute names to update or delete, attributes/{attribute}"),
        body: attributesSchema.describe("Attributes to write"),
        query: googleQuery.optional(),
      })
      .strict(),
    handler: (input, client) => {
      const { query, attributeMask, body, name } = input;
      return client.updateLocationAttributes(name, body, { ...query, attributeMask });
    },
  }),
  defineTool({
    name: "get_google_updated_attributes",
    description: "Gets the Google-updated version of the attributes of the specified location.",
    method: "GET",
    path: "/v1/{name}:getGoogleUpdated",
    inputSchema: z
      .object({
        name: nameParam.describe("Required resource name, locations/{location_id}/attributes"),
        readMask: z.string().optional().describe("Required read mask specifying the fields to return"),
        query: googleQuery.optional(),
      })
      .strict(),
    handler: (input, client) => {
      const { query, readMask, name } = input;
      return client.getGoogleUpdatedAttributes(name, { ...query, readMask });
    },
  }),
  defineTool({
    name: "list_account_locations",
    description: "Lists the locations for the specified account.",
    method: "GET",
    path: "/v1/{parent}/locations",
    inputSchema: z
      .object({
        parent: parentParam,
        filter: z.string().optional().describe("Optional filter constraining the returned locations"),
        orderBy: z.string().optional().describe("Sort order, e.g. title or store_code desc"),
        pageSize: z.number().int().min(1).max(100).optional().describe("Locations per page, max 100"),
        pageToken: z.string().optional().describe("Token for the next page of locations"),
        readMask: z.string().optional().describe("Required read mask specifying the fields to return"),
        query: googleQuery.optional(),
      })
      .strict(),
    handler: (input, client) => {
      const { query, parent, ...params } = input;
      return client.listAccountLocations(parent, { ...query, ...params });
    },
  }),
  defineTool({
    name: "create_account_location",
    description: "Creates a new Location owned by the logged in user.",
    method: "POST",
    path: "/v1/{parent}/locations",
    inputSchema: z
      .object({
        parent: parentParam.describe("Required account resource name in which to create the location"),
        requestId: z.string().max(50).optional().describe("Unique request ID for duplicate detection, max 50 chars"),
        validateOnly: z.boolean().optional().describe("Validate the request without creating the location"),
        body: locationSchema.describe("Location to create"),
        query: googleQuery.optional(),
      })
      .strict(),
    handler: (input, client) => {
      const { query, parent, requestId, validateOnly, body } = input;
      return client.createAccountLocation(parent, body, { ...query, requestId, validateOnly });
    },
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: MyBusinessClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}

export type { QueryParams };
