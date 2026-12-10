import { z } from "zod";
import { GlobalTimeClient, type ClientOptions, type GlobalTime } from "./client.js";

export const GetGlobalTimeInput = z
  .object({
    license: z.string().min(1).describe("Your Interzoid license API key. Register at www.interzoid.com/register"),
    locale: z
      .string()
      .min(1)
      .describe("Geographic locale to get the current time for (city, state, region, or country)"),
  })
  .strict();

export type GetGlobalTimeInput = z.infer<typeof GetGlobalTimeInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<GlobalTime>;
}

export function createGetGlobalTimeTool(options: ClientOptions = {}): McpTool<GetGlobalTimeInput> {
  return {
    name: "get_global_time",
    description:
      "Gets the current time for a global locale (city, state, region, or country such as Chicago, London, Paris, Seoul, Spain, Buenos Aires, Hawaii, Moscow, Tokyo, Hanoi).",
    method: "GET",
    path: "/getglobaltime",
    operationId: "getglobaltime",
    inputSchema: GetGlobalTimeInput,
    handler: async (input: GetGlobalTimeInput): Promise<GlobalTime> => {
      const parsed = GetGlobalTimeInput.parse(input);
      const client = new GlobalTimeClient(options);
      return client.getGlobalTime(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<GetGlobalTimeInput>[] = [createGetGlobalTimeTool()];

export function findTool(name: string): McpTool<GetGlobalTimeInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
