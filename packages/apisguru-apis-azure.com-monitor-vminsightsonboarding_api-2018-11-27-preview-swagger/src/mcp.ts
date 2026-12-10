import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type VMInsightsOnboardingStatus,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the VM Insights Onboarding API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-monitor-vminsightsonboarding_api-2018-11-27-preview-swagger";
const SERVER_VERSION = "2018-11-27-preview";

const onboardingStatusSchema = z
  .object({
    resourceUri: z
      .string()
      .min(1)
      .describe(
        "Fully qualified ARM identifier of the resource or scope, e.g. /subscriptions/{id}/resourceGroups/{rg}/providers/Microsoft.Compute/virtualMachines/vm1"
      ),
    apiVersion: z
      .string()
      .min(1)
      .optional()
      .describe("Overrides the default API version 2018-11-27-preview"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "vm_insights_get_onboarding_status",
      description:
        "Retrieve the VM Insights onboarding status (onboardingStatus, dataStatus, data containers) for a resource, resource group or subscription scope.",
      method: "GET",
      path: "/{resourceUri}/providers/Microsoft.Insights/vmInsightsOnboardingStatuses/default",
      operationId: "VMInsights_GetOnboardingStatus",
      inputSchema: onboardingStatusSchema,
      handler: async (input): Promise<McpToolResult> => {
        const parsed = onboardingStatusSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        try {
          const status: VMInsightsOnboardingStatus = await client.getOnboardingStatus(parsed.data.resourceUri, {
            apiVersion: parsed.data.apiVersion,
          });
          return textResult(status);
        } catch (error) {
          return errorResult(error);
        }
      },
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () => tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
