import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Ideal Postcodes API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-ideal-postcodes.co.uk-3.7.0-openapi";
const SERVER_VERSION = "0.0.1";

const apiKey = z.string().min(1).optional().describe("API key overriding the client key");
const userToken = z.string().min(1).optional().describe("Account user token for privileged operations");
const query = z.string().min(1).describe("Search term, can be abbreviated to q=");
const filter = z.string().min(1).optional().describe("Comma separated whitelist of address elements");

const addressFilters = {
  postcodeOutward: z.string().min(1).optional().describe("Filter by outward code"),
  postcode: z.string().min(1).optional().describe("Filter by postcode"),
  postcodeArea: z.string().min(1).optional().describe("Filter by postcode area"),
  postcodeSector: z.string().min(1).optional().describe("Filter by postcode sector"),
  postTown: z.string().min(1).optional().describe("Filter by post town"),
  uprn: z.union([z.string().min(1), z.number().int()]).optional().describe("Filter by UPRN"),
  country: z.string().min(1).optional().describe("Filter by country"),
  postcodeType: z.string().min(1).optional().describe("Filter by postcode type (S or L)"),
  suOrganisationIndicator: z.string().min(1).optional().describe("Filter by small user organisation indicator"),
  box: z.string().min(1).optional().describe("Geospatial box as top-left then bottom-right lng/lat pairs"),
};

const addressBiases = {
  biasPostcodeOutward: z.string().min(1).optional().describe("Bias by outward code"),
  biasPostcode: z.string().min(1).optional().describe("Bias by postcode"),
  biasPostcodeArea: z.string().min(1).optional().describe("Bias by postcode area"),
  biasPostcodeSector: z.string().min(1).optional().describe("Bias by postcode sector"),
  biasPostTown: z.string().min(1).optional().describe("Bias by post town"),
  biasThoroughfare: z.string().min(1).optional().describe("Bias by thoroughfare"),
  biasCountry: z.string().min(1).optional().describe("Bias by country"),
  biasLonLat: z.string().min(1).optional().describe("Bias by longitude,latitude,radius"),
};

const addressesSchema = z
  .object({
    apiKey,
    query: query.optional(),
    limit: z.number().int().min(1).max(100).optional().describe("Maximum results"),
    page: z.number().int().min(0).optional().describe("Zero indexed page"),
    filter,
    lon: z.number().min(-90).max(90).optional().describe("Longitude for reverse geocoding"),
    lat: z.number().min(-90).max(90).optional().describe("Latitude for reverse geocoding"),
    ...addressFilters,
    ...addressBiases,
  })
  .strict();

const autocompleteSchema = z
  .object({
    apiKey,
    query: query.optional(),
    context: z.string().min(1).optional().describe("Country context, e.g. USA"),
    limit: z.number().int().min(1).max(100).optional().describe("Maximum suggestions"),
    ...addressFilters,
    ...addressBiases,
    biasIp: z.literal("true").optional().describe("Bias by approximate IP geolocation"),
  })
  .strict();

const resolveGbrSchema = z.object({ address: z.string().min(1).describe("Address suggestion ID"), apiKey }).strict();
const resolveUsaSchema = z.object({ address: z.string().min(1).describe("Address suggestion ID"), apiKey }).strict();
const cleanseSchema = z
  .object({ query: z.string().min(1).describe("Free-form address input"), apiKey })
  .strict();
const emailSchema = z.object({ query: z.string().min(1).describe("Email address to validate"), apiKey }).strict();
const keySchema = z.object({ key: z.string().min(1).describe("API key") }).strict();
const keyUserSchema = z.object({ key: z.string().min(1), userToken }).strict();
const configNameSchema = z.object({ key: z.string().min(1), config: z.string().min(1) }).strict();
const configWriteSchema = z
  .object({ key: z.string().min(1), config: z.string().min(1), userToken, payload: z.string().max(4096).optional() })
  .strict();
const configCreateSchema = z
  .object({ key: z.string().min(1), userToken, name: z.string().min(1).max(32), payload: z.string().max(4096) })
  .strict();
const keyLogsSchema = z
  .object({
    key: z.string().min(1),
    start: z.number().int().optional().describe("Start UNIX timestamp in milliseconds"),
    end: z.number().int().optional().describe("End UNIX timestamp in milliseconds"),
    licensee: z.string().min(1).optional(),
  })
  .strict();
const keyUsageSchema = z
  .object({
    key: z.string().min(1),
    userToken,
    start: z.number().int().optional(),
    end: z.number().int().optional(),
    tags: z.string().min(1).optional().describe("Comma separated tags"),
    licensee: z.string().min(1).optional(),
  })
  .strict();
const licenseesListSchema = z
  .object({
    key: z.string().min(1),
    userToken,
    startingAfter: z.number().int().optional(),
    limit: z.number().int().min(1).max(100).optional(),
    query: z.string().min(1).optional(),
  })
  .strict();
const licenseeEditable = {
  name: z.string().min(1).optional(),
  address: z.string().min(1).optional(),
  postcode: z.string().min(1).optional(),
  whitelist: z.array(z.string().min(1)).optional(),
  dailyLimit: z.number().int().min(0).nullable().optional(),
};
const licenseeCreateSchema = z.object({ key: z.string().min(1), userToken, ...licenseeEditable }).strict();
const licenseeSchema = z.object({ key: z.string().min(1), licensee: z.string().min(1), userToken }).strict();
const licenseeUpdateSchema = z
  .object({ key: z.string().min(1), licensee: z.string().min(1), userToken, ...licenseeEditable })
  .strict();
const phoneSchema = z.object({ query: z.string().min(1).describe("Phone number with country code"), apiKey }).strict();
const placesSchema = z
  .object({
    apiKey,
    query: query.optional(),
    countryIso: z.string().min(1).optional().describe("Filter by 3 letter country ISO code"),
    biasCountryIso: z.string().min(1).optional(),
    biasLonLat: z.string().min(1).optional(),
    biasIp: z.literal("true").optional(),
  })
  .strict();
const resolvePlaceSchema = z.object({ place: z.string().min(1).describe("Place suggestion ID"), apiKey }).strict();
const postcodesSchema = z
  .object({ postcode: z.string().min(1).describe("Postcode to look up"), apiKey, filter, page: z.number().int().min(0).optional() })
  .strict();
const udprnSchema = z.object({ udprn: z.string().min(1).describe("Unique Delivery Point Reference Number"), apiKey, filter }).strict();
const umprnSchema = z.object({ umprn: z.string().min(1).describe("Multiple Residence UMPRN"), apiKey, filter }).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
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

function licenseeBody(parsed: {
  name?: string;
  address?: string;
  postcode?: string;
  whitelist?: string[];
  dailyLimit?: number | null;
}): { name?: string; address?: string; postcode?: string; whitelist?: string[]; daily?: { limit?: number | null } } {
  const body: { name?: string; address?: string; postcode?: string; whitelist?: string[]; daily?: { limit?: number | null } } = {};
  if (parsed.name !== undefined) body.name = parsed.name;
  if (parsed.address !== undefined) body.address = parsed.address;
  if (parsed.postcode !== undefined) body.postcode = parsed.postcode;
  if (parsed.whitelist !== undefined) body.whitelist = parsed.whitelist;
  if (parsed.dailyLimit !== undefined) body.daily = { limit: parsed.dailyLimit };
  return body;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "addresses",
      description: "Extract complete addresses matching a query, with optional filters, biases or reverse geocoding.",
      method: "GET",
      path: "/addresses",
      operationId: "Addresses",
      inputSchema: addressesSchema,
      handler: (input) => run(addressesSchema, input, (p) => client.addressSearch(p)),
    },
    {
      name: "address_autocomplete",
      description: "Address suggestions for search-as-you-type address completion.",
      method: "GET",
      path: "/autocomplete/addresses",
      operationId: "AddressAutocomplete",
      inputSchema: autocompleteSchema,
      handler: (input) => run(autocompleteSchema, input, (p) => client.addressAutocomplete(p)),
    },
    {
      name: "resolve_address_gbr",
      description: "Resolve an address suggestion into a full UK formatted address.",
      method: "GET",
      path: "/autocomplete/addresses/{address}/gbr",
      operationId: "Resolve",
      inputSchema: resolveGbrSchema,
      handler: (input) => run(resolveGbrSchema, input, (p) => client.resolveAddressGbr(p)),
    },
    {
      name: "resolve_address_usa",
      description: "Resolve an address suggestion into a full US formatted address.",
      method: "GET",
      path: "/autocomplete/addresses/{address}/usa",
      operationId: "ResolveUsa",
      inputSchema: resolveUsaSchema,
      handler: (input) => run(resolveUsaSchema, input, (p) => client.resolveAddressUsa(p)),
    },
    {
      name: "address_cleanse",
      description: "Return the closest matching address plus match indicators for free-form address input.",
      method: "POST",
      path: "/cleanse/addresses",
      operationId: "AddressCleanse",
      inputSchema: cleanseSchema,
      handler: (input) => run(cleanseSchema, input, (p) => client.addressCleanse(p)),
    },
    {
      name: "email_validation",
      description: "Validate an email address and report deliverability, role, free and disposable flags.",
      method: "GET",
      path: "/emails",
      operationId: "EmailValidation",
      inputSchema: emailSchema,
      handler: (input) => run(emailSchema, input, (p) => client.emailValidation(p)),
    },
    {
      name: "key_availability",
      description: "Check whether an API key is currently usable.",
      method: "GET",
      path: "/keys/{key}",
      operationId: "KeyAvailability",
      inputSchema: keySchema,
      handler: (input) => run(keySchema, input, (p) => client.keyAvailability(p)),
    },
    {
      name: "list_configs",
      description: "List configuration objects associated with a key.",
      method: "GET",
      path: "/keys/{key}/configs",
      operationId: "ListConfigs",
      inputSchema: keyUserSchema,
      handler: (input) => run(keyUserSchema, input, (p) => client.listConfigs(p)),
    },
    {
      name: "create_config",
      description: "Create a configuration object for a key.",
      method: "POST",
      path: "/keys/{key}/configs",
      operationId: "CreateConfig",
      inputSchema: configCreateSchema,
      handler: (input) =>
        run(configCreateSchema, input, (p) =>
          client.createConfig({ key: p.key, userToken: p.userToken, body: { name: p.name, payload: p.payload } })
        ),
    },
    {
      name: "delete_config",
      description: "Permanently delete a configuration object.",
      method: "DELETE",
      path: "/keys/{key}/configs/{config}",
      operationId: "DeleteConfig",
      inputSchema: configNameSchema,
      handler: (input) => run(configNameSchema, input, (p) => client.deleteConfig(p)),
    },
    {
      name: "retrieve_config",
      description: "Retrieve a configuration object by name.",
      method: "GET",
      path: "/keys/{key}/configs/{config}",
      operationId: "RetrieveConfig",
      inputSchema: configNameSchema,
      handler: (input) => run(configNameSchema, input, (p) => client.retrieveConfig(p)),
    },
    {
      name: "update_config",
      description: "Update the payload of a configuration object.",
      method: "POST",
      path: "/keys/{key}/configs/{config}",
      operationId: "UpdateConfig",
      inputSchema: configWriteSchema,
      handler: (input) =>
        run(configWriteSchema, input, (p) =>
          client.updateConfig({
            key: p.key,
            config: p.config,
            userToken: p.userToken,
            body: p.payload === undefined ? {} : { payload: p.payload },
          })
        ),
    },
    {
      name: "key_details",
      description: "Private key details: remaining lookups, dataset availability and usage limits.",
      method: "GET",
      path: "/keys/{key}/details",
      operationId: "KeyDetails",
      inputSchema: keyUserSchema,
      handler: (input) => run(keyUserSchema, input, (p) => client.keyDetails(p)),
    },
    {
      name: "list_licensees",
      description: "List licensees attached to a key with optional pagination and name filter.",
      method: "GET",
      path: "/keys/{key}/licensees",
      operationId: "ListLicensees",
      inputSchema: licenseesListSchema,
      handler: (input) => run(licenseesListSchema, input, (p) => client.listLicensees(p)),
    },
    {
      name: "create_licensee",
      description: "Create a licensee for a key.",
      method: "POST",
      path: "/keys/{key}/licensees",
      operationId: "CreateLicensee",
      inputSchema: licenseeCreateSchema,
      handler: (input) =>
        run(licenseeCreateSchema, input, (p) =>
          client.createLicensee({ key: p.key, userToken: p.userToken, body: licenseeBody(p) })
        ),
    },
    {
      name: "delete_licensee",
      description: "Cancel a licensee key, rendering it unusable.",
      method: "DELETE",
      path: "/keys/{key}/licensees/{licensee}",
      operationId: "DeleteLicensee",
      inputSchema: licenseeSchema,
      handler: (input) => run(licenseeSchema, input, (p) => client.deleteLicensee(p)),
    },
    {
      name: "retrieve_licensee",
      description: "Retrieve licensee information by licensee key.",
      method: "GET",
      path: "/keys/{key}/licensees/{licensee}",
      operationId: "RetrieveLicensee",
      inputSchema: licenseeSchema,
      handler: (input) => run(licenseeSchema, input, (p) => client.retrieveLicensee(p)),
    },
    {
      name: "update_licensee",
      description: "Update a licensee's editable fields.",
      method: "PUT",
      path: "/keys/{key}/licensees/{licensee}",
      operationId: "UpdateLicensee",
      inputSchema: licenseeUpdateSchema,
      handler: (input) =>
        run(licenseeUpdateSchema, input, (p) =>
          client.updateLicensee({ key: p.key, licensee: p.licensee, userToken: p.userToken, body: licenseeBody(p) })
        ),
    },
    {
      name: "key_logs",
      description: "Download a CSV of lookups performed on a key within a date range.",
      method: "GET",
      path: "/keys/{key}/lookups",
      operationId: "KeyLogs",
      inputSchema: keyLogsSchema,
      handler: (input) => run(keyLogsSchema, input, (p) => client.keyLogs(p)),
    },
    {
      name: "key_usage",
      description: "Daily lookup counts consumed on a key for a range of days.",
      method: "GET",
      path: "/keys/{key}/usage",
      operationId: "KeyUsage",
      inputSchema: keyUsageSchema,
      handler: (input) => run(keyUsageSchema, input, (p) => client.keyUsage(p)),
    },
    {
      name: "phone_number_validation",
      description: "Validate a phone number and report carrier and formatting details.",
      method: "GET",
      path: "/phone_numbers",
      operationId: "PhoneNumberValidation",
      inputSchema: phoneSchema,
      handler: (input) => run(phoneSchema, input, (p) => client.phoneNumberValidation(p)),
    },
    {
      name: "find_place",
      description: "Geographical place suggestions for a query, with optional country filters and biases.",
      method: "GET",
      path: "/places",
      operationId: "FindPlace",
      inputSchema: placesSchema,
      handler: (input) => run(placesSchema, input, (p) => client.findPlace(p)),
    },
    {
      name: "resolve_place",
      description: "Resolve a place suggestion ID into full place details.",
      method: "GET",
      path: "/places/${place}",
      operationId: "ResolvePlace",
      inputSchema: resolvePlaceSchema,
      handler: (input) => run(resolvePlaceSchema, input, (p) => client.resolvePlace(p)),
    },
    {
      name: "postcodes",
      description: "Look up every address listed at a UK postcode.",
      method: "GET",
      path: "/postcodes/{postcode}",
      operationId: "Postcodes",
      inputSchema: postcodesSchema,
      handler: (input) => run(postcodesSchema, input, (p) => client.postcodes(p)),
    },
    {
      name: "udprn",
      description: "Retrieve an address by its Unique Delivery Point Reference Number.",
      method: "GET",
      path: "/udprn/{udprn}",
      operationId: "UDPRN",
      inputSchema: udprnSchema,
      handler: (input) => run(udprnSchema, input, (p) => client.udprn(p)),
    },
    {
      name: "umprn",
      description: "Retrieve a multiple occupancy address by its UMPRN.",
      method: "GET",
      path: "/umprn/{umprn}",
      operationId: "UMPRN",
      inputSchema: umprnSchema,
      handler: (input) => run(umprnSchema, input, (p) => client.umprn(p)),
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
