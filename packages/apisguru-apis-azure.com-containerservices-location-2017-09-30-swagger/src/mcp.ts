import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type OrchestratorVersionProfileListResult,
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

/** Semantic MCP server exposing every operation of the Container Service location API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-containerservices-location-2017-09-30-swagger";
const SERVER_VERSION = "0.0.1";

const ORCHESTRATORS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/locations/{location}/orchestrators";

const orchestratorProfileSchema = z
  .object({
    orchestratorType: z.string().describe("Orchestrator type."),
    orchestratorVersion: z.string().describe("Orchestrator version (major, minor, patch)."),
  })
  .describe("Contains information about orchestrator.");

const orchestratorVersionProfileSchema = z
  .object({
    default: z.boolean().describe("Installed by default if version is not specified."),
    orchestratorType: z.string().describe("Orchestrator type."),
    orchestratorVersion: z.string().describe("Orchestrator version (major, minor, patch)."),
    upgrades: z
      .array(orchestratorProfileSchema)
      .describe("The list of available upgrade versions."),
  })
  .describe("The profile of an orchestrator and its available versions.");

/** Strict Zod schema for the `OrchestratorVersionProfileListResult` response body. */
export const orchestratorVersionProfileListResultSchema = z
  .object({
    id: z.string().optional().describe("Id of the orchestrator version profile list result."),
    name: z.string().optional().describe("Name of the orchestrator version profile list result."),
    properties: z
      .object({
        orchestrators: z
          .array(orchestratorVersionProfileSchema)
          .describe("List of orchestrator version profiles."),
      })
      .describe("The properties of an orchestrator version profile."),
    type: z.string().optional().describe("Type of the orchestrator version profile list result."),
  })
  .describe("The list of versions for supported orchestrators.");

/** Strict Zod schema for `ContainerServices_ListOrchestrators` input. */
export const listOrchestratorsInputSchema = z
  .object({
    subscriptionId: z
      .string()
      .min(1)
      .describe(
        "Subscription credentials which uniquely identify the Microsoft Azure subscription."
      ),
    location: z.string().min(1).describe("The name of a supported Azure region."),
    resourceType: z
      .string()
      .min(1)
      .optional()
      .describe("resource type for which the list of orchestrators needs to be returned"),
    apiVersion: z
      .string()
      .min(1)
      .optional()
      .describe("Client Api Version query parameter, e.g. 2017-09-30"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return {
      content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }],
      isError: true,
    };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "container_services_list_orchestrators",
      description:
        "Gets a list of supported orchestrators in the specified subscription. The operation returns " +
        `properties of each orchestrator including version and available upgrades from GET ${ORCHESTRATORS_PATH}.`,
      method: "GET",
      path: ORCHESTRATORS_PATH,
      operationId: "ContainerServices_ListOrchestrators",
      inputSchema: listOrchestratorsInputSchema,
      handler: (input) =>
        run(
          listOrchestratorsInputSchema,
          input,
          async (parsed): Promise<OrchestratorVersionProfileListResult> =>
            client.containerServicesListOrchestrators({
              subscriptionId: parsed.subscriptionId,
              location: parsed.location,
              resourceType: parsed.resourceType,
              apiVersion: parsed.apiVersion,
            })
        ),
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
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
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

export type { ClientOptions };
