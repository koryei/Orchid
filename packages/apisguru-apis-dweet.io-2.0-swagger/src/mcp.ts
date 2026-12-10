import { z } from "zod";
import { ApiError, OrchidClient, type DweetResponse, type JsonValue } from "./client";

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

/** Semantic MCP server exposing every operation of the dweet.io API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-dweet.io-2.0-swagger";
const SERVER_VERSION = "2.0.0";

const thingSchema = z
  .string()
  .min(1)
  .max(200)
  .describe("Unique name of a thing; a GUID is recommended to avoid name collisions");

const masterKeySchema = z.string().min(1).describe("A valid dweet.io master key");

const keySchema = z.string().min(1).describe("A valid dweet.io key for a locked thing");

const optionalKeySchema = z
  .string()
  .min(1)
  .optional()
  .describe("A valid key for a locked thing; ignored when the thing is not locked");

const contentSchema = z
  .union([z.string(), z.number(), z.boolean(), z.null(), z.record(z.unknown()), z.array(z.unknown())])
  .describe("The dweet content as a JSON value (string, number, boolean, null, object or array)");

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .describe("Calendar date (YYYY-MM-DD) to start the query from");

const hourSchema = z
  .string()
  .regex(/^([01]\d|2[0-3])$/)
  .optional()
  .describe("Hour of day (00-23) limiting the response to one hour");

const responseTypeSchema = z
  .enum(["csv", "json"])
  .optional()
  .describe("Response flavour; defaults to hapi-json dweet-speak when omitted");

const alertInputSchema = z
  .object({
    who: z
      .string()
      .min(1)
      .describe("A comma separated list of email addresses to send the alert to"),
    thing: thingSchema,
    condition: z
      .string()
      .min(1)
      .describe("A condition that returns a string or a true value if a condition is met"),
    key: keySchema,
  })
  .strict();

const dweetInputSchema = z
  .object({
    thing: thingSchema,
    key: optionalKeySchema,
    content: contentSchema,
  })
  .strict();

const thingInputSchema = z
  .object({
    thing: thingSchema,
    key: optionalKeySchema,
  })
  .strict();

const alertKeyInputSchema = z
  .object({
    thing: thingSchema,
    key: keySchema,
  })
  .strict();

const storedInputSchema = z
  .object({
    thing: thingSchema,
    key: keySchema,
    date: dateSchema,
    hour: hourSchema,
    responseType: responseTypeSchema,
  })
  .strict();

const listenInputSchema = z
  .object({
    thing: thingSchema,
  })
  .strict();

const lockInputSchema = z
  .object({
    thing: thingSchema,
    lock: z.string().min(1).describe("A valid dweet.io lock"),
    key: masterKeySchema,
  })
  .strict();

const removeLockInputSchema = z
  .object({
    lock: z.string().min(1).describe("A valid dweet.io lock"),
    key: masterKeySchema,
  })
  .strict();

const unlockInputSchema = z
  .object({
    thing: thingSchema,
    key: masterKeySchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: text ?? "null" }] };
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
      name: "create_alert",
      description:
        "Create an alert for a thing. The thing must be locked before an alert can be set (GET /alert/{who}/when/{thing}/{condition}).",
      method: "GET",
      path: "/alert/{who}/when/{thing}/{condition}",
      operationId: "createAlertGET",
      inputSchema: alertInputSchema,
      handler: (input) =>
        run(alertInputSchema, input, async (parsed): Promise<DweetResponse> =>
          client.createAlert({
            who: parsed.who,
            thing: parsed.thing,
            condition: parsed.condition,
            key: parsed.key,
          })
        ),
    },
    {
      name: "post_dweet",
      description: "Publish a dweet carrying JSON content for a thing (POST /dweet/for/{thing}).",
      method: "POST",
      path: "/dweet/for/{thing}",
      operationId: "post_dweet_for_thing",
      inputSchema: dweetInputSchema,
      handler: (input) =>
        run(dweetInputSchema, input, async (parsed): Promise<DweetResponse> =>
          client.postDweet({
            thing: parsed.thing,
            key: parsed.key,
            content: parsed.content as JsonValue,
          })
        ),
    },
    {
      name: "post_dweet_quietly",
      description:
        "Publish a dweet quietly; success answers HTTP 204 instead of the verbose dweet response (POST /dweet/quietly/for/{thing}).",
      method: "POST",
      path: "/dweet/quietly/for/{thing}",
      operationId: "post_dweet_quietly_for_thing",
      inputSchema: dweetInputSchema,
      handler: (input) =>
        run(dweetInputSchema, input, async (parsed): Promise<DweetResponse> =>
          client.postDweetQuietly({
            thing: parsed.thing,
            key: parsed.key,
            content: parsed.content as JsonValue,
          })
        ),
    },
    {
      name: "get_alert",
      description: "Get the alert attached to a thing (GET /get/alert/for/{thing}).",
      method: "GET",
      path: "/get/alert/for/{thing}",
      operationId: "getAlert",
      inputSchema: alertKeyInputSchema,
      handler: (input) =>
        run(alertKeyInputSchema, input, async (parsed): Promise<DweetResponse> =>
          client.getAlert({ thing: parsed.thing, key: parsed.key })
        ),
    },
    {
      name: "get_dweets",
      description: "Read the last 5 cached dweets for a thing (GET /get/dweets/for/{thing}).",
      method: "GET",
      path: "/get/dweets/for/{thing}",
      operationId: "get_dweets_for_thing",
      inputSchema: thingInputSchema,
      handler: (input) =>
        run(thingInputSchema, input, async (parsed): Promise<DweetResponse> =>
          client.getDweets({ thing: parsed.thing, key: parsed.key })
        ),
    },
    {
      name: "get_latest_dweet",
      description: "Read the latest dweet for a thing (GET /get/latest/dweet/for/{thing}).",
      method: "GET",
      path: "/get/latest/dweet/for/{thing}",
      operationId: "getLatestDweet",
      inputSchema: thingInputSchema,
      handler: (input) =>
        run(thingInputSchema, input, async (parsed): Promise<DweetResponse> =>
          client.getLatestDweet({ thing: parsed.thing, key: parsed.key })
        ),
    },
    {
      name: "get_stored_alerts",
      description:
        "Read saved alerts for a thing from long term storage, one day per request with one hour granularity (GET /get/stored/alerts/for/{thing}).",
      method: "GET",
      path: "/get/stored/alerts/for/{thing}",
      operationId: "getStoredAlerts",
      inputSchema: storedInputSchema,
      handler: (input) =>
        run(storedInputSchema, input, async (parsed): Promise<DweetResponse> =>
          client.getStoredAlerts({
            thing: parsed.thing,
            key: parsed.key,
            date: parsed.date,
            hour: parsed.hour,
            responseType: parsed.responseType,
          })
        ),
    },
    {
      name: "get_stored_dweets",
      description:
        "Read saved dweets for a thing from long term storage, one day per request with one hour granularity (GET /get/stored/dweets/for/{thing}).",
      method: "GET",
      path: "/get/stored/dweets/for/{thing}",
      operationId: "get_stored_dweets_for_thing",
      inputSchema: storedInputSchema,
      handler: (input) =>
        run(storedInputSchema, input, async (parsed): Promise<DweetResponse> =>
          client.getStoredDweets({
            thing: parsed.thing,
            key: parsed.key,
            date: parsed.date,
            hour: parsed.hour,
            responseType: parsed.responseType,
          })
        ),
    },
    {
      name: "listen_for_dweets",
      description:
        "Listen for dweets from a thing over an HTTP chunked stream; returns the raw streamed body (GET /listen/for/dweets/from/{thing}).",
      method: "GET",
      path: "/listen/for/dweets/from/{thing}",
      operationId: "listenForDweets",
      inputSchema: listenInputSchema,
      handler: (input) =>
        run(listenInputSchema, input, async (parsed): Promise<string> =>
          client.listenForDweets({ thing: parsed.thing })
        ),
    },
    {
      name: "lock_thing",
      description: "Reserve and lock a thing with a lock value and master key (GET /lock/{thing}).",
      method: "GET",
      path: "/lock/{thing}",
      operationId: "lockThing",
      inputSchema: lockInputSchema,
      handler: (input) =>
        run(lockInputSchema, input, async (parsed): Promise<DweetResponse> =>
          client.lockThing({ thing: parsed.thing, lock: parsed.lock, key: parsed.key })
        ),
    },
    {
      name: "remove_alert",
      description: "Remove an alert for a thing (GET /remove/alert/for/{thing}).",
      method: "GET",
      path: "/remove/alert/for/{thing}",
      operationId: "removeAlert",
      inputSchema: alertKeyInputSchema,
      handler: (input) =>
        run(alertKeyInputSchema, input, async (parsed): Promise<DweetResponse> =>
          client.removeAlert({ thing: parsed.thing, key: parsed.key })
        ),
    },
    {
      name: "remove_lock",
      description: "Remove a lock from a thing using the master key (GET /remove/lock/{lock}).",
      method: "GET",
      path: "/remove/lock/{lock}",
      operationId: "removeLock",
      inputSchema: removeLockInputSchema,
      handler: (input) =>
        run(removeLockInputSchema, input, async (parsed): Promise<DweetResponse> =>
          client.removeLock({ lock: parsed.lock, key: parsed.key })
        ),
    },
    {
      name: "unlock_thing",
      description: "Unlock a thing with the master key (GET /unlock/{thing}).",
      method: "GET",
      path: "/unlock/{thing}",
      operationId: "unlockThing",
      inputSchema: unlockInputSchema,
      handler: (input) =>
        run(unlockInputSchema, input, async (parsed): Promise<DweetResponse> =>
          client.unlockThing({ thing: parsed.thing, key: parsed.key })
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
