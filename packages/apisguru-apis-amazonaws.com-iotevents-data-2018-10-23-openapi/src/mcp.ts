/**
 * Semantic MCP server for the AWS IoT Events Data Plane API (2018-10-23).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  IotEventsDataClient,
  type AlarmStateName,
  type JsonObject,
} from "./client";

const alarmModelNameSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_-]+$/)
  .describe("The name of the alarm model.");

const detectorModelNameSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_-]+$/)
  .describe("The name of the detector model.");

const keyValueSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9\-_:]+$/)
  .describe("The value of the key used as a filter to select a single alarm or detector.");

const requestIdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9_-]+$/)
  .describe("The request ID. Each ID must be unique within each batch.");

const messageIdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9_-]+$/)
  .describe("The message ID. Each ID must be unique within each batch sent.");

const noteSchema = z
  .string()
  .max(256)
  .describe("A note that you can leave when you act on the alarm.");

const snoozeDurationSchema = z
  .number()
  .int()
  .describe("The snooze time in seconds. The alarm returns to NORMAL after this duration.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(250)
  .describe("The maximum number of results to be returned per request.")
  .optional();

const nextTokenSchema = z
  .string()
  .describe("The token that you can use to return the next set of results.")
  .optional();

const alarmStateNameSchema = z
  .enum(["DISABLED", "NORMAL", "ACTIVE", "ACKNOWLEDGED", "SNOOZE_DISABLED", "LATCHED"])
  .describe("The name of the alarm state.")
  .optional();

const acknowledgeActionRequestSchema = z.object({
  requestId: requestIdSchema,
  alarmModelName: alarmModelNameSchema,
  keyValue: keyValueSchema.optional(),
  note: noteSchema.optional(),
});

const disableActionRequestSchema = z.object({
  requestId: requestIdSchema,
  alarmModelName: alarmModelNameSchema,
  keyValue: keyValueSchema.optional(),
  note: noteSchema.optional(),
});

const enableActionRequestSchema = z.object({
  requestId: requestIdSchema,
  alarmModelName: alarmModelNameSchema,
  keyValue: keyValueSchema.optional(),
  note: noteSchema.optional(),
});

const resetActionRequestSchema = z.object({
  requestId: requestIdSchema,
  alarmModelName: alarmModelNameSchema,
  keyValue: keyValueSchema.optional(),
  note: noteSchema.optional(),
});

const snoozeActionRequestSchema = z.object({
  requestId: requestIdSchema,
  alarmModelName: alarmModelNameSchema,
  keyValue: keyValueSchema.optional(),
  note: noteSchema.optional(),
  snoozeDuration: snoozeDurationSchema,
});

const deleteDetectorRequestSchema = z.object({
  messageId: messageIdSchema,
  detectorModelName: detectorModelNameSchema,
  keyValue: keyValueSchema.optional(),
});

const messageSchema = z.object({
  messageId: messageIdSchema,
  inputName: z
    .string()
    .min(1)
    .max(128)
    .regex(/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/)
    .describe("The name of the input into which the message payload is transformed."),
  payload: z.string().describe("The payload of the message, as a JSON or base64 string."),
  timestamp: z
    .object({
      timeInMillis: z.number().int().positive().describe("The timestamp in Unix epoch millis."),
    })
    .optional(),
});

const detectorStateDefinitionSchema = z.object({
  stateName: z.string().min(1).max(128).describe("The name of the new state of the detector."),
  variables: z
    .array(
      z.object({
        name: z.string().min(1).max(128).describe("The name of the variable."),
        value: z.string().min(1).max(1024).describe("The new value of the variable."),
      })
    )
    .describe("The new values of the detector's variables."),
  timers: z
    .array(
      z.object({
        name: z.string().min(1).max(128).describe("The name of the timer."),
        seconds: z.number().int().describe("Seconds before the timer elapses."),
      })
    )
    .describe("The new values of the detector's timers."),
});

const updateDetectorRequestSchema = z.object({
  messageId: messageIdSchema,
  detectorModelName: detectorModelNameSchema,
  keyValue: keyValueSchema.optional(),
  state: detectorStateDefinitionSchema,
});

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: IotEventsDataClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: IotEventsDataClient) => Promise<unknown>;
}

let sharedClient: IotEventsDataClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): IotEventsDataClient {
  if (sharedClient === null) {
    sharedClient = new IotEventsDataClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: IotEventsDataClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "BatchAcknowledgeAlarm",
    description: "Acknowledges one or more alarms, moving them to the ACKNOWLEDGED state.",
    method: "POST",
    path: "/alarms/acknowledge",
    inputSchema: z.object({
      acknowledgeActionRequests: z.array(acknowledgeActionRequestSchema).min(1),
    }),
    handler: (input, client) => client.batchAcknowledgeAlarm(input),
  }),
  defineTool({
    name: "BatchDeleteDetector",
    description: "Deletes one or more detectors and clears their state.",
    method: "POST",
    path: "/detectors/delete",
    inputSchema: z.object({ detectors: z.array(deleteDetectorRequestSchema).min(1) }),
    handler: (input, client) => client.batchDeleteDetector(input),
  }),
  defineTool({
    name: "BatchDisableAlarm",
    description: "Disables one or more alarms, moving them to the DISABLED state.",
    method: "POST",
    path: "/alarms/disable",
    inputSchema: z.object({
      disableActionRequests: z.array(disableActionRequestSchema).min(1),
    }),
    handler: (input, client) => client.batchDisableAlarm(input),
  }),
  defineTool({
    name: "BatchEnableAlarm",
    description: "Enables one or more alarms, moving them to the NORMAL state.",
    method: "POST",
    path: "/alarms/enable",
    inputSchema: z.object({ enableActionRequests: z.array(enableActionRequestSchema).min(1) }),
    handler: (input, client) => client.batchEnableAlarm(input),
  }),
  defineTool({
    name: "BatchPutMessage",
    description: "Sends a set of messages to the IoT Events system for ingestion by inputs.",
    method: "POST",
    path: "/inputs/messages",
    inputSchema: z.object({ messages: z.array(messageSchema).min(1) }),
    handler: (input, client) => client.batchPutMessage(input),
  }),
  defineTool({
    name: "BatchResetAlarm",
    description: "Resets one or more alarms, returning them to the NORMAL state.",
    method: "POST",
    path: "/alarms/reset",
    inputSchema: z.object({ resetActionRequests: z.array(resetActionRequestSchema).min(1) }),
    handler: (input, client) => client.batchResetAlarm(input),
  }),
  defineTool({
    name: "BatchSnoozeAlarm",
    description: "Changes one or more alarms to snooze mode (SNOOZE_DISABLED state).",
    method: "POST",
    path: "/alarms/snooze",
    inputSchema: z.object({ snoozeActionRequests: z.array(snoozeActionRequestSchema).min(1) }),
    handler: (input, client) => client.batchSnoozeAlarm(input),
  }),
  defineTool({
    name: "BatchUpdateDetector",
    description: "Updates the state, variable values and timer settings of one or more detectors.",
    method: "POST",
    path: "/detectors",
    inputSchema: z.object({ detectors: z.array(updateDetectorRequestSchema).min(1) }),
    handler: (input, client) => client.batchUpdateDetector(input),
  }),
  defineTool({
    name: "DescribeAlarm",
    description: "Retrieves information about an alarm, optionally filtered by key value.",
    method: "GET",
    path: "/alarms/{alarmModelName}/keyValues/",
    inputSchema: z.object({
      alarmModelName: alarmModelNameSchema,
      keyValue: keyValueSchema.optional(),
    }),
    handler: (input, client) => client.describeAlarm(input),
  }),
  defineTool({
    name: "DescribeDetector",
    description: "Returns information about the specified detector instance.",
    method: "GET",
    path: "/detectors/{detectorModelName}/keyValues/",
    inputSchema: z.object({
      detectorModelName: detectorModelNameSchema,
      keyValue: keyValueSchema.optional(),
    }),
    handler: (input, client) => client.describeDetector(input),
  }),
  defineTool({
    name: "ListAlarms",
    description: "Lists one or more alarms, returning only the metadata of each alarm.",
    method: "GET",
    path: "/alarms/{alarmModelName}",
    inputSchema: z.object({
      alarmModelName: alarmModelNameSchema,
      nextToken: nextTokenSchema,
      maxResults: maxResultsSchema,
      stateName: alarmStateNameSchema,
    }),
    handler: (input, client) =>
      client.listAlarms({
        alarmModelName: input.alarmModelName,
        nextToken: input.nextToken,
        maxResults: input.maxResults,
      }),
  }),
  defineTool({
    name: "ListDetectors",
    description: "Lists detectors (the instances of a detector model), optionally by state.",
    method: "GET",
    path: "/detectors/{detectorModelName}",
    inputSchema: z.object({
      detectorModelName: detectorModelNameSchema,
      stateName: z.string().min(1).max(128).optional(),
      nextToken: nextTokenSchema,
      maxResults: maxResultsSchema,
    }),
    handler: (input, client) => client.listDetectors(input),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: IotEventsDataClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

/**
 * Resolves a tool's declared alarm state filter to its typed union, or
 * `undefined` when no state filter was supplied.
 */
export function resolveAlarmState(value: string | undefined): AlarmStateName | undefined {
  return value === undefined ? undefined : (value as AlarmStateName);
}
