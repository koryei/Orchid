import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type EventDetailSettings,
  type JsonObject,
  type MarketingEventCreateRequestParams,
  type MarketingEventEmailSubscriber,
  type MarketingEventExternalUniqueIdentifier,
  type MarketingEventSubscriber,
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

/** Semantic MCP server exposing every operation of the HubSpot Marketing Events API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-hubapi.com-marketing-v3-openapi";
const SERVER_VERSION = "3.0.0";

const externalEventId = z.string().min(1).describe("The id of the marketing event in the external event application");
const subscriberState = z
  .string()
  .min(1)
  .describe("The subscriber state for the contacts, e.g. 'register', 'attend' or 'cancel'");
const externalAccountId = z
  .string()
  .min(1)
  .describe("The account id associated with the marketing event in the external event application");
const appId = z.number().int().describe("The id of the HubSpot application");

const stringMap = z.record(z.string(), z.string());

const propertyValue = z
  .object({
    name: z.string(),
    value: z.string(),
    source: z.string().optional(),
    sourceId: z.string().optional(),
    sourceLabel: z.string().optional(),
    sourceMetadata: z.string().optional(),
    sourceVid: z.array(z.number().int()).optional(),
    timestamp: z.number().int().optional(),
    persistenceTimestamp: z.number().int().optional(),
    requestId: z.string().optional(),
    selectedByUser: z.boolean().optional(),
    selectedByUserTimestamp: z.number().int().optional(),
    updatedByUserId: z.number().int().optional(),
    isLargeValue: z.boolean().optional(),
    useTimestampAsPersistenceTimestamp: z.boolean().optional(),
  })
  .strict();

const eventCreateParams = z
  .object({
    eventName: z.string().describe("The name of the marketing event"),
    eventOrganizer: z.string().describe("The name of the organizer of the marketing event"),
    externalAccountId,
    externalEventId,
    eventDescription: z.string().optional(),
    eventType: z.string().optional(),
    eventUrl: z.string().optional(),
    eventCancelled: z.boolean().optional(),
    startDateTime: z.string().optional(),
    endDateTime: z.string().optional(),
    customProperties: z.array(propertyValue).optional(),
  })
  .strict();

const eventUpdateParams = z
  .object({
    eventName: z.string().optional(),
    eventOrganizer: z.string().optional(),
    eventDescription: z.string().optional(),
    eventType: z.string().optional(),
    eventUrl: z.string().optional(),
    eventCancelled: z.boolean().optional(),
    startDateTime: z.string().optional(),
    endDateTime: z.string().optional(),
    customProperties: z.array(propertyValue).optional(),
  })
  .strict();

const subscriber = z
  .object({
    interactionDateTime: z.number().int().describe("The date and time at which the contact subscribed to the event"),
    vid: z.number().int().optional(),
    properties: stringMap.optional(),
  })
  .strict();

const emailSubscriber = z
  .object({
    email: z.string().describe("The email address of the contact in HubSpot to associate with the event"),
    interactionDateTime: z.number().int(),
    contactProperties: stringMap.optional(),
    properties: stringMap.optional(),
  })
  .strict();

const uniqueIdentifier = z
  .object({ appId, externalAccountId, externalEventId })
  .strict();

const subscriberChangeSchema = z
  .object({
    externalEventId,
    subscriberState,
    externalAccountId: externalAccountId.optional(),
    inputs: z.array(subscriber).min(1).describe("The HubSpot contacts to subscribe to the marketing event"),
  })
  .strict();

const emailSubscriberChangeSchema = z
  .object({
    externalEventId,
    subscriberState,
    externalAccountId: externalAccountId.optional(),
    inputs: z.array(emailSubscriber).min(1),
  })
  .strict();

const eventIdSchema = z.object({ externalEventId, externalAccountId }).strict();
const eventIdOnlySchema = z.object({ externalEventId }).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "204 No Content" }] };
  }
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
  return [
    {
      name: "record_attendance",
      description:
        "Record a subscription state between multiple HubSpot contacts and a marketing event, using HubSpot contact ids. POST /marketing/v3/marketing-events/attendance/{externalEventId}/{subscriberState}/create",
      method: "POST",
      path: "/marketing/v3/marketing-events/attendance/{externalEventId}/{subscriberState}/create",
      operationId:
        "post-/marketing/v3/marketing-events/attendance/{externalEventId}/{subscriberState}/create_create",
      inputSchema: subscriberChangeSchema,
      handler: (input) =>
        run(subscriberChangeSchema, input, (parsed) =>
          client.recordAttendance(
            {
              externalEventId: parsed.externalEventId,
              subscriberState: parsed.subscriberState,
              externalAccountId: parsed.externalAccountId,
            },
            { inputs: parsed.inputs as readonly MarketingEventSubscriber[] }
          )
        ),
    },
    {
      name: "record_attendance_by_email",
      description:
        "Record a subscription state between multiple HubSpot contacts and a marketing event, using contact email addresses. POST /marketing/v3/marketing-events/attendance/{externalEventId}/{subscriberState}/email-create",
      method: "POST",
      path: "/marketing/v3/marketing-events/attendance/{externalEventId}/{subscriberState}/email-create",
      operationId:
        "post-/marketing/v3/marketing-events/attendance/{externalEventId}/{subscriberState}/email-create_createByEmail",
      inputSchema: emailSubscriberChangeSchema,
      handler: (input) =>
        run(emailSubscriberChangeSchema, input, (parsed) =>
          client.recordAttendanceByEmail(
            {
              externalEventId: parsed.externalEventId,
              subscriberState: parsed.subscriberState,
              externalAccountId: parsed.externalAccountId,
            },
            { inputs: parsed.inputs as readonly MarketingEventEmailSubscriber[] }
          )
        ),
    },
    {
      name: "create_event",
      description: "Create a new marketing event in HubSpot. POST /marketing/v3/marketing-events/events",
      method: "POST",
      path: "/marketing/v3/marketing-events/events",
      operationId: "post-/marketing/v3/marketing-events/events_create",
      inputSchema: eventCreateParams,
      handler: (input) =>
        run(eventCreateParams, input, (parsed): Promise<JsonObject> =>
          client.createEvent(parsed as MarketingEventCreateRequestParams)
        ),
    },
    {
      name: "delete_events_batch",
      description:
        "Bulk delete a number of marketing events in HubSpot. POST /marketing/v3/marketing-events/events/delete",
      method: "POST",
      path: "/marketing/v3/marketing-events/events/delete",
      operationId: "post-/marketing/v3/marketing-events/events/delete_archive",
      inputSchema: z.object({ inputs: z.array(uniqueIdentifier).min(1) }).strict(),
      handler: (input) =>
        run(
          z.object({ inputs: z.array(uniqueIdentifier).min(1) }).strict(),
          input,
          async (parsed): Promise<void> =>
            client.deleteEventsBatch({
              inputs: parsed.inputs as readonly MarketingEventExternalUniqueIdentifier[],
            })
        ),
    },
    {
      name: "search_events",
      description:
        "Search for marketing events that have an event id that starts with the query string. GET /marketing/v3/marketing-events/events/search",
      method: "GET",
      path: "/marketing/v3/marketing-events/events/search",
      operationId: "get-/marketing/v3/marketing-events/events/search_doSearch",
      inputSchema: z.object({ q: z.string().min(1).describe("The id prefix to search for") }).strict(),
      handler: (input) =>
        run(
          z.object({ q: z.string().min(1) }).strict(),
          input,
          (parsed) => client.searchEvents({ q: parsed.q })
        ),
    },
    {
      name: "upsert_events",
      description:
        "Create or update multiple marketing events. POST /marketing/v3/marketing-events/events/upsert",
      method: "POST",
      path: "/marketing/v3/marketing-events/events/upsert",
      operationId: "post-/marketing/v3/marketing-events/events/upsert_doUpsert",
      inputSchema: z.object({ inputs: z.array(eventCreateParams).min(1) }).strict(),
      handler: (input) =>
        run(
          z.object({ inputs: z.array(eventCreateParams).min(1) }).strict(),
          input,
          (parsed): Promise<JsonObject> =>
            client.upsertEvents({
              inputs: parsed.inputs as readonly MarketingEventCreateRequestParams[],
            })
        ),
    },
    {
      name: "delete_event",
      description:
        "Delete an existing marketing event with the specified id. DELETE /marketing/v3/marketing-events/events/{externalEventId}",
      method: "DELETE",
      path: "/marketing/v3/marketing-events/events/{externalEventId}",
      operationId: "delete-/marketing/v3/marketing-events/events/{externalEventId}_archive",
      inputSchema: eventIdSchema,
      handler: (input) =>
        run(eventIdSchema, input, async (parsed): Promise<void> =>
          client.deleteEvent({
            externalEventId: parsed.externalEventId,
            externalAccountId: parsed.externalAccountId,
          })
        ),
    },
    {
      name: "get_event",
      description:
        "Return the details of the marketing event with the specified id. GET /marketing/v3/marketing-events/events/{externalEventId}",
      method: "GET",
      path: "/marketing/v3/marketing-events/events/{externalEventId}",
      operationId: "get-/marketing/v3/marketing-events/events/{externalEventId}_getById",
      inputSchema: eventIdSchema,
      handler: (input) =>
        run(eventIdSchema, input, (parsed) =>
          client.getEvent({
            externalEventId: parsed.externalEventId,
            externalAccountId: parsed.externalAccountId,
          })
        ),
    },
    {
      name: "update_event",
      description:
        "Update an existing marketing event with the specified id. PATCH /marketing/v3/marketing-events/events/{externalEventId}",
      method: "PATCH",
      path: "/marketing/v3/marketing-events/events/{externalEventId}",
      operationId: "patch-/marketing/v3/marketing-events/events/{externalEventId}_update",
      inputSchema: z
        .object({ externalEventId, externalAccountId, event: eventUpdateParams })
        .strict(),
      handler: (input) =>
        run(
          z.object({ externalEventId, externalAccountId, event: eventUpdateParams }).strict(),
          input,
          (parsed) =>
            client.updateEvent(
              {
                externalEventId: parsed.externalEventId,
                externalAccountId: parsed.externalAccountId,
              },
              parsed.event
            )
        ),
    },
    {
      name: "replace_event",
      description:
        "Upsert a marketing event; updates it when the id exists, otherwise creates it. PUT /marketing/v3/marketing-events/events/{externalEventId}",
      method: "PUT",
      path: "/marketing/v3/marketing-events/events/{externalEventId}",
      operationId: "put-/marketing/v3/marketing-events/events/{externalEventId}_replace",
      inputSchema: z.object({ externalEventId, event: eventCreateParams }).strict(),
      handler: (input) =>
        run(
          z.object({ externalEventId, event: eventCreateParams }).strict(),
          input,
          (parsed) =>
            client.replaceEvent(
              { externalEventId: parsed.externalEventId },
              parsed.event as MarketingEventCreateRequestParams
            )
        ),
    },
    {
      name: "cancel_event",
      description:
        "Mark a marketing event as cancelled. POST /marketing/v3/marketing-events/events/{externalEventId}/cancel",
      method: "POST",
      path: "/marketing/v3/marketing-events/events/{externalEventId}/cancel",
      operationId: "post-/marketing/v3/marketing-events/events/{externalEventId}/cancel_doCancel",
      inputSchema: eventIdSchema,
      handler: (input) =>
        run(eventIdSchema, input, (parsed) =>
          client.cancelEvent({
            externalEventId: parsed.externalEventId,
            externalAccountId: parsed.externalAccountId,
          })
        ),
    },
    {
      name: "complete_event",
      description:
        "Complete a marketing event with its start and end date times. POST /marketing/v3/marketing-events/events/{externalEventId}/complete",
      method: "POST",
      path: "/marketing/v3/marketing-events/events/{externalEventId}/complete",
      operationId: "post-/marketing/v3/marketing-events/events/{externalEventId}/complete_complete",
      inputSchema: z
        .object({
          externalEventId,
          externalAccountId,
          startDateTime: z.string(),
          endDateTime: z.string(),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              externalEventId,
              externalAccountId,
              startDateTime: z.string(),
              endDateTime: z.string(),
            })
            .strict(),
          input,
          (parsed) =>
            client.completeEvent(
              {
                externalEventId: parsed.externalEventId,
                externalAccountId: parsed.externalAccountId,
              },
              { startDateTime: parsed.startDateTime, endDateTime: parsed.endDateTime }
            )
        ),
    },
    {
      name: "upsert_email_subscriber",
      description:
        "Record a subscription state between contacts and a marketing event using contact email addresses; contacts must already exist. POST /marketing/v3/marketing-events/events/{externalEventId}/{subscriberState}/email-upsert",
      method: "POST",
      path: "/marketing/v3/marketing-events/events/{externalEventId}/{subscriberState}/email-upsert",
      operationId:
        "post-/marketing/v3/marketing-events/events/{externalEventId}/{subscriberState}/email-upsert_doEmailUpsertById",
      inputSchema: emailSubscriberChangeSchema.extend({ externalAccountId }).strict(),
      handler: (input) =>
        run(
          emailSubscriberChangeSchema.extend({ externalAccountId }).strict(),
          input,
          async (parsed): Promise<void> =>
            client.upsertEmailSubscriber(
              {
                externalEventId: parsed.externalEventId,
                subscriberState: parsed.subscriberState,
                externalAccountId: parsed.externalAccountId,
              },
              { inputs: parsed.inputs as readonly MarketingEventEmailSubscriber[] }
            )
        ),
    },
    {
      name: "upsert_subscriber",
      description:
        "Record a subscription state between contacts and a marketing event using HubSpot contact ids; contacts must already exist. POST /marketing/v3/marketing-events/events/{externalEventId}/{subscriberState}/upsert",
      method: "POST",
      path: "/marketing/v3/marketing-events/events/{externalEventId}/{subscriberState}/upsert",
      operationId: "post-/marketing/v3/marketing-events/events/{externalEventId}/{subscriberState}/upsert_doUpsertById",
      inputSchema: subscriberChangeSchema.extend({ externalAccountId }).strict(),
      handler: (input) =>
        run(
          subscriberChangeSchema.extend({ externalAccountId }).strict(),
          input,
          async (parsed): Promise<void> =>
            client.upsertSubscriber(
              {
                externalEventId: parsed.externalEventId,
                subscriberState: parsed.subscriberState,
                externalAccountId: parsed.externalAccountId,
              },
              { inputs: parsed.inputs as readonly MarketingEventSubscriber[] }
            )
        ),
    },
    {
      name: "get_settings",
      description:
        "Retrieve the current marketing event settings for the application. GET /marketing/v3/marketing-events/{appId}/settings",
      method: "GET",
      path: "/marketing/v3/marketing-events/{appId}/settings",
      operationId: "get-/marketing/v3/marketing-events/{appId}/settings_getAll",
      inputSchema: z.object({ appId }).strict(),
      handler: (input) =>
        run(z.object({ appId }).strict(), input, (parsed): Promise<EventDetailSettings> =>
          client.getSettings({ appId: parsed.appId })
        ),
    },
    {
      name: "update_settings",
      description:
        "Create or update the current marketing event settings for the application. POST /marketing/v3/marketing-events/{appId}/settings",
      method: "POST",
      path: "/marketing/v3/marketing-events/{appId}/settings",
      operationId: "post-/marketing/v3/marketing-events/{appId}/settings_create",
      inputSchema: z.object({ appId, eventDetailsUrl: z.string() }).strict(),
      handler: (input) =>
        run(
          z.object({ appId, eventDetailsUrl: z.string() }).strict(),
          input,
          (parsed): Promise<EventDetailSettings> =>
            client.updateSettings({ appId: parsed.appId }, { eventDetailsUrl: parsed.eventDetailsUrl })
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
