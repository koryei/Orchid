import { z } from "zod";
import { AreaCodeClient, type AreaCodeInfo, type ClientOptions } from "./client.js";

export const GetAreaCodeInput = z
  .object({
    license: z
      .string()
      .min(1)
      .describe("Your Interzoid license API key. Register at www.interzoid.com/register"),
    areacode: z.string().min(1).describe("Telephone area code to retrieve area code information"),
  })
  .strict();

export type GetAreaCodeInput = z.infer<typeof GetAreaCodeInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<AreaCodeInfo>;
}

export function createGetAreaCodeTool(options: ClientOptions = {}): McpTool<GetAreaCodeInput> {
  return {
    name: "get_area_code",
    description:
      "Gets telephone area code information for a given area code: primary city, locale, state abbreviation and remaining credits.",
    method: "GET",
    path: "/getareacode",
    operationId: "getareacode",
    inputSchema: GetAreaCodeInput,
    handler: async (input: GetAreaCodeInput): Promise<AreaCodeInfo> => {
      const parsed = GetAreaCodeInput.parse(input);
      return new AreaCodeClient(options).getAreaCode(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<GetAreaCodeInput>[] = [createGetAreaCodeTool()];

export function findTool(name: string): McpTool<GetAreaCodeInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
