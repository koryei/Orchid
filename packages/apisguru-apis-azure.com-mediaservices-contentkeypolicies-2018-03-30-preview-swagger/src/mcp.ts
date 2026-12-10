import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ContentKeyPolicy,
  type ContentKeyPolicyCollection,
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

/** Semantic MCP server exposing every operation of the Content Key Policies API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "apisguru-apis-azure.com-mediaservices-contentkeypolicies-2018-03-30-preview-swagger";
const SERVER_VERSION = "0.0.1";

const ACCOUNT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.Media/mediaServices/{accountName}/contentKeyPolicies";

const POLICY_PATH = `${ACCOUNT_PATH}/{contentKeyPolicyName}`;

const accountFields = {
  subscriptionId: z
    .string()
    .min(1)
    .describe("The unique identifier for a Microsoft Azure subscription."),
  resourceGroupName: z
    .string()
    .min(1)
    .describe("The name of the resource group within the Azure subscription."),
  accountName: z.string().min(1).describe("The Media Services account name."),
  apiVersion: z
    .string()
    .min(1)
    .optional()
    .describe("The Version of the API to be used with the client request."),
};

const policyFields = {
  ...accountFields,
  contentKeyPolicyName: z.string().min(1).describe("The Content Key Policy name."),
};

const listSchema = z
  .object({
    ...accountFields,
    filter: z
      .string()
      .min(1)
      .optional()
      .describe(
        "Restricts the set of items returned, e.g. properties/lastModified gt 2016-06-01 and properties/created lt 2013-07-01."
      ),
    top: z
      .number()
      .int()
      .nonnegative()
      .optional()
      .describe(
        "Non-negative integer limiting the number of items returned from the collection."
      ),
    orderby: z
      .string()
      .min(1)
      .optional()
      .describe(
        "The key by which the result collection should be ordered, e.g. properties/lastModified."
      ),
  })
  .strict();

const policySchema = z.object(policyFields).strict();

const policyOptionSchema = z
  .object({
    name: z.string().optional().describe("The Policy Option description."),
    policyOptionId: z.string().optional().describe("The legacy Policy Option ID (read-only)."),
    configuration: z
      .object({ "@odata.type": z.string().min(1) })
      .passthrough()
      .describe("The key delivery configuration of the option."),
    restriction: z
      .object({ "@odata.type": z.string().min(1) })
      .passthrough()
      .describe("The key delivery restriction of the option."),
  })
  .strict();

const policyBodySchema = z
  .object({
    id: z.string().optional().describe("Fully qualified resource ID for the resource."),
    name: z.string().optional().describe("The name of the resource."),
    type: z.string().optional().describe("The type of the resource."),
    properties: z
      .object({
        created: z.string().optional().describe("The creation date of the Policy (read-only)."),
        description: z.string().optional().describe("A description for the Policy."),
        lastModified: z
          .string()
          .optional()
          .describe("The last modified date of the Policy (read-only)."),
        policyId: z.string().optional().describe("The legacy Policy ID (read-only)."),
        options: z.array(policyOptionSchema).min(1).describe("The Key Policy options."),
      })
      .strict()
      .describe("The Content Key Policy properties."),
  })
  .strict();

const policyWriteSchema = z
  .object({
    ...policyFields,
    body: policyBodySchema.describe("The request parameters."),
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
      name: "content_key_policies_list",
      description:
        "Lists the Content Key Policies in the Media Services account, with optional $filter, $top and $orderby.",
      method: "GET",
      path: ACCOUNT_PATH,
      operationId: "ContentKeyPolicies_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ContentKeyPolicyCollection> =>
          client.contentKeyPoliciesList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            filter: parsed.filter,
            top: parsed.top,
            orderby: parsed.orderby,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "content_key_policies_delete",
      description: "Deletes a Content Key Policy in the Media Services account.",
      method: "DELETE",
      path: POLICY_PATH,
      operationId: "ContentKeyPolicies_Delete",
      inputSchema: policySchema,
      handler: (input) =>
        run(policySchema, input, async (parsed): Promise<undefined> =>
          client.contentKeyPoliciesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            contentKeyPolicyName: parsed.contentKeyPolicyName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "content_key_policies_get",
      description: "Gets the details of a Content Key Policy in the Media Services account.",
      method: "GET",
      path: POLICY_PATH,
      operationId: "ContentKeyPolicies_Get",
      inputSchema: policySchema,
      handler: (input) =>
        run(policySchema, input, async (parsed): Promise<ContentKeyPolicy> =>
          client.contentKeyPoliciesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            contentKeyPolicyName: parsed.contentKeyPolicyName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "content_key_policies_update",
      description: "Updates an existing Content Key Policy in the Media Services account.",
      method: "PATCH",
      path: POLICY_PATH,
      operationId: "ContentKeyPolicies_Update",
      inputSchema: policyWriteSchema,
      handler: (input) =>
        run(policyWriteSchema, input, async (parsed): Promise<ContentKeyPolicy> =>
          client.contentKeyPoliciesUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            contentKeyPolicyName: parsed.contentKeyPolicyName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "content_key_policies_create_or_update",
      description: "Creates or updates a Content Key Policy in the Media Services account.",
      method: "PUT",
      path: POLICY_PATH,
      operationId: "ContentKeyPolicies_CreateOrUpdate",
      inputSchema: policyWriteSchema,
      handler: (input) =>
        run(policyWriteSchema, input, async (parsed): Promise<ContentKeyPolicy> =>
          client.contentKeyPoliciesCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            contentKeyPolicyName: parsed.contentKeyPolicyName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "content_key_policies_get_policy_properties_with_secrets",
      description: "Gets a Content Key Policy including the secret values of its options.",
      method: "POST",
      path: `${POLICY_PATH}/getPolicyPropertiesWithSecrets`,
      operationId: "ContentKeyPolicies_GetPolicyPropertiesWithSecrets",
      inputSchema: policySchema,
      handler: (input) =>
        run(policySchema, input, async (parsed): Promise<ContentKeyPolicyProperties> =>
          client.contentKeyPoliciesGetPolicyPropertiesWithSecrets({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            contentKeyPolicyName: parsed.contentKeyPolicyName,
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
