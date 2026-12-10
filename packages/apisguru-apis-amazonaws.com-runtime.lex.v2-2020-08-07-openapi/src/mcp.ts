/**
 * Semantic MCP server for the Amazon Lex Runtime V2 API (2020-08-07).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  LexRuntimeV2Client,
  type ElicitSubSlot,
  type JsonObject,
  type RuntimeHintDetails,
  type Slot,
} from "./client";

const botIdSchema = z
  .string()
  .min(10)
  .max(10)
  .regex(/^[0-9a-zA-Z]+$/)
  .describe("The identifier of the bot (10 alphanumeric characters), e.g. ABCDEFGHIJ.");

const botAliasIdSchema = z
  .string()
  .min(1)
  .describe("The alias identifier in use for the bot, e.g. live or TSTALIASID.");

const localeIdSchema = z
  .string()
  .min(1)
  .describe("The locale where the session is in use, e.g. en_US.");

const sessionIdSchema = z
  .string()
  .min(2)
  .max(100)
  .regex(/^[0-9a-zA-Z._:-]+$/)
  .describe("The identifier of the session, e.g. user-42.session:1.");

const stringMapSchema = z
  .record(z.string(), z.string())
  .describe("Map of key/value pairs of string attributes.");

const nonEmptyStringSchema = z.string().min(1).describe("A non-empty string.");

const elicitSubSlotSchema: z.ZodType<ElicitSubSlot> = z.lazy(() =>
  z
    .object({
      name: nonEmptyStringSchema.describe("The name of the slot that should be elicited."),
      subSlotToElicit: elicitSubSlotSchema.optional(),
    })
    .describe("The constituent sub slot of a composite slot to elicit.")
);

const dialogActionSchema = z
  .object({
    type: z
      .enum(["Close", "ConfirmIntent", "Delegate", "ElicitIntent", "ElicitSlot", "None"])
      .describe("The next action the bot should take in its interaction with the user."),
    slotToElicit: nonEmptyStringSchema
      .optional()
      .describe("The name of the slot that should be elicited from the user."),
    slotElicitationStyle: z
      .enum(["Default", "SpellByLetter", "SpellByWord"])
      .optional()
      .describe("Configures the slot to use spell-by-letter or spell-by-word style."),
    subSlotToElicit: elicitSubSlotSchema.optional(),
  })
  .describe("The next step Amazon Lex V2 should take in the conversation.");

const valueSchema = z
  .object({
    originalValue: nonEmptyStringSchema.optional(),
    interpretedValue: nonEmptyStringSchema.describe("The value Amazon Lex V2 determined."),
    resolvedValues: z.array(nonEmptyStringSchema).optional(),
  })
  .describe("The value of a slot.");

const slotSchema: z.ZodType<Slot> = z.lazy(() =>
  z
    .object({
      value: valueSchema.optional(),
      values: z.array(slotSchema).optional(),
      subSlots: z.record(z.string(), slotSchema).optional(),
    })
    .describe("A value Amazon Lex V2 uses to fulfill an intent.")
);

const intentSchema = z
  .object({
    name: nonEmptyStringSchema.describe("The name of the intent."),
    slots: z.record(z.string(), slotSchema).optional(),
    state: z
      .enum([
        "Failed",
        "Fulfilled",
        "InProgress",
        "ReadyForFulfillment",
        "Waiting",
        "FulfillmentInProgress",
      ])
      .optional(),
    confirmationState: z.enum(["Confirmed", "Denied", "None"]).optional(),
  })
  .describe("The current intent Amazon Lex V2 is attempting to fulfill.");

const activeContextSchema = z
  .object({
    name: z
      .string()
      .min(1)
      .max(100)
      .regex(/^([A-Za-z]_?)+$/)
      .describe("The name of the context."),
    timeToLive: z
      .object({
        timeToLiveInSeconds: z.number().int().min(5).max(86400),
        turnsToLive: z.number().int().min(1).max(20),
      })
      .describe("The number of seconds or turns the context stays active."),
    contextAttributes: z.record(z.string(), z.string()).describe("Attributes of the context."),
  })
  .describe("A context active in the session.");

const runtimeHintValueSchema = z.object({ phrase: z.string().min(1).max(140) });

const runtimeHintDetailsSchema: z.ZodType<RuntimeHintDetails> = z.lazy(() =>
  z.object({
    runtimeHintValues: z.array(runtimeHintValueSchema).min(1).max(100).optional(),
    subSlotHints: z.record(z.string(), runtimeHintDetailsSchema).optional(),
  })
);

const runtimeHintsSchema = z
  .object({
    slotHints: z
      .record(z.string(), z.record(z.string(), runtimeHintDetailsSchema))
      .optional()
      .describe("Intent name to slot name to hint details."),
  })
  .describe("Hints for phrases a customer is likely to use for a slot.");

const sessionStateSchema = z
  .object({
    dialogAction: dialogActionSchema.optional(),
    intent: intentSchema.optional(),
    activeContexts: z.array(activeContextSchema).max(20).optional(),
    sessionAttributes: stringMapSchema.optional(),
    originatingRequestId: nonEmptyStringSchema.optional(),
    runtimeHints: runtimeHintsSchema.optional(),
  })
  .describe("The state of the user's session with Amazon Lex V2.");

const messageSchema = z
  .object({
    content: z.string().min(1).max(1024).optional().describe("The text of the message."),
    contentType: z.enum(["CustomPayload", "ImageResponseCard", "PlainText", "SSML"]),
    imageResponseCard: z
      .object({
        title: z.string().min(1).max(250),
        subtitle: z.string().min(1).max(250).optional(),
        imageUrl: z.string().min(1).max(250).optional(),
        buttons: z
          .array(z.object({ text: z.string().min(1).max(50), value: z.string().min(1).max(50) }))
          .max(5)
          .optional(),
      })
      .optional(),
  })
  .describe("Container for text that is returned to the customer.");

const pathFields = {
  botId: botIdSchema,
  botAliasId: botAliasIdSchema,
  localeId: localeIdSchema,
  sessionId: sessionIdSchema,
};

const blobStreamSchema = z
  .string()
  .describe("Base64-encoded binary user input (PCM/Opus audio or UTF-8 text).");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: LexRuntimeV2Client) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: LexRuntimeV2Client) => Promise<unknown>;
}

let sharedClient: LexRuntimeV2Client | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): LexRuntimeV2Client {
  if (sharedClient === null) {
    sharedClient = new LexRuntimeV2Client();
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
    handler: (input: unknown, client?: LexRuntimeV2Client): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

const SESSION_PATH =
  "/bots/{botId}/botAliases/{botAliasId}/botLocales/{localeId}/sessions/{sessionId}";

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "DeleteSession",
    description:
      "Removes session information for a bot, alias and user, restarting the conversation.",
    method: "DELETE",
    path: SESSION_PATH,
    inputSchema: z.object({ ...pathFields }),
    handler: (input, client) => client.deleteSession(input),
  }),
  defineTool({
    name: "GetSession",
    description: "Returns session information for a specified bot, alias and user.",
    method: "GET",
    path: SESSION_PATH,
    inputSchema: z.object({ ...pathFields }),
    handler: (input, client) => client.getSession(input),
  }),
  defineTool({
    name: "PutSession",
    description:
      "Creates a new session or modifies an existing one, setting the state of the bot.",
    method: "POST",
    path: SESSION_PATH,
    inputSchema: z.object({
      ...pathFields,
      sessionState: sessionStateSchema,
      messages: z.array(messageSchema).max(10).optional(),
      requestAttributes: stringMapSchema.optional(),
      responseContentType: z
        .string()
        .min(1)
        .optional()
        .describe("The content type of the response, e.g. text/plain; charset=utf-8."),
    }),
    handler: (input, client) => client.putSession(input),
  }),
  defineTool({
    name: "RecognizeText",
    description: "Sends text input to Amazon Lex V2 and returns the next message to convey.",
    method: "POST",
    path: `${SESSION_PATH}/text`,
    inputSchema: z.object({
      ...pathFields,
      text: z
        .string()
        .min(1)
        .max(1024)
        .describe("The text that the user entered; Amazon Lex V2 interprets it."),
      sessionState: sessionStateSchema.optional(),
      requestAttributes: stringMapSchema.optional(),
    }),
    handler: (input, client) => client.recognizeText(input),
  }),
  defineTool({
    name: "RecognizeUtterance",
    description:
      "Sends text or speech input to Amazon Lex V2 and returns the audio or text response.",
    method: "POST",
    path: `${SESSION_PATH}/utterance#Content-Type`,
    inputSchema: z.object({
      ...pathFields,
      contentType: z
        .string()
        .min(1)
        .describe(
          "Format of the input: audio/l16, audio/x-l16, audio/lpcm, audio/x-cbr-opus-with-preamble or text/plain; charset=utf-8."
        ),
      inputStream: blobStreamSchema.optional(),
      sessionStateHeader: z
        .string()
        .optional()
        .describe("Gzip-compressed, base64-encoded JSON sent as x-amz-lex-session-state."),
      requestAttributesHeader: z
        .string()
        .optional()
        .describe("Gzip-compressed, base64-encoded JSON sent as x-amz-lex-request-attributes."),
      responseContentType: z
        .string()
        .min(1)
        .optional()
        .describe("Response format: audio/mpeg, audio/ogg, audio/pcm or text/plain; charset=utf-8."),
    }),
    handler: (input, client) => client.recognizeUtterance(input),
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
  client?: LexRuntimeV2Client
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
