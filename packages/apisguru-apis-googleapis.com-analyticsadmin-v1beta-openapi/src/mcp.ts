import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ConversionEvent,
  type CustomDimension,
  type CustomMetric,
  type DataStream,
  type FirebaseLink,
  type GoogleAdsLink,
  type Json,
  type MeasurementProtocolSecret,
  type Property,
  type ProvisionAccountTicketRequest,
  type RunAccessReportRequest,
  type SearchChangeHistoryEventsRequest,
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

/** Semantic MCP server exposing every operation of the Analytics Admin API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-analyticsadmin-v1beta-openapi";
const SERVER_VERSION = "0.0.1";

/** Validates that a value is a plain JSON object and narrows it to `T`. */
function bodySchema<T>(label: string): z.ZodOptional<z.ZodType<T>> {
  return z
    .custom<T>((value) => typeof value === "object" && value !== null && !Array.isArray(value), {
      message: `${label} must be a JSON object`,
    })
    .optional();
}

const pageFields = {
  pageSize: z.number().int().positive().optional().describe("Maximum number of resources to return"),
  pageToken: z.string().min(1).optional().describe("Token from a previous page of results"),
};

const signalField = {
  signal: z
    .custom<AbortSignal>((value) => typeof value === "object" && value !== null && "aborted" in value, {
      message: "signal must be an AbortSignal",
    })
    .optional()
    .describe("Optional AbortSignal forwarded to the HTTP request"),
};

const resourceName = z
  .string()
  .min(1)
  .describe("Resource name, e.g. properties/1234/googleAdsLinks/5678");

const parentName = z.string().min(1).describe("Parent resource name, e.g. properties/1234");

const accountSummariesListSchema = z.object({ ...pageFields, ...signalField }).strict();

const accountsListSchema = z
  .object({
    ...pageFields,
    showDeleted: z.boolean().optional().describe("Include soft-deleted accounts"),
    ...signalField,
  })
  .strict();

const provisionTicketSchema = z
  .object({
    body: bodySchema<ProvisionAccountTicketRequest>("provisionAccountTicket request"),
    ...signalField,
  })
  .strict();

const searchChangeHistorySchema = z
  .object({
    account: z.string().min(1).describe("Account resource name, e.g. accounts/100"),
    body: bodySchema<SearchChangeHistoryEventsRequest>("searchChangeHistoryEvents request"),
    ...signalField,
  })
  .strict();

const propertiesListSchema = z
  .object({
    ...pageFields,
    filter: z.string().min(1).optional().describe("Filter expression, e.g. parent:accounts/123"),
    showDeleted: z.boolean().optional().describe("Include soft-deleted properties"),
    ...signalField,
  })
  .strict();

const propertyCreateSchema = z
  .object({ body: bodySchema<Property>("property"), ...signalField })
  .strict();

const runAccessReportSchema = z
  .object({
    entity: z.string().min(1).describe("Entity, e.g. properties/123 or accounts/1234"),
    body: bodySchema<RunAccessReportRequest>("runAccessReport request"),
    ...signalField,
  })
  .strict();

const acknowledgeSchema = z
  .object({
    property: z.string().min(1).describe("Property resource name, e.g. properties/123"),
    body: z
      .object({ acknowledgement: z.string().min(1) })
      .strict()
      .describe("Acknowledgement of the user data collection terms"),
    ...signalField,
  })
  .strict();

const nameSchema = z.object({ name: resourceName, ...signalField }).strict();

const patchAdsLinkSchema = z
  .object({
    name: resourceName,
    updateMask: z.string().min(1).optional().describe("Comma separated field names to update"),
    body: bodySchema<GoogleAdsLink>("googleAdsLink"),
    ...signalField,
  })
  .strict();

const archiveSchema = z
  .object({ name: resourceName, body: bodySchema<Json>("archive request"), ...signalField })
  .strict();

const parentListSchema = z.object({ parent: parentName, ...pageFields, ...signalField }).strict();

const parentCreateSchema = z
  .object({ parent: parentName, body: bodySchema<Json>("resource"), ...signalField })
  .strict();

const conversionEventCreateSchema = z
  .object({ parent: parentName, body: bodySchema<ConversionEvent>("conversionEvent"), ...signalField })
  .strict();

const customDimensionCreateSchema = z
  .object({ parent: parentName, body: bodySchema<CustomDimension>("customDimension"), ...signalField })
  .strict();

const customMetricCreateSchema = z
  .object({ parent: parentName, body: bodySchema<CustomMetric>("customMetric"), ...signalField })
  .strict();

const dataStreamCreateSchema = z
  .object({ parent: parentName, body: bodySchema<DataStream>("dataStream"), ...signalField })
  .strict();

const firebaseLinkCreateSchema = z
  .object({ parent: parentName, body: bodySchema<FirebaseLink>("firebaseLink"), ...signalField })
  .strict();

const googleAdsLinkCreateSchema = z
  .object({ parent: parentName, body: bodySchema<GoogleAdsLink>("googleAdsLink"), ...signalField })
  .strict();

const secretCreateSchema = z
  .object({
    parent: parentName,
    body: bodySchema<MeasurementProtocolSecret>("measurementProtocolSecret"),
    ...signalField,
  })
  .strict();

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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

interface ToolDef<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: Schema;
  readonly call: (client: OrchidClient, parsed: z.infer<Schema>) => Promise<unknown>;
}

function defineTool<Schema extends z.ZodTypeAny>(def: ToolDef<Schema>, client: OrchidClient): McpTool {
  return {
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.schema,
    handler: (input) => run(def.schema, input, (parsed) => def.call(client, parsed)),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool(
      {
        name: "list_account_summaries",
        description: "Returns summaries of all accounts accessible by the caller (GET /v1beta/accountSummaries).",
        method: "GET",
        path: "/v1beta/accountSummaries",
        operationId: "analyticsadmin.accountSummaries.list",
        schema: accountSummariesListSchema,
        call: (c, p) => c.listAccountSummaries(p),
      },
      client
    ),
    defineTool(
      {
        name: "list_accounts",
        description: "Returns all accounts accessible by the caller (GET /v1beta/accounts).",
        method: "GET",
        path: "/v1beta/accounts",
        operationId: "analyticsadmin.accounts.list",
        schema: accountsListSchema,
        call: (c, p) => c.listAccounts(p),
      },
      client
    ),
    defineTool(
      {
        name: "provision_account_ticket",
        description: "Requests a ticket for creating an account (POST /v1beta/accounts:provisionAccountTicket).",
        method: "POST",
        path: "/v1beta/accounts:provisionAccountTicket",
        operationId: "analyticsadmin.accounts.provisionAccountTicket",
        schema: provisionTicketSchema,
        call: (c, p) => c.provisionAccountTicket(p),
      },
      client
    ),
    defineTool(
      {
        name: "search_change_history_events",
        description:
          "Searches all changes to an account or its children with filters (POST /v1beta/{account}:searchChangeHistoryEvents).",
        method: "POST",
        path: "/v1beta/{account}:searchChangeHistoryEvents",
        operationId: "analyticsadmin.accounts.searchChangeHistoryEvents",
        schema: searchChangeHistorySchema,
        call: (c, p) => c.searchChangeHistoryEvents(p),
      },
      client
    ),
    defineTool(
      {
        name: "list_properties",
        description: "Returns child GA4 properties under a parent account (GET /v1beta/properties).",
        method: "GET",
        path: "/v1beta/properties",
        operationId: "analyticsadmin.properties.list",
        schema: propertiesListSchema,
        call: (c, p) => c.listProperties(p),
      },
      client
    ),
    defineTool(
      {
        name: "create_property",
        description: "Creates a GA4 property with the given attributes (POST /v1beta/properties).",
        method: "POST",
        path: "/v1beta/properties",
        operationId: "analyticsadmin.properties.create",
        schema: propertyCreateSchema,
        call: (c, p) => c.createProperty(p),
      },
      client
    ),
    defineTool(
      {
        name: "run_access_report",
        description: "Returns a customized report of data access records (POST /v1beta/{entity}:runAccessReport).",
        method: "POST",
        path: "/v1beta/{entity}:runAccessReport",
        operationId: "analyticsadmin.properties.runAccessReport",
        schema: runAccessReportSchema,
        call: (c, p) => c.runAccessReport(p),
      },
      client
    ),
    defineTool(
      {
        name: "delete_google_ads_link",
        description: "Deletes a GoogleAdsLink on a property (DELETE /v1beta/{name}).",
        method: "DELETE",
        path: "/v1beta/{name}",
        operationId: "analyticsadmin.properties.googleAdsLinks.delete",
        schema: nameSchema,
        call: (c, p) => c.deleteGoogleAdsLink(p),
      },
      client
    ),
    defineTool(
      {
        name: "get_measurement_protocol_secret",
        description: "Lookup for a single MeasurementProtocolSecret (GET /v1beta/{name}).",
        method: "GET",
        path: "/v1beta/{name}",
        operationId: "analyticsadmin.properties.dataStreams.measurementProtocolSecrets.get",
        schema: nameSchema,
        call: (c, p) => c.getMeasurementProtocolSecret(p),
      },
      client
    ),
    defineTool(
      {
        name: "patch_google_ads_link",
        description: "Updates a GoogleAdsLink on a property (PATCH /v1beta/{name}).",
        method: "PATCH",
        path: "/v1beta/{name}",
        operationId: "analyticsadmin.properties.googleAdsLinks.patch",
        schema: patchAdsLinkSchema,
        call: (c, p) => c.patchGoogleAdsLink(p),
      },
      client
    ),
    defineTool(
      {
        name: "archive_custom_metric",
        description: "Archives a CustomMetric on a property (POST /v1beta/{name}:archive).",
        method: "POST",
        path: "/v1beta/{name}:archive",
        operationId: "analyticsadmin.properties.customMetrics.archive",
        schema: archiveSchema,
        call: (c, p) => c.archiveCustomMetric(p),
      },
      client
    ),
    defineTool(
      {
        name: "list_conversion_events",
        description: "Lists conversion events in a property (GET /v1beta/{parent}/conversionEvents).",
        method: "GET",
        path: "/v1beta/{parent}/conversionEvents",
        operationId: "analyticsadmin.properties.conversionEvents.list",
        schema: parentListSchema,
        call: (c, p) => c.listConversionEvents(p),
      },
      client
    ),
    defineTool(
      {
        name: "create_conversion_event",
        description: "Creates a conversion event (POST /v1beta/{parent}/conversionEvents).",
        method: "POST",
        path: "/v1beta/{parent}/conversionEvents",
        operationId: "analyticsadmin.properties.conversionEvents.create",
        schema: conversionEventCreateSchema,
        call: (c, p) => c.createConversionEvent(p),
      },
      client
    ),
    defineTool(
      {
        name: "list_custom_dimensions",
        description: "Lists CustomDimensions on a property (GET /v1beta/{parent}/customDimensions).",
        method: "GET",
        path: "/v1beta/{parent}/customDimensions",
        operationId: "analyticsadmin.properties.customDimensions.list",
        schema: parentListSchema,
        call: (c, p) => c.listCustomDimensions(p),
      },
      client
    ),
    defineTool(
      {
        name: "create_custom_dimension",
        description: "Creates a CustomDimension (POST /v1beta/{parent}/customDimensions).",
        method: "POST",
        path: "/v1beta/{parent}/customDimensions",
        operationId: "analyticsadmin.properties.customDimensions.create",
        schema: customDimensionCreateSchema,
        call: (c, p) => c.createCustomDimension(p),
      },
      client
    ),
    defineTool(
      {
        name: "list_custom_metrics",
        description: "Lists CustomMetrics on a property (GET /v1beta/{parent}/customMetrics).",
        method: "GET",
        path: "/v1beta/{parent}/customMetrics",
        operationId: "analyticsadmin.properties.customMetrics.list",
        schema: parentListSchema,
        call: (c, p) => c.listCustomMetrics(p),
      },
      client
    ),
    defineTool(
      {
        name: "create_custom_metric",
        description: "Creates a CustomMetric (POST /v1beta/{parent}/customMetrics).",
        method: "POST",
        path: "/v1beta/{parent}/customMetrics",
        operationId: "analyticsadmin.properties.customMetrics.create",
        schema: customMetricCreateSchema,
        call: (c, p) => c.createCustomMetric(p),
      },
      client
    ),
    defineTool(
      {
        name: "list_data_streams",
        description: "Lists DataStreams on a property (GET /v1beta/{parent}/dataStreams).",
        method: "GET",
        path: "/v1beta/{parent}/dataStreams",
        operationId: "analyticsadmin.properties.dataStreams.list",
        schema: parentListSchema,
        call: (c, p) => c.listDataStreams(p),
      },
      client
    ),
    defineTool(
      {
        name: "create_data_stream",
        description: "Creates a DataStream (POST /v1beta/{parent}/dataStreams).",
        method: "POST",
        path: "/v1beta/{parent}/dataStreams",
        operationId: "analyticsadmin.properties.dataStreams.create",
        schema: dataStreamCreateSchema,
        call: (c, p) => c.createDataStream(p),
      },
      client
    ),
    defineTool(
      {
        name: "list_firebase_links",
        description: "Lists FirebaseLinks on a property (GET /v1beta/{parent}/firebaseLinks).",
        method: "GET",
        path: "/v1beta/{parent}/firebaseLinks",
        operationId: "analyticsadmin.properties.firebaseLinks.list",
        schema: parentListSchema,
        call: (c, p) => c.listFirebaseLinks(p),
      },
      client
    ),
    defineTool(
      {
        name: "create_firebase_link",
        description: "Creates a FirebaseLink (POST /v1beta/{parent}/firebaseLinks).",
        method: "POST",
        path: "/v1beta/{parent}/firebaseLinks",
        operationId: "analyticsadmin.properties.firebaseLinks.create",
        schema: firebaseLinkCreateSchema,
        call: (c, p) => c.createFirebaseLink(p),
      },
      client
    ),
    defineTool(
      {
        name: "list_google_ads_links",
        description: "Lists GoogleAdsLinks on a property (GET /v1beta/{parent}/googleAdsLinks).",
        method: "GET",
        path: "/v1beta/{parent}/googleAdsLinks",
        operationId: "analyticsadmin.properties.googleAdsLinks.list",
        schema: parentListSchema,
        call: (c, p) => c.listGoogleAdsLinks(p),
      },
      client
    ),
    defineTool(
      {
        name: "create_google_ads_link",
        description: "Creates a GoogleAdsLink (POST /v1beta/{parent}/googleAdsLinks).",
        method: "POST",
        path: "/v1beta/{parent}/googleAdsLinks",
        operationId: "analyticsadmin.properties.googleAdsLinks.create",
        schema: googleAdsLinkCreateSchema,
        call: (c, p) => c.createGoogleAdsLink(p),
      },
      client
    ),
    defineTool(
      {
        name: "list_measurement_protocol_secrets",
        description:
          "Returns child MeasurementProtocolSecrets under a parent stream (GET /v1beta/{parent}/measurementProtocolSecrets).",
        method: "GET",
        path: "/v1beta/{parent}/measurementProtocolSecrets",
        operationId: "analyticsadmin.properties.dataStreams.measurementProtocolSecrets.list",
        schema: parentListSchema,
        call: (c, p) => c.listMeasurementProtocolSecrets(p),
      },
      client
    ),
    defineTool(
      {
        name: "create_measurement_protocol_secret",
        description:
          "Creates a measurement protocol secret (POST /v1beta/{parent}/measurementProtocolSecrets).",
        method: "POST",
        path: "/v1beta/{parent}/measurementProtocolSecrets",
        operationId: "analyticsadmin.properties.dataStreams.measurementProtocolSecrets.create",
        schema: secretCreateSchema,
        call: (c, p) => c.createMeasurementProtocolSecret(p),
      },
      client
    ),
    defineTool(
      {
        name: "acknowledge_user_data_collection",
        description:
          "Acknowledges the terms of user data collection for a property (POST /v1beta/{property}:acknowledgeUserDataCollection).",
        method: "POST",
        path: "/v1beta/{property}:acknowledgeUserDataCollection",
        operationId: "analyticsadmin.properties.acknowledgeUserDataCollection",
        schema: acknowledgeSchema,
        call: (c, p) => c.acknowledgeUserDataCollection(p),
      },
      client
    ),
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

export type { ClientOptions, Json };
