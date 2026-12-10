import { z } from "zod";
import { ApiError, EventsClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Twilio Events API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-twilio.com-twilio_events_v1-1.55.0-openapi";
const SERVER_VERSION = "0.0.1";

const pageShape = {
  PageSize: z.number().int().min(1).max(1000).optional().describe("Resources per list page (max 1000)"),
  Page: z.number().int().min(0).optional().describe("Page index, used for client state only"),
  PageToken: z.string().min(1).optional().describe("Opaque page token provided by the API"),
};

const sidSchema = z
  .string()
  .length(34)
  .regex(/^DG[0-9a-fA-F]{32}$/)
  .describe("34 character Sink SID, e.g. DG0123456789abcdef0123456789abcdef");

const subscriptionSidSchema = z
  .string()
  .length(34)
  .regex(/^DF[0-9a-fA-F]{32}$/)
  .describe("34 character Subscription SID, e.g. DF0123456789abcdef0123456789abcdef");

const schemaIdSchema = z.string().min(1).describe("Unique identifier shared by all versions of a schema");

const eventTypeSchema = z.string().min(1).describe("Event type name, e.g. com.twilio.sink.test");

const fetchSchemaSchema = z.object({ Id: schemaIdSchema }).strict();

const listSchemaVersionsSchema = z
  .object({ Id: schemaIdSchema, ...pageShape })
  .strict();

const fetchSchemaVersionSchema = z
  .object({
    Id: schemaIdSchema,
    SchemaVersion: z.number().int().describe("Version number of the schema"),
  })
  .strict();

const listSinksSchema = z
  .object({
    InUse: z.boolean().optional().describe("Filter sinks used or not used by a subscription"),
    Status: z
      .string()
      .min(1)
      .optional()
      .describe("Filter by status: initialized, validating, active or failed"),
    ...pageShape,
  })
  .strict();

const createSinkSchema = z
  .object({
    Description: z.string().describe("Human readable description for the Sink (no PII)"),
    SinkConfiguration: z
      .union([z.string(), z.record(z.string(), z.unknown())])
      .describe("Connection information for the Sink, encoded as JSON"),
    SinkType: z.enum(["kinesis", "webhook", "segment"]).describe("Sink type"),
  })
  .strict();

const sinkSidSchema = z.object({ Sid: sidSchema }).strict();

const updateSinkSchema = z
  .object({ Sid: sidSchema, Description: z.string().describe("Human readable description for the Sink (no PII)") })
  .strict();

const createSinkValidateSchema = z
  .object({
    Sid: sidSchema,
    TestId: z.string().min(1).describe("34 character SID of the test event being validated"),
  })
  .strict();

const listSubscriptionsSchema = z
  .object({ SinkSid: z.string().length(34).optional().describe("Filter subscriptions by Sink SID"), ...pageShape })
  .strict();

const createSubscriptionSchema = z
  .object({
    Description: z.string().describe("Human readable description for the Subscription (no PII)"),
    SinkSid: z.string().length(34).describe("SID of the active Sink that receives the events"),
    Types: z
      .array(z.union([z.string(), z.record(z.string(), z.unknown())]))
      .describe("Array of objects containing the subscribed Event Types"),
  })
  .strict();

const updateSubscriptionSchema = z
  .object({
    Sid: subscriptionSidSchema,
    Description: z.string().optional().describe("Human readable description for the Subscription"),
    SinkSid: z.string().length(34).optional().describe("SID of the active Sink that receives the events"),
  })
  .strict();

const listSubscribedEventsSchema = z.object({ SubscriptionSid: subscriptionSidSchema, ...pageShape }).strict();

const createSubscribedEventSchema = z
  .object({
    SubscriptionSid: subscriptionSidSchema,
    Type: eventTypeSchema,
    SchemaVersion: z.number().int().optional().describe("Schema version the Subscription should use"),
  })
  .strict();

const subscribedEventSchema = z
  .object({ SubscriptionSid: subscriptionSidSchema, Type: eventTypeSchema })
  .strict();

const updateSubscribedEventSchema = z
  .object({
    SubscriptionSid: subscriptionSidSchema,
    Type: eventTypeSchema,
    SchemaVersion: z.number().int().optional().describe("Schema version the Subscription should use"),
  })
  .strict();

const listEventTypesSchema = z
  .object({ SchemaId: schemaIdSchema.optional(), ...pageShape })
  .strict();

const fetchEventTypeSchema = z.object({ Type: eventTypeSchema }).strict();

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
export function createMcpTools(client: EventsClient): readonly McpTool[] {
  const pageParams = <Input extends { PageSize?: number; Page?: number; PageToken?: string }>(parsed: Input) => ({
    PageSize: parsed.PageSize,
    Page: parsed.Page,
    PageToken: parsed.PageToken,
  });

  return [
    {
      name: "fetch_schema",
      description: "Fetch a specific schema with its nested versions from GET /v1/Schemas/{Id}.",
      method: "GET",
      path: "/v1/Schemas/{Id}",
      operationId: "FetchSchema",
      inputSchema: fetchSchemaSchema,
      handler: (input) => run(fetchSchemaSchema, input, (parsed) => client.fetchSchema(parsed.Id)),
    },
    {
      name: "list_schema_versions",
      description: "Retrieve a paginated list of versions of a schema from GET /v1/Schemas/{Id}/Versions.",
      method: "GET",
      path: "/v1/Schemas/{Id}/Versions",
      operationId: "ListSchemaVersion",
      inputSchema: listSchemaVersionsSchema,
      handler: (input) =>
        run(listSchemaVersionsSchema, input, (parsed) => client.listSchemaVersions(parsed.Id, pageParams(parsed))),
    },
    {
      name: "fetch_schema_version",
      description: "Fetch a specific schema and version from GET /v1/Schemas/{Id}/Versions/{SchemaVersion}.",
      method: "GET",
      path: "/v1/Schemas/{Id}/Versions/{SchemaVersion}",
      operationId: "FetchSchemaVersion",
      inputSchema: fetchSchemaVersionSchema,
      handler: (input) =>
        run(fetchSchemaVersionSchema, input, (parsed) => client.fetchSchemaVersion(parsed.Id, parsed.SchemaVersion)),
    },
    {
      name: "list_sinks",
      description: "Retrieve a paginated list of Sinks belonging to the account from GET /v1/Sinks.",
      method: "GET",
      path: "/v1/Sinks",
      operationId: "ListSink",
      inputSchema: listSinksSchema,
      handler: (input) =>
        run(listSinksSchema, input, (parsed) =>
          client.listSinks({ InUse: parsed.InUse, Status: parsed.Status, ...pageParams(parsed) })
        ),
    },
    {
      name: "create_sink",
      description: "Create a new Sink with POST /v1/Sinks.",
      method: "POST",
      path: "/v1/Sinks",
      operationId: "CreateSink",
      inputSchema: createSinkSchema,
      handler: (input) =>
        run(createSinkSchema, input, (parsed) =>
          client.createSink({
            Description: parsed.Description,
            SinkConfiguration: parsed.SinkConfiguration,
            SinkType: parsed.SinkType,
          })
        ),
    },
    {
      name: "delete_sink",
      description: "Delete a specific Sink with DELETE /v1/Sinks/{Sid}.",
      method: "DELETE",
      path: "/v1/Sinks/{Sid}",
      operationId: "DeleteSink",
      inputSchema: sinkSidSchema,
      handler: (input) => run(sinkSidSchema, input, (parsed) => client.deleteSink(parsed.Sid)),
    },
    {
      name: "fetch_sink",
      description: "Fetch a specific Sink from GET /v1/Sinks/{Sid}.",
      method: "GET",
      path: "/v1/Sinks/{Sid}",
      operationId: "FetchSink",
      inputSchema: sinkSidSchema,
      handler: (input) => run(sinkSidSchema, input, (parsed) => client.fetchSink(parsed.Sid)),
    },
    {
      name: "update_sink",
      description: "Update a specific Sink with POST /v1/Sinks/{Sid}.",
      method: "POST",
      path: "/v1/Sinks/{Sid}",
      operationId: "UpdateSink",
      inputSchema: updateSinkSchema,
      handler: (input) =>
        run(updateSinkSchema, input, (parsed) =>
          client.updateSink(parsed.Sid, { Description: parsed.Description })
        ),
    },
    {
      name: "create_sink_test",
      description: "Create a new Sink Test Event for the given Sink with POST /v1/Sinks/{Sid}/Test.",
      method: "POST",
      path: "/v1/Sinks/{Sid}/Test",
      operationId: "CreateSinkTest",
      inputSchema: sinkSidSchema,
      handler: (input) => run(sinkSidSchema, input, (parsed) => client.createSinkTest(parsed.Sid)),
    },
    {
      name: "create_sink_validate",
      description: "Validate that a test event for a Sink was received with POST /v1/Sinks/{Sid}/Validate.",
      method: "POST",
      path: "/v1/Sinks/{Sid}/Validate",
      operationId: "CreateSinkValidate",
      inputSchema: createSinkValidateSchema,
      handler: (input) =>
        run(createSinkValidateSchema, input, (parsed) =>
          client.createSinkValidate(parsed.Sid, { TestId: parsed.TestId })
        ),
    },
    {
      name: "list_subscriptions",
      description: "Retrieve a paginated list of Subscriptions belonging to the account from GET /v1/Subscriptions.",
      method: "GET",
      path: "/v1/Subscriptions",
      operationId: "ListSubscription",
      inputSchema: listSubscriptionsSchema,
      handler: (input) =>
        run(listSubscriptionsSchema, input, (parsed) =>
          client.listSubscriptions({ SinkSid: parsed.SinkSid, ...pageParams(parsed) })
        ),
    },
    {
      name: "create_subscription",
      description: "Create a new Subscription with POST /v1/Subscriptions.",
      method: "POST",
      path: "/v1/Subscriptions",
      operationId: "CreateSubscription",
      inputSchema: createSubscriptionSchema,
      handler: (input) =>
        run(createSubscriptionSchema, input, (parsed) =>
          client.createSubscription({
            Description: parsed.Description,
            SinkSid: parsed.SinkSid,
            Types: parsed.Types,
          })
        ),
    },
    {
      name: "delete_subscription",
      description: "Delete a specific Subscription with DELETE /v1/Subscriptions/{Sid}.",
      method: "DELETE",
      path: "/v1/Subscriptions/{Sid}",
      operationId: "DeleteSubscription",
      inputSchema: z.object({ Sid: subscriptionSidSchema }).strict(),
      handler: (input) =>
        run(z.object({ Sid: subscriptionSidSchema }).strict(), input, (parsed) =>
          client.deleteSubscription(parsed.Sid)
        ),
    },
    {
      name: "fetch_subscription",
      description: "Fetch a specific Subscription from GET /v1/Subscriptions/{Sid}.",
      method: "GET",
      path: "/v1/Subscriptions/{Sid}",
      operationId: "FetchSubscription",
      inputSchema: z.object({ Sid: subscriptionSidSchema }).strict(),
      handler: (input) =>
        run(z.object({ Sid: subscriptionSidSchema }).strict(), input, (parsed) =>
          client.fetchSubscription(parsed.Sid)
        ),
    },
    {
      name: "update_subscription",
      description: "Update a Subscription with POST /v1/Subscriptions/{Sid}.",
      method: "POST",
      path: "/v1/Subscriptions/{Sid}",
      operationId: "UpdateSubscription",
      inputSchema: updateSubscriptionSchema,
      handler: (input) =>
        run(updateSubscriptionSchema, input, (parsed) =>
          client.updateSubscription(parsed.Sid, { Description: parsed.Description, SinkSid: parsed.SinkSid })
        ),
    },
    {
      name: "list_subscribed_events",
      description:
        "Retrieve all Subscribed Event types for a Subscription from GET /v1/Subscriptions/{SubscriptionSid}/SubscribedEvents.",
      method: "GET",
      path: "/v1/Subscriptions/{SubscriptionSid}/SubscribedEvents",
      operationId: "ListSubscribedEvent",
      inputSchema: listSubscribedEventsSchema,
      handler: (input) =>
        run(listSubscribedEventsSchema, input, (parsed) =>
          client.listSubscribedEvents(parsed.SubscriptionSid, pageParams(parsed))
        ),
    },
    {
      name: "create_subscribed_event",
      description:
        "Add an event type to a Subscription with POST /v1/Subscriptions/{SubscriptionSid}/SubscribedEvents.",
      method: "POST",
      path: "/v1/Subscriptions/{SubscriptionSid}/SubscribedEvents",
      operationId: "CreateSubscribedEvent",
      inputSchema: createSubscribedEventSchema,
      handler: (input) =>
        run(createSubscribedEventSchema, input, (parsed) =>
          client.createSubscribedEvent(parsed.SubscriptionSid, {
            Type: parsed.Type,
            SchemaVersion: parsed.SchemaVersion,
          })
        ),
    },
    {
      name: "delete_subscribed_event",
      description:
        "Remove an event type from a Subscription with DELETE /v1/Subscriptions/{SubscriptionSid}/SubscribedEvents/{Type}.",
      method: "DELETE",
      path: "/v1/Subscriptions/{SubscriptionSid}/SubscribedEvents/{Type}",
      operationId: "DeleteSubscribedEvent",
      inputSchema: subscribedEventSchema,
      handler: (input) =>
        run(subscribedEventSchema, input, (parsed) =>
          client.deleteSubscribedEvent(parsed.SubscriptionSid, parsed.Type)
        ),
    },
    {
      name: "fetch_subscribed_event",
      description:
        "Read an Event for a Subscription from GET /v1/Subscriptions/{SubscriptionSid}/SubscribedEvents/{Type}.",
      method: "GET",
      path: "/v1/Subscriptions/{SubscriptionSid}/SubscribedEvents/{Type}",
      operationId: "FetchSubscribedEvent",
      inputSchema: subscribedEventSchema,
      handler: (input) =>
        run(subscribedEventSchema, input, (parsed) =>
          client.fetchSubscribedEvent(parsed.SubscriptionSid, parsed.Type)
        ),
    },
    {
      name: "update_subscribed_event",
      description:
        "Update an Event for a Subscription with POST /v1/Subscriptions/{SubscriptionSid}/SubscribedEvents/{Type}.",
      method: "POST",
      path: "/v1/Subscriptions/{SubscriptionSid}/SubscribedEvents/{Type}",
      operationId: "UpdateSubscribedEvent",
      inputSchema: updateSubscribedEventSchema,
      handler: (input) =>
        run(updateSubscribedEventSchema, input, (parsed) =>
          client.updateSubscribedEvent(parsed.SubscriptionSid, parsed.Type, {
            SchemaVersion: parsed.SchemaVersion,
          })
        ),
    },
    {
      name: "list_event_types",
      description: "Retrieve a paginated list of all available Event Types from GET /v1/Types.",
      method: "GET",
      path: "/v1/Types",
      operationId: "ListEventType",
      inputSchema: listEventTypesSchema,
      handler: (input) =>
        run(listEventTypesSchema, input, (parsed) =>
          client.listEventTypes({ SchemaId: parsed.SchemaId, ...pageParams(parsed) })
        ),
    },
    {
      name: "fetch_event_type",
      description: "Fetch a specific Event Type from GET /v1/Types/{Type}.",
      method: "GET",
      path: "/v1/Types/{Type}",
      operationId: "FetchEventType",
      inputSchema: fetchEventTypeSchema,
      handler: (input) => run(fetchEventTypeSchema, input, (parsed) => client.fetchEventType(parsed.Type)),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: EventsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new EventsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new EventsClient());

export type { ClientOptions };
