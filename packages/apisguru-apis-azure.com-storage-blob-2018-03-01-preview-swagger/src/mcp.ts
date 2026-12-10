import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BlobContainer,
  type ClientOptions,
  type ImmutabilityPolicy,
  type LeaseContainerRequest,
  type LeaseContainerResponse,
  type LegalHold,
  type ListContainerItems,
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

/** Semantic MCP server exposing every operation of the Azure Storage Blob API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-storage-blob-2018-03-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const CONTAINERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/blobServices/default/containers";
const CONTAINER_PATH = `${CONTAINERS_PATH}/{containerName}`;
const POLICY_PATH = `${CONTAINER_PATH}/immutabilityPolicies/{immutabilityPolicyName}`;
const LEASE_PATH = `/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/blobServices/default/containers/{containerName}/lease`;

const accountScopeSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("The ID of the target subscription"),
    resourceGroupName: z
      .string()
      .min(1)
      .max(90)
      .describe("The name of the resource group within the user's subscription"),
    accountName: z
      .string()
      .min(3)
      .max(24)
      .describe("The name of the storage account within the resource group"),
  })
  .strict();

const containerScopeSchema = accountScopeSchema
  .extend({
    containerName: z
      .string()
      .min(3)
      .max(63)
      .describe("The name of the blob container within the storage account"),
  })
  .strict();

const policyScopeSchema = containerScopeSchema
  .extend({
    immutabilityPolicyName: z.literal("default").describe("The immutability policy name, always 'default'"),
  })
  .strict();

const ifMatchSchema = z
  .string()
  .min(1)
  .describe("ETag of the immutability policy, '*' matches any existing policy");

const containerPropertiesSchema = z
  .object({
    metadata: z.record(z.string()).optional().describe("Name-value pairs associated with the container"),
    publicAccess: z.enum(["Container", "Blob", "None"]).optional().describe("Public access level"),
  })
  .strict();

const containerBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: containerPropertiesSchema.optional(),
  })
  .strict();

const legalHoldBodySchema = z
  .object({
    tags: z
      .array(z.string().min(3).max(23))
      .min(1)
      .describe("Legal hold tags, each 3 to 23 alphanumeric characters"),
  })
  .strict();

const immutabilityPolicyBodySchema = z
  .object({
    properties: z
      .object({
        immutabilityPeriodSinceCreationInDays: z
          .number()
          .int()
          .min(0)
          .describe("The immutability period in days since policy creation"),
      })
      .strict(),
  })
  .strict();

const leaseBodySchema = z
  .object({
    action: z.enum(["Acquire", "Renew", "Change", "Release", "Break"]).describe("The lease action"),
    breakPeriod: z.number().int().min(0).max(60).optional().describe("Proposed lease duration on break"),
    leaseDuration: z.number().int().optional().describe("Lease duration in seconds, or -1 for infinite"),
    leaseId: z.string().optional().describe("Identifies the lease"),
    proposedLeaseId: z.string().optional().describe("Proposed lease ID, required for change"),
  })
  .strict();

const listContainersSchema = accountScopeSchema;
const getContainerSchema = containerScopeSchema;
const createContainerSchema = containerScopeSchema.extend({ body: containerBodySchema }).strict();
const updateContainerSchema = containerScopeSchema.extend({ body: containerBodySchema }).strict();
const deleteContainerSchema = containerScopeSchema;
const setLegalHoldSchema = containerScopeSchema.extend({ body: legalHoldBodySchema }).strict();
const clearLegalHoldSchema = containerScopeSchema.extend({ body: legalHoldBodySchema }).strict();
const getPolicySchema = policyScopeSchema.extend({ ifMatch: ifMatchSchema.optional() }).strict();
const createPolicySchema = policyScopeSchema
  .extend({ ifMatch: ifMatchSchema.optional(), body: immutabilityPolicyBodySchema.optional() })
  .strict();
const deletePolicySchema = policyScopeSchema.extend({ ifMatch: ifMatchSchema }).strict();
const lockPolicySchema = containerScopeSchema.extend({ ifMatch: ifMatchSchema }).strict();
const extendPolicySchema = containerScopeSchema
  .extend({ ifMatch: ifMatchSchema, body: immutabilityPolicyBodySchema.optional() })
  .strict();
const leaseSchema = containerScopeSchema.extend({ body: leaseBodySchema }).strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "ok" : typeof data === "string" ? data : JSON.stringify(data);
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
      name: "blob_containers_list",
      description: "List every blob container of a storage account (GET containers).",
      method: "GET",
      path: CONTAINERS_PATH,
      operationId: "BlobContainers_List",
      inputSchema: listContainersSchema,
      handler: (input) =>
        run(listContainersSchema, input, async (parsed): Promise<ListContainerItems> =>
          client.listContainers(parsed)
        ),
    },
    {
      name: "blob_containers_get",
      description: "Get the properties of a single blob container.",
      method: "GET",
      path: CONTAINER_PATH,
      operationId: "BlobContainers_Get",
      inputSchema: getContainerSchema,
      handler: (input) =>
        run(getContainerSchema, input, async (parsed): Promise<BlobContainer> =>
          client.getContainer(parsed)
        ),
    },
    {
      name: "blob_containers_create",
      description: "Create a new blob container described by the request body.",
      method: "PUT",
      path: CONTAINER_PATH,
      operationId: "BlobContainers_Create",
      inputSchema: createContainerSchema,
      handler: (input) =>
        run(createContainerSchema, input, async (parsed): Promise<BlobContainer> =>
          client.createContainer(parsed, parsed.body)
        ),
    },
    {
      name: "blob_containers_update",
      description: "Update the properties of an existing blob container.",
      method: "PATCH",
      path: CONTAINER_PATH,
      operationId: "BlobContainers_Update",
      inputSchema: updateContainerSchema,
      handler: (input) =>
        run(updateContainerSchema, input, async (parsed): Promise<BlobContainer> =>
          client.updateContainer(parsed, parsed.body)
        ),
    },
    {
      name: "blob_containers_delete",
      description: "Delete a blob container under its storage account.",
      method: "DELETE",
      path: CONTAINER_PATH,
      operationId: "BlobContainers_Delete",
      inputSchema: deleteContainerSchema,
      handler: (input) =>
        run(deleteContainerSchema, input, async (parsed): Promise<void> => client.deleteContainer(parsed)),
    },
    {
      name: "blob_containers_set_legal_hold",
      description: "Set legal hold tags on a blob container, appending to existing tags.",
      method: "POST",
      path: `${CONTAINER_PATH}/setLegalHold`,
      operationId: "BlobContainers_SetLegalHold",
      inputSchema: setLegalHoldSchema,
      handler: (input) =>
        run(setLegalHoldSchema, input, async (parsed): Promise<LegalHold> =>
          client.setLegalHold(parsed, { tags: parsed.body.tags })
        ),
    },
    {
      name: "blob_containers_clear_legal_hold",
      description: "Clear the given legal hold tags from a blob container (idempotent).",
      method: "POST",
      path: `${CONTAINER_PATH}/clearLegalHold`,
      operationId: "BlobContainers_ClearLegalHold",
      inputSchema: clearLegalHoldSchema,
      handler: (input) =>
        run(clearLegalHoldSchema, input, async (parsed): Promise<LegalHold> =>
          client.clearLegalHold(parsed, { tags: parsed.body.tags })
        ),
    },
    {
      name: "blob_containers_get_immutability_policy",
      description: "Get the existing immutability policy of a blob container.",
      method: "GET",
      path: POLICY_PATH,
      operationId: "BlobContainers_GetImmutabilityPolicy",
      inputSchema: getPolicySchema,
      handler: (input) =>
        run(getPolicySchema, input, async (parsed): Promise<ImmutabilityPolicy> =>
          client.getImmutabilityPolicy(parsed, { ifMatch: parsed.ifMatch })
        ),
    },
    {
      name: "blob_containers_create_or_update_immutability_policy",
      description: "Create or update an unlocked immutability policy of a blob container.",
      method: "PUT",
      path: POLICY_PATH,
      operationId: "BlobContainers_CreateOrUpdateImmutabilityPolicy",
      inputSchema: createPolicySchema,
      handler: (input) =>
        run(createPolicySchema, input, async (parsed): Promise<ImmutabilityPolicy> => {
          const body =
            parsed.body === undefined
              ? undefined
              : {
                  properties: {
                    immutabilityPeriodSinceCreationInDays:
                      parsed.body.properties.immutabilityPeriodSinceCreationInDays,
                  },
                };
          return client.createOrUpdateImmutabilityPolicy(parsed, { ifMatch: parsed.ifMatch, body });
        }),
    },
    {
      name: "blob_containers_delete_immutability_policy",
      description: "Abort an unlocked immutability policy; requires an If-Match ETag.",
      method: "DELETE",
      path: POLICY_PATH,
      operationId: "BlobContainers_DeleteImmutabilityPolicy",
      inputSchema: deletePolicySchema,
      handler: (input) =>
        run(deletePolicySchema, input, async (parsed): Promise<ImmutabilityPolicy> =>
          client.deleteImmutabilityPolicy(parsed, { ifMatch: parsed.ifMatch })
        ),
    },
    {
      name: "blob_containers_lock_immutability_policy",
      description: "Lock the immutability policy of a blob container; requires an If-Match ETag.",
      method: "POST",
      path: `${CONTAINER_PATH}/immutabilityPolicies/default/lock`,
      operationId: "BlobContainers_LockImmutabilityPolicy",
      inputSchema: lockPolicySchema,
      handler: (input) =>
        run(lockPolicySchema, input, async (parsed): Promise<ImmutabilityPolicy> =>
          client.lockImmutabilityPolicy(parsed, { ifMatch: parsed.ifMatch })
        ),
    },
    {
      name: "blob_containers_extend_immutability_policy",
      description: "Extend the immutability period of a locked policy; requires an If-Match ETag.",
      method: "POST",
      path: `${CONTAINER_PATH}/immutabilityPolicies/default/extend`,
      operationId: "BlobContainers_ExtendImmutabilityPolicy",
      inputSchema: extendPolicySchema,
      handler: (input) =>
        run(extendPolicySchema, input, async (parsed): Promise<ImmutabilityPolicy> => {
          const body =
            parsed.body === undefined
              ? undefined
              : {
                  properties: {
                    immutabilityPeriodSinceCreationInDays:
                      parsed.body.properties.immutabilityPeriodSinceCreationInDays,
                  },
                };
          return client.extendImmutabilityPolicy(parsed, { ifMatch: parsed.ifMatch, body });
        }),
    },
    {
      name: "blob_containers_lease",
      description: "Acquire, renew, change, release or break a lease on a blob container.",
      method: "POST",
      path: LEASE_PATH,
      operationId: "BlobContainers_Lease",
      inputSchema: leaseSchema,
      handler: (input) =>
        run(leaseSchema, input, async (parsed): Promise<LeaseContainerResponse> =>
          client.leaseContainer(parsed, parsed.body as LeaseContainerRequest)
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
