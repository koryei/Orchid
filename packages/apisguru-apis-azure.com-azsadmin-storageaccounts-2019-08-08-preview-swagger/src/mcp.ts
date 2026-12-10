import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type StorageAccount,
  type StorageAccountList,
  type UndeleteStorageAccount,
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

/** Semantic MCP server exposing every operation of the Storage Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-storageaccounts-2019-08-08-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription Id, e.g. 9ad61516-995c-4873-a21f-7e44904f0ed2");
const locationSchema = z.string().min(1).describe("Resource location, e.g. local");
const accountIdSchema = z
  .string()
  .min(1)
  .describe("Internal storage account ID, which is not visible to tenant");

const reclaimSchema = z
  .object({ subscriptionId: subscriptionIdSchema, location: locationSchema })
  .strict();

const listSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    filter: z.string().optional().describe("Filter string passed as the $filter query parameter"),
    summary: z
      .boolean()
      .optional()
      .describe("Switch for whether summary or detailed information is returned"),
  })
  .strict();

const getSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    accountId: accountIdSchema,
  })
  .strict();

const undeleteSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    accountId: accountIdSchema,
    newAccountName: z
      .string()
      .min(1)
      .optional()
      .describe("New storage account name used when undeleting the storage account"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "OK" }] };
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
      name: "storage_accounts_reclaim_storage_capacity",
      description:
        "Start reclaiming storage capacity on deleted storage objects for a subscription location (POST .../reclaimStorageCapacity).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage.Admin/locations/{location}/reclaimStorageCapacity",
      operationId: "StorageAccounts_ReclaimStorageCapacity",
      inputSchema: reclaimSchema,
      handler: (input) =>
        run(reclaimSchema, input, async (parsed): Promise<void> => {
          await client.reclaimStorageCapacity({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
          });
        }),
    },
    {
      name: "storage_accounts_list",
      description:
        "Return the pageable list of storage accounts for a subscription location (GET .../storageaccounts).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage.Admin/locations/{location}/storageaccounts",
      operationId: "StorageAccounts_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<StorageAccountList> =>
          client.listStorageAccounts({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            filter: parsed.filter,
            summary: parsed.summary,
          })
        ),
    },
    {
      name: "storage_accounts_get",
      description:
        "Return a single storage account by internal account id (GET .../storageaccounts/{accountId}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage.Admin/locations/{location}/storageaccounts/{accountId}",
      operationId: "StorageAccounts_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<StorageAccount> =>
          client.getStorageAccount({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            accountId: parsed.accountId,
          })
        ),
    },
    {
      name: "storage_accounts_undelete",
      description:
        "Undelete a deleted storage account, optionally renaming it (POST .../storageaccounts/{accountId}/undelete).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage.Admin/locations/{location}/storageaccounts/{accountId}/undelete",
      operationId: "StorageAccounts_Undelete",
      inputSchema: undeleteSchema,
      handler: (input) =>
        run(undeleteSchema, input, async (parsed): Promise<UndeleteStorageAccount | undefined> =>
          client.undeleteStorageAccount({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            accountId: parsed.accountId,
            newAccountName: parsed.newAccountName,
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
