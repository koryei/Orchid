import { z } from "zod";
import { GlobalPageLoadClient, type ClientOptions, type PageLoadResult } from "./client.js";

export const GlobalPageLoadInput = z
  .object({
    license: z
      .string()
      .min(1)
      .describe("Your Interzoid license API key. Register at www.interzoid.com/register"),
    origin: z
      .string()
      .min(1)
      .describe(
        "Geographic location to perform the measurement from (Paris, Hong Kong, Seoul, Mumbai, Sao Paolo, London, etc. see API home page for full list)"
      ),
    url: z.string().min(1).describe("specific URL to perform load test time"),
  })
  .strict();

export type GlobalPageLoadInput = z.infer<typeof GlobalPageLoadInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<PageLoadResult>;
}

export function createGlobalPageLoadTool(options: ClientOptions = {}): McpTool<GlobalPageLoadInput> {
  return {
    name: "global_page_load",
    description:
      "Gets page load (or an API call) performance from a specified global geography such as Paris, Tokyo, Virginia, Mumbai, Frankfurt, London, Seoul, California, Sao Paolo, and many more.",
    method: "GET",
    path: "/globalpageload",
    operationId: "globalpageload",
    inputSchema: GlobalPageLoadInput,
    handler: async (input: GlobalPageLoadInput): Promise<PageLoadResult> => {
      const parsed = GlobalPageLoadInput.parse(input);
      const client = new GlobalPageLoadClient(options);
      return client.globalPageLoad(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<GlobalPageLoadInput>[] = [createGlobalPageLoadTool()];

export function findTool(name: string): McpTool<GlobalPageLoadInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
