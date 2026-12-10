/**
 * Semantic MCP server for Amazon Pinpoint SMS and Voice (2018-09-05).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  CONFIGURATION_SETS_PATH,
  CONFIGURATION_SET_PATH,
  EVENT_DESTINATIONS_PATH,
  EVENT_DESTINATION_PATH,
  VOICE_MESSAGE_PATH,
  SmsVoiceClient,
  type JsonObject,
} from "./client";

const configurationSetNameSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("The name of the configuration set.");

const eventDestinationNameSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("A name that identifies the event destination.");

const eventTypeSchema = z
  .enum([
    "INITIATED_CALL",
    "RINGING",
    "ANSWERED",
    "COMPLETED_CALL",
    "BUSY",
    "FAILED",
    "NO_ANSWER",
  ])
  .describe("A type of voice event reported to the event destination.");

const cloudWatchLogsDestinationSchema = z
  .object({
    IamRoleArn: z.string().min(1).optional().describe("ARN of the IAM role that writes event data to CloudWatch."),
    LogGroupArn: z.string().min(1).optional().describe("Name of the CloudWatch log group that records events."),
  })
  .describe("An event destination that sends data to Amazon CloudWatch Logs.");

const kinesisFirehoseDestinationSchema = z
  .object({
    DeliveryStreamArn: z.string().min(1).optional().describe("ARN of the Kinesis Data Firehose delivery stream."),
    IamRoleArn: z.string().min(1).optional().describe("ARN of the IAM role that can write to the stream."),
  })
  .describe("An event destination that sends data to Amazon Kinesis Data Firehose.");

const snsDestinationSchema = z
  .object({
    TopicArn: z.string().min(1).optional().describe("ARN of the Amazon SNS topic to publish events to."),
  })
  .describe("An event destination that sends data to Amazon SNS.");

const eventDestinationDefinitionSchema = z
  .object({
    CloudWatchLogsDestination: cloudWatchLogsDestinationSchema.optional(),
    Enabled: z.boolean().optional().describe("Whether the event destination is enabled."),
    KinesisFirehoseDestination: kinesisFirehoseDestinationSchema.optional(),
    MatchingEventTypes: z.array(eventTypeSchema).optional().describe("Event types sent to the destination."),
    SnsDestination: snsDestinationSchema.optional(),
  })
  .describe("An object that defines a single event destination.");

const callInstructionsMessageSchema = z
  .object({
    Text: z.string().min(1).optional().describe("Text formatted using Pinpoint Voice Instructions markup."),
  })
  .describe("A message containing text formatted with voice instructions markup.");

const plainTextMessageSchema = z
  .object({
    LanguageCode: z.string().min(1).optional().describe("Language used when delivering the message."),
    Text: z.string().min(1).optional().describe("The plain, non-SSML text to deliver."),
    VoiceId: z.string().min(1).optional().describe("The voice used to deliver the message."),
  })
  .describe("A message containing unformatted text.");

const ssmlMessageSchema = z
  .object({
    LanguageCode: z.string().min(1).optional().describe("Language used when delivering the message."),
    Text: z.string().min(1).optional().describe("The SSML-formatted text to deliver."),
    VoiceId: z.string().min(1).optional().describe("The voice used to deliver the message."),
  })
  .describe("A message containing SSML-formatted text.");

const voiceMessageContentSchema = z
  .object({
    CallInstructionsMessage: callInstructionsMessageSchema.optional(),
    PlainTextMessage: plainTextMessageSchema.optional(),
    SSMLMessage: ssmlMessageSchema.optional(),
  })
  .describe("A voice message plus information about the recipient.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: SmsVoiceClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: SmsVoiceClient) => Promise<unknown>;
}

let sharedClient: SmsVoiceClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): SmsVoiceClient {
  if (sharedClient === null) {
    sharedClient = new SmsVoiceClient();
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
    handler: (input: unknown, client?: SmsVoiceClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateConfigurationSet",
    description:
      "Create a new configuration set, then add one or more event destinations to it.",
    method: "POST",
    path: CONFIGURATION_SETS_PATH,
    inputSchema: z.object({
      ConfigurationSetName: configurationSetNameSchema.optional(),
    }),
    handler: (input, client) => client.createConfigurationSet(input),
  }),
  defineTool({
    name: "ListConfigurationSets",
    description:
      "List all configuration sets of the Amazon Pinpoint account in the current region.",
    method: "GET",
    path: CONFIGURATION_SETS_PATH,
    inputSchema: z.object({
      NextToken: z
        .string()
        .min(1)
        .optional()
        .describe("Token from a previous call indicating the position in the results."),
      PageSize: z
        .string()
        .min(1)
        .optional()
        .describe("Number of items that should be returned in the response."),
    }),
    handler: (input, client) => client.listConfigurationSets(input),
  }),
  defineTool({
    name: "CreateConfigurationSetEventDestination",
    description: "Create a new event destination in a configuration set.",
    method: "POST",
    path: EVENT_DESTINATIONS_PATH,
    inputSchema: z.object({
      ConfigurationSetName: configurationSetNameSchema,
      EventDestination: eventDestinationDefinitionSchema.optional(),
      EventDestinationName: eventDestinationNameSchema.optional(),
    }),
    handler: (input, client) =>
      client.createConfigurationSetEventDestination(
        input.ConfigurationSetName,
        {
          EventDestination: input.EventDestination,
          EventDestinationName: input.EventDestinationName,
        }
      ),
  }),
  defineTool({
    name: "GetConfigurationSetEventDestinations",
    description:
      "Obtain information about an event destination: reported event types, ARN and name.",
    method: "GET",
    path: EVENT_DESTINATIONS_PATH,
    inputSchema: z.object({
      ConfigurationSetName: configurationSetNameSchema,
    }),
    handler: (input, client) =>
      client.getConfigurationSetEventDestinations(input.ConfigurationSetName),
  }),
  defineTool({
    name: "DeleteConfigurationSet",
    description: "Delete an existing configuration set.",
    method: "DELETE",
    path: CONFIGURATION_SET_PATH,
    inputSchema: z.object({
      ConfigurationSetName: configurationSetNameSchema,
    }),
    handler: (input, client) => client.deleteConfigurationSet(input.ConfigurationSetName),
  }),
  defineTool({
    name: "DeleteConfigurationSetEventDestination",
    description: "Delete an event destination in a configuration set.",
    method: "DELETE",
    path: EVENT_DESTINATION_PATH,
    inputSchema: z.object({
      ConfigurationSetName: configurationSetNameSchema,
      EventDestinationName: eventDestinationNameSchema,
    }),
    handler: (input, client) =>
      client.deleteConfigurationSetEventDestination(
        input.ConfigurationSetName,
        input.EventDestinationName
      ),
  }),
  defineTool({
    name: "UpdateConfigurationSetEventDestination",
    description: "Update an event destination in a configuration set.",
    method: "PUT",
    path: EVENT_DESTINATION_PATH,
    inputSchema: z.object({
      ConfigurationSetName: configurationSetNameSchema,
      EventDestinationName: eventDestinationNameSchema,
      EventDestination: eventDestinationDefinitionSchema.optional(),
    }),
    handler: (input, client) =>
      client.updateConfigurationSetEventDestination(
        input.ConfigurationSetName,
        input.EventDestinationName,
        { EventDestination: input.EventDestination }
      ),
  }),
  defineTool({
    name: "SendVoiceMessage",
    description: "Create a new voice message and send it to a recipient's phone number.",
    method: "POST",
    path: VOICE_MESSAGE_PATH,
    inputSchema: z.object({
      CallerId: z
        .string()
        .min(1)
        .optional()
        .describe("Phone number shown on recipients' devices."),
      ConfigurationSetName: configurationSetNameSchema.optional(),
      Content: voiceMessageContentSchema.optional(),
      DestinationPhoneNumber: z
        .string()
        .min(1)
        .optional()
        .describe("Phone number to send the voice message to."),
      OriginationPhoneNumber: z
        .string()
        .min(1)
        .optional()
        .describe("Phone number Amazon Pinpoint uses to send the voice message."),
    }),
    handler: (input, client) => client.sendVoiceMessage(input),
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
  client?: SmsVoiceClient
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
