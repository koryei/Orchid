import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ManagementPolicyName,
  type StorageAccountManagementPolicies,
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

/** Semantic MCP server exposing every operation of the Storage Management Policies RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-storage-managementpolicy-2018-03-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const POLICY_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.Storage/storageAccounts/{accountName}" +
  "/managementPolicies/{managementPolicyName}";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-03-01-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The ID of the target subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/)
  .describe("The name of the resource group within the user's subscription. The name is case insensitive.");

const accountNameSchema = z
  .string()
  .min(3)
  .max(24)
  .describe(
    "The name of the storage account within the specified resource group. Storage account names must be between 3 and 24 characters in length and use numbers and lower-case letters only."
  );

const managementPolicyNameSchema = z
  .enum(["default"])
  .describe("The name of the Storage Account Management Policy. It should always be 'default'");

const policyPathParamsSchema = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  accountName: accountNameSchema,
  managementPolicyName: managementPolicyNameSchema,
  apiVersion: apiVersionSchema,
};

const managementPolicyReadSchema = z.object(policyPathParamsSchema).strict();

const managementPolicyWriteSchema = z
  .object({
    ...policyPathParamsSchema,
    body: z
      .object({
        properties: z
          .object({
            policy: z
              .record(z.string(), z.unknown())
              .optional()
              .describe("The Storage Account ManagementPolicies Rules, in JSON format."),
          })
          .strict()
          .optional(),
      })
      .strict()
      .describe("The data policy rules to set to a storage account."),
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
      name: "management_policies_get",
      description:
        "Gets the data policy rules associated with the specified storage account from GET " +
        `${POLICY_PATH}.`,
      method: "GET",
      path: POLICY_PATH,
      operationId: "ManagementPolicies_Get",
      inputSchema: managementPolicyReadSchema,
      handler: (input) =>
        run(
          managementPolicyReadSchema,
          input,
          async (parsed): Promise<StorageAccountManagementPolicies> =>
            client.managementPoliciesGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              managementPolicyName: parsed.managementPolicyName as ManagementPolicyName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "management_policies_create_or_update",
      description:
        "Sets the data policy rules associated with the specified storage account from PUT " +
        `${POLICY_PATH}.`,
      method: "PUT",
      path: POLICY_PATH,
      operationId: "ManagementPolicies_CreateOrUpdate",
      inputSchema: managementPolicyWriteSchema,
      handler: (input) =>
        run(
          managementPolicyWriteSchema,
          input,
          async (parsed): Promise<StorageAccountManagementPolicies> =>
            client.managementPoliciesCreateOrUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              managementPolicyName: parsed.managementPolicyName as ManagementPolicyName,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
        ),
    },
    {
      name: "management_policies_delete",
      description:
        "Deletes the data policy rules associated with the specified storage account from DELETE " +
        `${POLICY_PATH}.`,
      method: "DELETE",
      path: POLICY_PATH,
      operationId: "ManagementPolicies_Delete",
      inputSchema: managementPolicyReadSchema,
      handler: (input) =>
        run(
          managementPolicyReadSchema,
          input,
          async (parsed): Promise<undefined> =>
            client.managementPoliciesDelete({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              managementPolicyName: parsed.managementPolicyName as ManagementPolicyName,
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
