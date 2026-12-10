import { z } from "zod";
import { AnnunciatorClient, type ClientOptions, type MessageViewModel } from "./client.js";

export const AnnunciatorTypeSchema = z
  .enum(["CommonsMain", "LordsMain"])
  .describe("Annunciator channel: CommonsMain or LordsMain.");

export const GetCurrentMessageInput = z
  .object({
    annunciator: AnnunciatorTypeSchema,
  })
  .strict();

export type GetCurrentMessageInput = z.infer<typeof GetCurrentMessageInput>;

export const GetMessageAfterDateInput = z
  .object({
    annunciator: AnnunciatorTypeSchema,
    date: z
      .string()
      .min(1)
      .refine((value) => !Number.isNaN(Date.parse(value)), {
        message: "date must be an ISO-8601 date-time string",
      })
      .describe("First message after this date-time is returned, for example 2024-05-01T12:00:00Z."),
  })
  .strict();

export type GetMessageAfterDateInput = z.infer<typeof GetMessageAfterDateInput>;

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown) => Promise<MessageViewModel>;
}

export function createGetCurrentMessageTool(options: ClientOptions = {}): McpTool {
  return {
    name: "get_current_message",
    description:
      "Fetch the message currently shown on a UK Parliament annunciator (Commons or Lords), including slides, lines and scrolling messages.",
    method: "GET",
    path: "/api/Message/message/{annunciator}/current",
    operationId: "get_api_Message_message_annunciator_current",
    inputSchema: GetCurrentMessageInput,
    handler: async (input: unknown): Promise<MessageViewModel> => {
      const parsed = GetCurrentMessageInput.parse(input);
      return new AnnunciatorClient(options).getCurrentMessage(parsed);
    },
  };
}

export function createGetMessageAfterDateTool(options: ClientOptions = {}): McpTool {
  return {
    name: "get_message_after_date",
    description:
      "Fetch the most recent annunciator message for a chamber issued after a given ISO-8601 date-time.",
    method: "GET",
    path: "/api/Message/message/{annunciator}/{date}",
    operationId: "get_api_Message_message_annunciator_date",
    inputSchema: GetMessageAfterDateInput,
    handler: async (input: unknown): Promise<MessageViewModel> => {
      const parsed = GetMessageAfterDateInput.parse(input);
      return new AnnunciatorClient(options).getMessageAfterDate(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool[] = [
  createGetCurrentMessageTool(),
  createGetMessageAfterDateTool(),
];

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
