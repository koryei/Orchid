import { z } from "zod";
import { ConversionClient, type ClientOptions } from "./client.js";

const MessageIdSchema = z
  .string()
  .min(1)
  .describe(
    "The ID you receive in the response to a request. Use the event_id from Verify Check, the message-id from the SMS API, or the call-id from the Text-To-Speech APIs."
  );

const DeliveredSchema = z
  .union([z.boolean(), z.literal(0), z.literal(1)])
  .describe("Set to true if your user replied to the message you sent, otherwise false. For curl use 0 and 1.");

const TimestampSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/)
  .describe(
    "When the user completed your call-to-action in UTC±00:00 format: yyyy-MM-dd HH:mm:ss. Nexmo uses the receive time when omitted."
  );

export const SmsConversionInput = z
  .object({
    messageId: MessageIdSchema,
    delivered: DeliveredSchema,
    timestamp: TimestampSchema,
  })
  .strict();

export const VoiceConversionInput = z
  .object({
    messageId: MessageIdSchema,
    delivered: DeliveredSchema,
    timestamp: TimestampSchema,
  })
  .strict();

export type SmsConversionInput = z.infer<typeof SmsConversionInput>;
export type VoiceConversionInput = z.infer<typeof VoiceConversionInput>;

export interface McpTool<TInput, TResult> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TResult>;
}

export function createSmsConversionTool(
  options: ClientOptions = {}
): McpTool<SmsConversionInput, Record<string, unknown>> {
  return {
    name: "sms_conversion",
    description:
      "Tell Nexmo whether your SMS message was successful so Adaptive Routing can deliver messages faster and more reliably.",
    method: "POST",
    path: "/sms",
    operationId: "smsConversion",
    inputSchema: SmsConversionInput,
    handler: async (input: SmsConversionInput): Promise<Record<string, unknown>> => {
      const parsed = SmsConversionInput.parse(input);
      const client = new ConversionClient(options);
      return client.smsConversion({
        messageId: parsed.messageId,
        delivered: parsed.delivered,
        timestamp: parsed.timestamp,
      });
    },
  };
}

export function createVoiceConversionTool(
  options: ClientOptions = {}
): McpTool<VoiceConversionInput, Record<string, unknown>> {
  return {
    name: "voice_conversion",
    description:
      "Tell Nexmo whether your voice call or text-to-speech message was successful so routing decisions can improve.",
    method: "POST",
    path: "/voice",
    operationId: "voiceConversion",
    inputSchema: VoiceConversionInput,
    handler: async (input: VoiceConversionInput): Promise<Record<string, unknown>> => {
      const parsed = VoiceConversionInput.parse(input);
      const client = new ConversionClient(options);
      return client.voiceConversion({
        messageId: parsed.messageId,
        delivered: parsed.delivered,
        timestamp: parsed.timestamp,
      });
    },
  };
}

export const MCP_TOOLS = [createSmsConversionTool(), createVoiceConversionTool()] as const;

export type McpToolEntry = (typeof MCP_TOOLS)[number];

export function findTool(name: string): McpToolEntry | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
