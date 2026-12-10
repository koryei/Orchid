import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ContentKeyPolicy,
  type ContentKeyPolicyCollection,
  type ContentKeyPolicyInput,
  type ContentKeyPolicyProperties,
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

/** Semantic MCP server exposing every Content Key Policies operation. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-mediaservices-contentkeypolicies-2018-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const POLICIES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/contentKeyPolicies";
const POLICY_PATH = `${POLICIES_PATH}/{contentKeyPolicyName}`;
const POLICY_SECRETS_PATH = `${POLICY_PATH}/getPolicyPropertiesWithSecrets`;

const subscriptionId = z.string().min(1).describe("The unique identifier for a Microsoft Azure subscription");
const resourceGroupName = z.string().min(1).describe("The name of the resource group within the Azure subscription");
const accountName = z.string().min(1).describe("The Media Services account name");
const contentKeyPolicyName = z.string().min(1).describe("The Content Key Policy name");
const apiVersion = z.string().min(1).optional().describe("The API version, defaults to 2018-07-01");

const policyOptionSchema = z
  .object({
    name: z.string().optional().describe("The Policy Option description"),
    policyOptionId: z.string().optional().describe("The legacy Policy Option ID"),
    configuration: z.record(z.string(), z.unknown()).optional().describe("Key configuration (discriminated by @odata.type)"),
    restriction: z.record(z.string(), z.unknown()).optional().describe("Key restriction (discriminated by @odata.type)"),
  })
  .strict();

const policyPropertiesSchema = z
  .object({
    created: z.string().optional().describe("The creation date of the Policy"),
    description: z.string().optional().describe("A description for the Policy"),
    lastModified: z.string().optional().describe("The last modified date of the Policy"),
    options: z.array(policyOptionSchema).describe("The Key Policy options"),
    policyId: z.string().optional().describe("The legacy Policy ID"),
  })
  .strict();

const policyInputSchema = z
  .object({
    properties: policyPropertiesSchema.optional().describe("The Content Key Policy properties"),
  })
  .strict();

const accountFields = {
  subscriptionId,
  resourceGroupName,
  accountName,
  apiVersion,
};

const policyFields = {
  ...accountFields,
  contentKeyPolicyName,
};

const listSchema = z
  .object({
    ...accountFields,
    filter: z.string().optional().describe("Restricts the set of items returned ($filter)"),
    top: z.number().int().nonnegative().optional().describe("Limits the number of items returned ($top)"),
    orderby: z.string().optional().describe("Specifies the key by which the result collection should be ordered ($orderby)"),
  })
  .strict();

const policySchema = z.object(policyFields).strict();
const policyWithBodySchema = z.object({ ...policyFields, body: policyInputSchema }).strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "" : typeof data === "string" ? data : JSON.stringify(data);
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
      name: "content_key_policies_list",
      description: "Lists the Content Key Policies in the Media Services account (GET contentKeyPolicies).",
      method: "GET",
      path: POLICIES_PATH,
      operationId: "ContentKeyPolicies_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ContentKeyPolicyCollection> =>
          client.listContentKeyPolicies(parsed)
        ),
    },
    {
      name: "content_key_policies_delete",
      description: "Deletes a Content Key Policy in the Media Services account (DELETE contentKeyPolicies/{name}).",
      method: "DELETE",
      path: POLICY_PATH,
      operationId: "ContentKeyPolicies_Delete",
      inputSchema: policySchema,
      handler: (input) => run(policySchema, input, async (parsed): Promise<string> => {
        await client.deleteContentKeyPolicy(parsed);
        return "deleted";
      }),
    },
    {
      name: "content_key_policies_get",
      description: "Gets the details of a Content Key Policy in the Media Services account (GET contentKeyPolicies/{name}).",
      method: "GET",
      path: POLICY_PATH,
      operationId: "ContentKeyPolicies_Get",
      inputSchema: policySchema,
      handler: (input) =>
        run(policySchema, input, async (parsed): Promise<ContentKeyPolicy> => client.getContentKeyPolicy(parsed)),
    },
    {
      name: "content_key_policies_update",
      description: "Updates an existing Content Key Policy in the Media Services account (PATCH contentKeyPolicies/{name}).",
      method: "PATCH",
      path: POLICY_PATH,
      operationId: "ContentKeyPolicies_Update",
      inputSchema: policyWithBodySchema,
      handler: (input) =>
        run(policyWithBodySchema, input, async (parsed): Promise<ContentKeyPolicy> =>
          client.updateContentKeyPolicy(parsed, parsed.body as ContentKeyPolicyInput)
        ),
    },
    {
      name: "content_key_policies_create_or_update",
      description: "Creates or updates a Content Key Policy in the Media Services account (PUT contentKeyPolicies/{name}).",
      method: "PUT",
      path: POLICY_PATH,
      operationId: "ContentKeyPolicies_CreateOrUpdate",
      inputSchema: policyWithBodySchema,
      handler: (input) =>
        run(policyWithBodySchema, input, async (parsed): Promise<ContentKeyPolicy> =>
          client.createOrUpdateContentKeyPolicy(parsed, parsed.body as ContentKeyPolicyInput)
        ),
    },
    {
      name: "content_key_policies_get_policy_properties_with_secrets",
      description:
        "Gets a Content Key Policy including secret values (POST contentKeyPolicies/{name}/getPolicyPropertiesWithSecrets).",
      method: "POST",
      path: POLICY_SECRETS_PATH,
      operationId: "ContentKeyPolicies_GetPolicyPropertiesWithSecrets",
      inputSchema: policySchema,
      handler: (input) =>
        run(policySchema, input, async (parsed): Promise<ContentKeyPolicyProperties> =>
          client.getPolicyPropertiesWithSecrets(parsed)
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
