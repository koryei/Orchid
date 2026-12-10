import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type PolicyMetadata,
  type PolicyMetadataCollection,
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

/** Semantic MCP server exposing every operation of the Azure Policy Metadata API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-policyinsights-policymetadata-2019-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const listSchema = z
  .object({
    apiVersion: z
      .string()
      .min(1)
      .optional()
      .describe("Client API version, defaults to 2019-10-01"),
    top: z
      .number()
      .int()
      .min(0)
      .optional()
      .describe("Maximum number of records to return ($top)"),
  })
  .strict();

const getSchema = z
  .object({
    resourceName: z
      .string()
      .min(1)
      .describe("The name of the policy metadata resource, e.g. NIST_SP_800-53_R4_AC-2"),
    apiVersion: z
      .string()
      .min(1)
      .optional()
      .describe("Client API version, defaults to 2019-10-01"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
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
      name: "policy_metadata_list",
      description:
        "Get a list of the policy metadata resources from GET /providers/Microsoft.PolicyInsights/policyMetadata, optionally capped with $top.",
      method: "GET",
      path: "/providers/Microsoft.PolicyInsights/policyMetadata",
      operationId: "PolicyMetadata_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(
          listSchema,
          input,
          async (parsed): Promise<PolicyMetadataCollection> =>
            client.listPolicyMetadata({ apiVersion: parsed.apiVersion, top: parsed.top })
        ),
    },
    {
      name: "policy_metadata_get_resource",
      description:
        "Get a single policy metadata resource by name from GET /providers/Microsoft.PolicyInsights/policyMetadata/{resourceName}.",
      method: "GET",
      path: "/providers/Microsoft.PolicyInsights/policyMetadata/{resourceName}",
      operationId: "PolicyMetadata_GetResource",
      inputSchema: getSchema,
      handler: (input) =>
        run(
          getSchema,
          input,
          async (parsed): Promise<PolicyMetadata> =>
            client.getPolicyMetadataResource({
              resourceName: parsed.resourceName,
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
