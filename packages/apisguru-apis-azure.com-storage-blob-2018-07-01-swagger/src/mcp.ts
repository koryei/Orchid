import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BlobContainer,
  type BlobServiceProperties,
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

/** The advertised shape of one MCP tool. */
export interface McpToolDescriptor {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Storage Blob API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolDescriptor[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-storage-blob-2018-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const CONTAINERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/blobServices/default/containers";
const CONTAINER_PATH = `${CONTAINERS_PATH}/{containerName}`;
const POLICY_PATH = `${CONTAINER_PATH}/immutabilityPolicies/{immutabilityPolicyName}`;
const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/blobServices/{BlobServicesName}";
const LEASE_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/blobServices/default/containers/{containerName}/lease";

const subscriptionId = z.string().min(1).describe("The ID of the target subscription.");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .describe("The name of the resource group within the user's subscription (case insensitive).");
const accountName = z
  .string()
  .min(3)
  .max(24)
  .describe("The storage account name: 3-24 characters, numbers and lower-case letters only.");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("The API version to use for this operation (defaults to 2018-07-01).");
const containerName = z
  .string()
  .min(3)
  .max(63)
  .describe("The blob container name: 3-63 characters of numbers, lower-case letters and dashes.");
const immutabilityPolicyName = z
  .literal("default")
  .describe("The immutability policy name, which must be 'default'.");
const ifMatch = z
  .string()
  .min(1)
  .describe("The entity state (ETag) of the immutability policy; \"*\" matches any existing policy.");

const accountScope = z.object({ subscriptionId, resourceGroupName, accountName, apiVersion }).strict();
const containerScope = accountScope
  .extend({ containerName })
  .strict()
  .describe("Storage account scope narrowed to one blob container.");
const policyScope = containerScope.extend({ immutabilityPolicyName }).strict();

const containerPropertiesSchema = z
  .object({
    hasImmutabilityPolicy: z.boolean().optional().describe("Set by SRP when an immutability policy exists."),
    hasLegalHold: z.boolean().optional().describe("Set by SRP when at least one legal hold tag exists."),
    immutabilityPolicy: z
      .object({
        etag: z.string().optional(),
        properties: z
          .object({
            immutabilityPeriodSinceCreationInDays: z.number().int(),
            state: z.enum(["Locked", "Unlocked"]).optional(),
          })
          .optional(),
        updateHistory: z.array(z.object({}).passthrough()).optional(),
      })
      .optional(),
    lastModifiedTime: z.string().optional(),
    leaseDuration: z.enum(["Infinite", "Fixed"]).optional(),
    leaseState: z.enum(["Available", "Leased", "Expired", "Breaking", "Broken"]).optional(),
    leaseStatus: z.enum(["Locked", "Unlocked"]).optional(),
    legalHold: z
      .object({
        hasLegalHold: z.boolean().optional(),
        tags: z.array(z.object({}).passthrough()).optional(),
      })
      .optional(),
    metadata: z.record(z.string()).optional().describe("Name-value metadata of the container."),
    publicAccess: z.enum(["Container", "Blob", "None"]).optional().describe("Public access level."),
  })
  .passthrough();

const blobContainerSchema = z
  .object({
    id: z.string().optional().describe("Fully qualified resource id (read only)."),
    name: z.string().optional().describe("Resource name (read only)."),
    type: z.string().optional().describe("Resource type (read only)."),
    etag: z.string().optional().describe("Resource ETag (read only)."),
    properties: containerPropertiesSchema.optional(),
  })
  .passthrough()
  .describe("Properties of the blob container.");

const immutabilityPolicySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        immutabilityPeriodSinceCreationInDays: z.number().int().describe("Immutability period in days."),
        state: z.enum(["Locked", "Unlocked"]).optional(),
      })
      .describe("The immutability policy properties."),
  })
  .passthrough()
  .describe("The ImmutabilityPolicy properties of a blob container.");

const legalHoldSchema = z
  .object({
    hasLegalHold: z.boolean().optional().describe("Set by SRP when at least one legal hold tag exists."),
    tags: z
      .array(z.string().min(3).max(23))
      .describe("Each tag is 3-23 alphanumeric characters, normalized to lower case by SRP."),
  })
  .strict()
  .describe("The LegalHold property of a blob container.");

const blobServicePropertiesSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        cors: z
          .object({
            corsRules: z
              .array(
                z
                  .object({
                    allowedOrigins: z.array(z.string()),
                    allowedMethods: z.array(
                      z.enum(["DELETE", "GET", "HEAD", "MERGE", "POST", "OPTIONS", "PUT"])
                    ),
                    maxAgeInSeconds: z.number().int(),
                    exposedHeaders: z.array(z.string()),
                    allowedHeaders: z.array(z.string()),
                  })
                  .strict()
              )
              .max(5)
              .optional(),
          })
          .optional(),
        defaultServiceVersion: z.string().optional(),
        deleteRetentionPolicy: z
          .object({
            days: z.number().int().min(1).max(365).optional(),
            enabled: z.boolean().optional(),
          })
          .optional(),
      })
      .optional(),
  })
  .passthrough();

const leaseRequestSchema = z
  .object({
    action: z.enum(["Acquire", "Renew", "Change", "Release", "Break"]).describe("Specifies the lease action."),
    breakPeriod: z.number().int().min(0).max(60).optional().describe("For a break action, seconds to wait."),
    leaseDuration: z.number().int().optional().describe("Required for acquire; -1 means infinite."),
    leaseId: z.string().optional().describe("Identifies the lease (GUID string)."),
    proposedLeaseId: z.string().optional().describe("Optional for acquire, required for change."),
  })
  .strict();

const policyOptional = z
  .object({
    ifMatch: z
      .string()
      .optional()
      .describe("The ETag of the policy; \"*\" applies only when a policy already exists."),
    policy: immutabilityPolicySchema.optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "{}" : typeof data === "string" ? data : JSON.stringify(data);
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "blob_containers_list",
      description:
        "Lists all blob containers of a storage account (no prefix filter, no continuation token).",
      method: "GET",
      path: CONTAINERS_PATH,
      operationId: "BlobContainers_List",
      inputSchema: accountScope,
      handler: (input) =>
        run(accountScope, input, async (scope): Promise<ListContainerItems> => client.listContainers(scope)),
    },
    {
      name: "blob_containers_create",
      description: "Creates a new blob container under the specified account.",
      method: "PUT",
      path: CONTAINER_PATH,
      operationId: "BlobContainers_Create",
      inputSchema: containerScope.extend({ container: blobContainerSchema }).strict(),
      handler: (input) =>
        run(
          containerScope.extend({ container: blobContainerSchema }).strict(),
          input,
          async (parsed): Promise<BlobContainer> => client.createContainer(parsed, parsed.container)
        ),
    },
    {
      name: "blob_containers_get",
      description: "Gets the properties of a specified blob container.",
      method: "GET",
      path: CONTAINER_PATH,
      operationId: "BlobContainers_Get",
      inputSchema: containerScope,
      handler: (input) =>
        run(containerScope, input, async (scope): Promise<BlobContainer> => client.getContainer(scope)),
    },
    {
      name: "blob_containers_update",
      description: "Updates container properties; properties not mentioned stay unchanged.",
      method: "PATCH",
      path: CONTAINER_PATH,
      operationId: "BlobContainers_Update",
      inputSchema: containerScope.extend({ container: blobContainerSchema }).strict(),
      handler: (input) =>
        run(
          containerScope.extend({ container: blobContainerSchema }).strict(),
          input,
          async (parsed): Promise<BlobContainer> => client.updateContainer(parsed, parsed.container)
        ),
    },
    {
      name: "blob_containers_delete",
      description: "Deletes the specified blob container under its account.",
      method: "DELETE",
      path: CONTAINER_PATH,
      operationId: "BlobContainers_Delete",
      inputSchema: containerScope,
      handler: (input) => run(containerScope, input, async (scope): Promise<void> => client.deleteContainer(scope)),
    },
    {
      name: "blob_containers_clear_legal_hold",
      description: "Clears the specified legal hold tags; clearing a missing tag is idempotent.",
      method: "POST",
      path: `${CONTAINER_PATH}/clearLegalHold`,
      operationId: "BlobContainers_ClearLegalHold",
      inputSchema: containerScope.extend({ legalHold: legalHoldSchema }).strict(),
      handler: (input) =>
        run(
          containerScope.extend({ legalHold: legalHoldSchema }).strict(),
          input,
          async (parsed): Promise<LegalHold> => client.clearLegalHold(parsed, parsed.legalHold)
        ),
    },
    {
      name: "blob_containers_set_legal_hold",
      description: "Appends legal hold tags without clearing tags that are not mentioned.",
      method: "POST",
      path: `${CONTAINER_PATH}/setLegalHold`,
      operationId: "BlobContainers_SetLegalHold",
      inputSchema: containerScope.extend({ legalHold: legalHoldSchema }).strict(),
      handler: (input) =>
        run(
          containerScope.extend({ legalHold: legalHoldSchema }).strict(),
          input,
          async (parsed): Promise<LegalHold> => client.setLegalHold(parsed, parsed.legalHold)
        ),
    },
    {
      name: "blob_containers_extend_immutability_policy",
      description: "Extends the immutability period of a locked immutability policy; If-Match is required.",
      method: "POST",
      path: `${CONTAINER_PATH}/immutabilityPolicies/default/extend`,
      operationId: "BlobContainers_ExtendImmutabilityPolicy",
      inputSchema: containerScope
        .extend({ ifMatch, policy: immutabilityPolicySchema.optional() })
        .strict(),
      handler: (input) =>
        run(
          containerScope.extend({ ifMatch, policy: immutabilityPolicySchema.optional() }).strict(),
          input,
          async (parsed): Promise<ImmutabilityPolicy> =>
            client.extendImmutabilityPolicy(parsed, parsed.ifMatch, parsed.policy)
        ),
    },
    {
      name: "blob_containers_lock_immutability_policy",
      description: "Locks an immutability policy so that only extend remains allowed; If-Match is required.",
      method: "POST",
      path: `${CONTAINER_PATH}/immutabilityPolicies/default/lock`,
      operationId: "BlobContainers_LockImmutabilityPolicy",
      inputSchema: containerScope.extend({ ifMatch }).strict(),
      handler: (input) =>
        run(
          containerScope.extend({ ifMatch }).strict(),
          input,
          async (parsed): Promise<ImmutabilityPolicy> => client.lockImmutabilityPolicy(parsed, parsed.ifMatch)
        ),
    },
    {
      name: "blob_containers_get_immutability_policy",
      description: "Gets the existing immutability policy together with its ETag.",
      method: "GET",
      path: POLICY_PATH,
      operationId: "BlobContainers_GetImmutabilityPolicy",
      inputSchema: policyScope.extend({ ifMatch: ifMatch.optional() }).strict(),
      handler: (input) =>
        run(
          policyScope.extend({ ifMatch: ifMatch.optional() }).strict(),
          input,
          async (parsed): Promise<ImmutabilityPolicy> =>
            client.getImmutabilityPolicy(parsed, parsed.ifMatch === undefined ? {} : { ifMatch: parsed.ifMatch })
        ),
    },
    {
      name: "blob_containers_create_or_update_immutability_policy",
      description: "Creates or updates an unlocked immutability policy.",
      method: "PUT",
      path: POLICY_PATH,
      operationId: "BlobContainers_CreateOrUpdateImmutabilityPolicy",
      inputSchema: policyScope.extend(policyOptional.shape).strict(),
      handler: (input) =>
        run(
          policyScope.extend(policyOptional.shape).strict(),
          input,
          async (parsed): Promise<ImmutabilityPolicy> =>
            client.createOrUpdateImmutabilityPolicy(
              parsed,
              parsed.policy,
              parsed.ifMatch === undefined ? {} : { ifMatch: parsed.ifMatch }
            )
        ),
    },
    {
      name: "blob_containers_delete_immutability_policy",
      description: "Aborts an unlocked immutability policy; deleting a locked policy is not allowed.",
      method: "DELETE",
      path: POLICY_PATH,
      operationId: "BlobContainers_DeleteImmutabilityPolicy",
      inputSchema: policyScope.extend({ ifMatch }).strict(),
      handler: (input) =>
        run(
          policyScope.extend({ ifMatch }).strict(),
          input,
          async (parsed): Promise<ImmutabilityPolicy> => client.deleteImmutabilityPolicy(parsed, parsed.ifMatch)
        ),
    },
    {
      name: "blob_services_get_service_properties",
      description: "Gets the blob service properties of a storage account, including CORS rules.",
      method: "GET",
      path: SERVICE_PATH,
      operationId: "BlobServices_GetServiceProperties",
      inputSchema: accountScope.extend({ blobServicesName: z.literal("default").optional() }).strict(),
      handler: (input) =>
        run(
          accountScope.extend({ blobServicesName: z.literal("default").optional() }).strict(),
          input,
          async (scope): Promise<BlobServiceProperties> => client.getBlobServiceProperties(scope)
        ),
    },
    {
      name: "blob_services_set_service_properties",
      description: "Sets the blob service properties of a storage account, including CORS rules.",
      method: "PUT",
      path: SERVICE_PATH,
      operationId: "BlobServices_SetServiceProperties",
      inputSchema: accountScope
        .extend({
          blobServicesName: z.literal("default").optional(),
          blobServiceProperties: blobServicePropertiesSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          accountScope
            .extend({
              blobServicesName: z.literal("default").optional(),
              blobServiceProperties: blobServicePropertiesSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<BlobServiceProperties> =>
            client.setBlobServiceProperties(parsed, parsed.blobServiceProperties)
        ),
    },
    {
      name: "blob_containers_lease",
      description: "Establishes and manages a lock on a container for delete operations.",
      method: "POST",
      path: LEASE_PATH,
      operationId: "BlobContainers_Lease",
      inputSchema: containerScope.extend({ leaseRequest: leaseRequestSchema }).strict(),
      handler: (input) =>
        run(
          containerScope.extend({ leaseRequest: leaseRequestSchema }).strict(),
          input,
          async (parsed): Promise<LeaseContainerResponse> =>
            client.leaseContainer(parsed, parsed.leaseRequest as LeaseContainerRequest)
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
