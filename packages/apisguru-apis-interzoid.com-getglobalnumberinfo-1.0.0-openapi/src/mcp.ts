import { z } from "zod";
import { GlobalNumberInfoClient, type ClientOptions, type GlobalNumberInfo } from "./client.js";

export const GetGlobalNumberInfoInput = z
  .object({
    license: z.string().min(1).describe("Your Interzoid license API key, issued at www.interzoid.com/register."),
    intlnumber: z
      .string()
      .min(1)
      .describe("International telephone number including the country code, for example 12066907700."),
  })
  .strict();

export type GetGlobalNumberInfoInput = z.infer<typeof GetGlobalNumberInfoInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<GlobalNumberInfo>;
}

export function createGetGlobalNumberInfoTool(
  options: ClientOptions = {}
): McpTool<GetGlobalNumberInfoInput> {
  return {
    name: "get_global_number_info",
    description:
      "Returns city, region and country information, primary languages spoken, mobile device identification and a wealth indicator for a global telephone number.",
    method: "GET",
    path: "/getglobalnumberinfo",
    operationId: "getglobalnumberinfo",
    inputSchema: GetGlobalNumberInfoInput,
    handler: async (input: GetGlobalNumberInfoInput): Promise<GlobalNumberInfo> => {
      const parsed = GetGlobalNumberInfoInput.parse(input);
      const client = new GlobalNumberInfoClient(options);
      return client.getGlobalNumberInfo(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<GetGlobalNumberInfoInput>[] = [createGetGlobalNumberInfoTool()];

export function findTool(name: string): McpTool<GetGlobalNumberInfoInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
