import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BlobContainer,
  type BlobServiceItems,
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

/** Semantic MCP server exposing every operation of the Azure Storage Blob management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-storage-blob-2019-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const ACCOUNTS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}";
const CONTAINER_PATH = `${ACCOUNTS_PATH}/blobServices/default/containers/{containerName}`;
const POLICY_PATH = `${CONTAINER_PATH}/immutabilityPolicies/{immutabilityPolicyName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The ID of the target subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group within the user's subscription (case insensitive)");

const accountNameSchema = z
  .string()
  .min(3)
  .max(24)
  .regex(/^[a-z0-9]+$/)
  .describe("The name of the storage account (3-24 lowercase letters and numbers)");

const containerNameSchema = z
  .string()
  .min(3)
  .max(63)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .describe("The name of the blob container (3-63 lowercase letters, numbers and inner dashes)");

const immutabilityPolicyNameSchema = z
  .literal("default")
  .describe("The name of the blob container immutability policy, which must be 'default'");

const blobServicesNameSchema = z
  .literal("default")
  .describe("The name of the blob service within the storage account, which must be 'default'");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2019-04-01)");

const ifMatchSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The entity state (ETag) version to match; '*' applies only when the resource exists");

const requiredIfMatchSchema = z
  .string()
  .min(1)
  .describe("The entity state (ETag) version to match; '*' applies only when the resource exists");

const accountSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const containerBaseShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  accountName: accountNameSchema,
  containerName: containerNameSchema,
  apiVersion: apiVersionSchema,
};

const containerSchema = z.object(containerBaseShape).strict();

const policySchema = z
  .object({
    ...containerBaseShape,
    immutabilityPolicyName: immutabilityPolicyNameSchema,
    ifMatch: ifMatchSchema,
  })
  .strict();

const metadataSchema = z.record(z.string()).describe("A name-value pair to associate with the container");

const containerPropertiesSchema = z
  .object({
    metadata: metadataSchema.optional(),
    publicAccess: z
      .enum(["Container", "Blob", "None"])
      .optional()
      .describe("Specifies whether data in the container may be accessed publicly and the level of access"),
  })
  .strict();

const containerBodySchema = z
  .object({
    properties: containerPropertiesSchema.optional(),
  })
  .strict();

const legalHoldSchema = z
  .object({
    tags: z
      .array(z.string().min(3).max(23))
      .describe("Each tag is 3 to 23 alphanumeric characters and normalized to lower case at SRP"),
  })
  .strict();

const leaseSchema = z
  .object({
    action: z
      .enum(["Acquire", "Renew", "Change", "Release", "Break"])
      .describe("Specifies the lease action to perform"),
    breakPeriod: z
      .number()
      .int()
      .min(0)
      .max(60)
      .optional()
      .describe("For a break action, proposed duration the lease should continue before it is broken, in seconds"),
    leaseDuration: z
      .number()
      .int()
      .optional()
      .describe("Required for acquire: lease duration in seconds, or -1 for a lease that never expires"),
    leaseId: z.string().min(1).optional().describe("Identifies the lease, in any valid GUID string format"),
    proposedLeaseId: z
      .string()
      .min(1)
      .optional()
      .describe("Optional for acquire, required for change. Proposed lease ID in a GUID string format"),
  })
  .strict();

const immutabilityPolicyPropertySchema = z
  .object({
    immutabilityPeriodSinceCreationInDays: z
      .number()
      .int()
      .describe("The immutability period for the blobs in the container since the policy creation, in days"),
  })
  .strict();

const immutabilityPolicyBodySchema = z
  .object({
    properties: immutabilityPolicyPropertySchema,
  })
  .strict();

const corsRuleSchema = z
  .object({
    allowedHeaders: z.array(z.string()),
    allowedMethods: z.array(z.enum(["DELETE", "GET", "HEAD", "MERGE", "POST", "OPTIONS", "PUT"])),
    allowedOrigins: z.array(z.string()),
    exposedHeaders: z.array(z.string()),
    maxAgeInSeconds: z.number().int().min(0),
  })
  .strict();

const blobServicePropertiesBodySchema = z
  .object({
    properties: z
      .object({
        automaticSnapshotPolicyEnabled: z.boolean().optional(),
        changeFeed: z.object({ enabled: z.boolean().optional() }).strict().optional(),
        cors: z.object({ corsRules: z.array(corsRuleSchema).max(5).optional() }).strict().optional(),
        defaultServiceVersion: z.string().min(1).optional(),
        deleteRetentionPolicy: z
          .object({
            days: z.number().int().min(1).max(365).optional(),
            enabled: z.boolean().optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const listContainersSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    skipToken: z.string().min(1).optional().describe("Continuation token for the list operation"),
    maxPageSize: z
      .string()
      .min(1)
      .optional()
      .describe("Maximum number of containers that can be included in the list"),
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("When specified, only container names starting with the filter are listed"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const servicePropertiesSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    blobServicesName: blobServicesNameSchema.optional(),
    apiVersion: apiVersionSchema,
  })
  .strict();

const setServicePropertiesSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    blobServicesName: blobServicesNameSchema.optional(),
    properties: blobServicePropertiesBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const lockPolicySchema = z
  .object({
    ...containerBaseShape,
    ifMatch: requiredIfMatchSchema,
  })
  .strict();

const extendPolicySchema = z
  .object({
    ...containerBaseShape,
    ifMatch: requiredIfMatchSchema,
    policy: immutabilityPolicyBodySchema,
  })
  .strict();

const deletePolicySchema = z
  .object({
    ...containerBaseShape,
    immutabilityPolicyName: immutabilityPolicyNameSchema,
    ifMatch: requiredIfMatchSchema,
  })
  .strict();

const putPolicySchema = z
  .object({
    ...containerBaseShape,
    immutabilityPolicyName: immutabilityPolicyNameSchema,
    ifMatch: ifMatchSchema,
    policy: immutabilityPolicyBodySchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

function containerParams(parsed: {
  resourceGroupName: string;
  accountName: string;
  containerName: string;
}): { resourceGroupName: string; accountName: string; containerName: string } {
  return {
    resourceGroupName: parsed.resourceGroupName,
    accountName: parsed.accountName,
    containerName: parsed.containerName,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "blob_services_list",
      description: "Lists the blob services of a storage account; returns a collection with one 'default' object.",
      method: "GET",
      path: `${ACCOUNTS_PATH}/blobServices`,
      operationId: "BlobServices_List",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed): Promise<BlobServiceItems> =>
          client.listBlobServices(
            { resourceGroupName: parsed.resourceGroupName, accountName: parsed.accountName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "blob_containers_list",
      description: "Lists all containers of a storage account with optional paging and name filtering.",
      method: "GET",
      path: `${ACCOUNTS_PATH}/blobServices/default/containers`,
      operationId: "BlobContainers_List",
      inputSchema: listContainersSchema,
      handler: (input) =>
        run(listContainersSchema, input, async (parsed): Promise<ListContainerItems> =>
          client.listContainers(
            { resourceGroupName: parsed.resourceGroupName, accountName: parsed.accountName },
            { skipToken: parsed.skipToken, maxPageSize: parsed.maxPageSize, filter: parsed.filter },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "blob_containers_get",
      description: "Gets the properties of a specified blob container.",
      method: "GET",
      path: CONTAINER_PATH,
      operationId: "BlobContainers_Get",
      inputSchema: containerSchema,
      handler: (input) =>
        run(containerSchema, input, async (parsed): Promise<BlobContainer> =>
          client.getContainer(containerParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "blob_containers_create",
      description: "Creates a new container under the specified account as described by the request body.",
      method: "PUT",
      path: CONTAINER_PATH,
      operationId: "BlobContainers_Create",
      inputSchema: z.object({ ...containerBaseShape, container: containerBodySchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...containerBaseShape, container: containerBodySchema }).strict(),
          input,
          async (parsed): Promise<BlobContainer> =>
            client.createContainer(containerParams(parsed), parsed.container, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "blob_containers_update",
      description: "Updates container properties; properties not mentioned in the request stay unchanged.",
      method: "PATCH",
      path: CONTAINER_PATH,
      operationId: "BlobContainers_Update",
      inputSchema: z.object({ ...containerBaseShape, container: containerBodySchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...containerBaseShape, container: containerBodySchema }).strict(),
          input,
          async (parsed): Promise<BlobContainer> =>
            client.updateContainer(containerParams(parsed), parsed.container, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "blob_containers_delete",
      description: "Deletes the specified container under its storage account.",
      method: "DELETE",
      path: CONTAINER_PATH,
      operationId: "BlobContainers_Delete",
      inputSchema: containerSchema,
      handler: (input) =>
        run(containerSchema, input, async (parsed): Promise<null> => {
          await client.deleteContainer(containerParams(parsed), { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "blob_containers_set_legal_hold",
      description: "Sets legal hold tags using an append pattern, keeping existing tags not named in the request.",
      method: "POST",
      path: `${CONTAINER_PATH}/setLegalHold`,
      operationId: "BlobContainers_SetLegalHold",
      inputSchema: z.object({ ...containerBaseShape, legalHold: legalHoldSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...containerBaseShape, legalHold: legalHoldSchema }).strict(),
          input,
          async (parsed): Promise<LegalHold> =>
            client.setLegalHold(containerParams(parsed), parsed.legalHold, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "blob_containers_clear_legal_hold",
      description: "Clears the specified legal hold tags; the operation is idempotent.",
      method: "POST",
      path: `${CONTAINER_PATH}/clearLegalHold`,
      operationId: "BlobContainers_ClearLegalHold",
      inputSchema: z.object({ ...containerBaseShape, legalHold: legalHoldSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...containerBaseShape, legalHold: legalHoldSchema }).strict(),
          input,
          async (parsed): Promise<LegalHold> =>
            client.clearLegalHold(containerParams(parsed), parsed.legalHold, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "blob_containers_lease",
      description: "Establishes and manages a lock on a container for delete operations.",
      method: "POST",
      path: `${CONTAINER_PATH}/lease`,
      operationId: "BlobContainers_Lease",
      inputSchema: z.object({ ...containerBaseShape, lease: leaseSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...containerBaseShape, lease: leaseSchema }).strict(),
          input,
          async (parsed): Promise<LeaseContainerResponse> =>
            client.leaseContainer(containerParams(parsed), parsed.lease as LeaseContainerRequest, {
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "blob_containers_get_immutability_policy",
      description: "Gets the existing immutability policy along with the corresponding ETag.",
      method: "GET",
      path: POLICY_PATH,
      operationId: "BlobContainers_GetImmutabilityPolicy",
      inputSchema: policySchema,
      handler: (input) =>
        run(policySchema, input, async (parsed): Promise<ImmutabilityPolicy> =>
          client.getImmutabilityPolicy(
            {
              ...containerParams(parsed),
              immutabilityPolicyName: parsed.immutabilityPolicyName,
            },
            parsed.ifMatch,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "blob_containers_create_or_update_immutability_policy",
      description: "Creates or updates an unlocked immutability policy; If-Match is honoured when given.",
      method: "PUT",
      path: POLICY_PATH,
      operationId: "BlobContainers_CreateOrUpdateImmutabilityPolicy",
      inputSchema: putPolicySchema,
      handler: (input) =>
        run(putPolicySchema, input, async (parsed): Promise<ImmutabilityPolicy> =>
          client.createOrUpdateImmutabilityPolicy(
            { ...containerParams(parsed), immutabilityPolicyName: parsed.immutabilityPolicyName },
            parsed.policy as ImmutabilityPolicy,
            parsed.ifMatch,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "blob_containers_delete_immutability_policy",
      description: "Aborts an unlocked immutability policy; the If-Match ETag is required.",
      method: "DELETE",
      path: POLICY_PATH,
      operationId: "BlobContainers_DeleteImmutabilityPolicy",
      inputSchema: deletePolicySchema,
      handler: (input) =>
        run(deletePolicySchema, input, async (parsed): Promise<ImmutabilityPolicy> =>
          client.deleteImmutabilityPolicy(
            { ...containerParams(parsed), immutabilityPolicyName: parsed.immutabilityPolicyName },
            parsed.ifMatch,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "blob_containers_lock_immutability_policy",
      description: "Sets the immutability policy to Locked state; the If-Match ETag is required.",
      method: "POST",
      path: `${CONTAINER_PATH}/immutabilityPolicies/default/lock`,
      operationId: "BlobContainers_LockImmutabilityPolicy",
      inputSchema: lockPolicySchema,
      handler: (input) =>
        run(lockPolicySchema, input, async (parsed): Promise<ImmutabilityPolicy> =>
          client.lockImmutabilityPolicy(containerParams(parsed), parsed.ifMatch, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "blob_containers_extend_immutability_policy",
      description: "Extends the immutability period of a locked policy; the If-Match ETag is required.",
      method: "POST",
      path: `${CONTAINER_PATH}/immutabilityPolicies/default/extend`,
      operationId: "BlobContainers_ExtendImmutabilityPolicy",
      inputSchema: extendPolicySchema,
      handler: (input) =>
        run(extendPolicySchema, input, async (parsed): Promise<ImmutabilityPolicy> =>
          client.extendImmutabilityPolicy(
            containerParams(parsed),
            parsed.ifMatch,
            parsed.policy as ImmutabilityPolicy,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "blob_services_get_service_properties",
      description: "Gets the blob service properties, including Storage Analytics and CORS rules.",
      method: "GET",
      path: `${ACCOUNTS_PATH}/blobServices/{BlobServicesName}`,
      operationId: "BlobServices_GetServiceProperties",
      inputSchema: servicePropertiesSchema,
      handler: (input) =>
        run(servicePropertiesSchema, input, async (parsed): Promise<BlobServiceProperties> =>
          client.getServiceProperties(
            { resourceGroupName: parsed.resourceGroupName, accountName: parsed.accountName },
            parsed.blobServicesName,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "blob_services_set_service_properties",
      description: "Sets the blob service properties, including Storage Analytics and CORS rules.",
      method: "PUT",
      path: `${ACCOUNTS_PATH}/blobServices/{BlobServicesName}`,
      operationId: "BlobServices_SetServiceProperties",
      inputSchema: setServicePropertiesSchema,
      handler: (input) =>
        run(setServicePropertiesSchema, input, async (parsed): Promise<BlobServiceProperties> =>
          client.setServiceProperties(
            { resourceGroupName: parsed.resourceGroupName, accountName: parsed.accountName },
            parsed.properties as BlobServiceProperties,
            parsed.blobServicesName,
            { apiVersion: parsed.apiVersion }
          )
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
