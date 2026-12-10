import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ComplianceResult,
  type ComplianceResultList,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the compliance results RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-security-complianceresults-2017-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const RESULT_PATH = "/{resourceId}/providers/Microsoft.Security/complianceResults/{complianceResultName}";
const LIST_PATH = "/{scope}/providers/Microsoft.Security/complianceResults";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("API version for the operation query parameter, e.g. 2017-08-01");

const resourceIdSchema = z
  .string()
  .min(1)
  .describe("The identifier of the resource, e.g. subscriptions/<subscription-id>");

const complianceResultNameSchema = z
  .string()
  .min(1)
  .describe("Name of the desired assessment compliance result");

const scopeSchema = z
  .string()
  .min(1)
  .describe(
    "Scope of the query: a subscription (/subscriptions/<id>) or a management group " +
      "(/providers/Microsoft.Management/managementGroups/<name>)"
  );

const complianceResultsGetSchema = z
  .object({
    resourceId: resourceIdSchema,
    complianceResultName: complianceResultNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const complianceResultsListSchema = z
  .object({
    scope: scopeSchema,
    apiVersion: apiVersionSchema,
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
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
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
      name: "compliance_results_get",
      description:
        "Returns the security compliance result for a single resource from GET " + `${RESULT_PATH}.`,
      method: "GET",
      path: RESULT_PATH,
      operationId: "ComplianceResults_Get",
      inputSchema: complianceResultsGetSchema,
      handler: (input) =>
        run(
          complianceResultsGetSchema,
          input,
          async (parsed): Promise<ComplianceResult> =>
            client.complianceResultsGet({
              resourceId: parsed.resourceId,
              complianceResultName: parsed.complianceResultName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "compliance_results_list",
      description:
        "Lists the security compliance results in the subscription or management group scope from GET " +
        `${LIST_PATH}. The response is pageable through the nextLink property.`,
      method: "GET",
      path: LIST_PATH,
      operationId: "ComplianceResults_List",
      inputSchema: complianceResultsListSchema,
      handler: (input) =>
        run(
          complianceResultsListSchema,
          input,
          async (parsed): Promise<ComplianceResultList> =>
            client.complianceResultsList({ scope: parsed.scope, apiVersion: parsed.apiVersion })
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
