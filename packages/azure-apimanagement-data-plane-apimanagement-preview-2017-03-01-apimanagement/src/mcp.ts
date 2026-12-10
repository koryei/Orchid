import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type PolicyCollection,
  type PolicyContract,
  type PolicySnippetsCollection,
  type RegionListResult,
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

/** Semantic MCP server exposing every operation of the ApiManagement API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimanagement";
const SERVER_VERSION = "0.0.1";

const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request.");
const scope = z
  .enum(["Tenant", "Product", "Api", "Operation", "All"])
  .optional()
  .describe("Policy scope: Tenant, Product, Api, Operation or All.");
const policyId = z.string().min(1).describe("The identifier of the Policy.");
const policyContent = z
  .string()
  .min(1)
  .describe("Json escaped Xml encoded contents of the policy.");
const policyContract = z
  .object({ id: z.string().optional(), policyContent })
  .strict()
  .describe("Policy contract properties.");
const ifMatch = z
  .string()
  .min(1)
  .describe("Entity state (Etag) of the policy; use * to apply unconditionally.");

const scopeSchema = z.object({ scope, apiVersion }).strict();
const policyIdSchema = z.object({ policyId, apiVersion }).strict();
const upsertSchema = z.object({ policyId, body: policyContract, apiVersion }).strict();
const deleteSchema = z.object({ policyId, ifMatch, apiVersion }).strict();
const regionsSchema = z.object({ apiVersion }).strict();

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
    const output = await execute(parsed);
    return textResult(output === undefined ? { status: "ok" } : output);
  } catch (error) {
    return errorResult(error);
  }
}

function endpoint(operationId: string): { method: string; path: string } {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return { method: found.method, path: found.path };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "policy_list",
      description: "Lists all the global policy definitions of the Api Management service.",
      ...endpoint("Policy_List"),
      operationId: "Policy_List",
      inputSchema: scopeSchema,
      handler: (input) =>
        run(scopeSchema, input, async (parsed): Promise<PolicyCollection> =>
          client.listPolicies({ scope: parsed.scope }, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "policy_get",
      description: "Gets the global policy definition of the Api Management service.",
      ...endpoint("Policy_Get"),
      operationId: "Policy_Get",
      inputSchema: policyIdSchema,
      handler: (input) =>
        run(policyIdSchema, input, async (parsed): Promise<PolicyContract> =>
          client.getPolicy({ policyId: parsed.policyId }, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "policy_create_or_update",
      description: "Creates or updates the global policy configuration of the Api Management service.",
      ...endpoint("Policy_CreateOrUpdate"),
      operationId: "Policy_CreateOrUpdate",
      inputSchema: upsertSchema,
      handler: (input) =>
        run(upsertSchema, input, async (parsed): Promise<PolicyContract> =>
          client.createOrUpdatePolicy(
            { policyId: parsed.policyId, body: parsed.body },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "policy_delete",
      description: "Deletes the global policy configuration of the Api Management service.",
      ...endpoint("Policy_Delete"),
      operationId: "Policy_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<{ status: string }> => {
          await client.deletePolicy(
            { policyId: parsed.policyId, ifMatch: parsed.ifMatch },
            { apiVersion: parsed.apiVersion }
          );
          return { status: "deleted" };
        }),
    },
    {
      name: "policy_snippets_list",
      description: "Lists all policy snippets.",
      ...endpoint("PolicySnippets_List"),
      operationId: "PolicySnippets_List",
      inputSchema: scopeSchema,
      handler: (input) =>
        run(scopeSchema, input, async (parsed): Promise<PolicySnippetsCollection> =>
          client.listPolicySnippets({ scope: parsed.scope }, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "regions_list",
      description: "Lists all azure regions in which the service exists.",
      ...endpoint("Regions_List"),
      operationId: "Regions_List",
      inputSchema: regionsSchema,
      handler: (input) =>
        run(regionsSchema, input, async (parsed): Promise<RegionListResult> =>
          client.listRegions({ apiVersion: parsed.apiVersion })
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

export type { ClientOptions, PolicyCollection, PolicyContract, PolicySnippetsCollection, RegionListResult };
