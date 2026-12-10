import { z } from "zod";
import {
  AnalyticsClient,
  type ClientOptions,
  type EventRecord,
  type GetEventsParams,
} from "./client.js";

export const GetEventsInput = z
  .object({
    company: z.string().min(1).optional().describe("Optional company Id to restrict the event records to."),
    site: z.string().min(1).optional().describe("Optional site Id to restrict the event records to."),
    deal: z.string().min(1).optional().describe("Optional deal Id to restrict the event records to."),
    type: z
      .enum(["all", "clicks", "contacts"])
      .optional()
      .describe("Type of records to return: all, clicks or contacts."),
    nexttoken: z
      .string()
      .min(1)
      .optional()
      .describe("Next token to start returning records from, as returned by a previous call."),
    queryexecutionid: z
      .string()
      .min(1)
      .optional()
      .describe("Id of the execution the next token belongs to, used for pagination of large result sets."),
  })
  .strict();

export type GetEventsInput = z.infer<typeof GetEventsInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<EventRecord[]>;
}

export function createGetEventsTool(options: ClientOptions = {}): McpTool<GetEventsInput> {
  return {
    name: "get_events",
    description:
      "Return user interaction event records (clicks, contacts, impressions, revenue) for a company, site or deal, with nexttoken/queryexecutionid pagination.",
    method: "GET",
    path: "/events",
    operationId: "getEvents",
    inputSchema: GetEventsInput,
    handler: async (input: GetEventsInput): Promise<EventRecord[]> => {
      const parsed = GetEventsInput.parse(input);
      const params: GetEventsParams = parsed;
      const client = new AnalyticsClient(options);
      return client.getEvents(params);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<GetEventsInput>[] = [createGetEventsTool()];

export function findTool(name: string): McpTool<GetEventsInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
