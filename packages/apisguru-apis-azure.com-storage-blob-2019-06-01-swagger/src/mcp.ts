/**
 * Semantic MCP server for the Azure Storage Blob management API
 * (Microsoft.Storage 2019-06-01). Every tool exposes a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  type BlobContainer,
  type BlobServiceProperties,
  type ImmutabilityPolicy,
  type LeaseContainerRequest,
  type LegalHold,
  type StorageBlobClient,
} from "./client";

export interface ToolContext {
  client: StorageBlobClient;
}

export interface McpTool<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, context: ToolContext) => Promise<unknown>;
}

const ACCOUNT = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}";
const CONTAINER = `${ACCOUNT}/blobServices/default/containers/{containerName}`;
const POLICY = `${CONTAINER}/immutabilityPolicies/{immutabilityPolicyName}`;
const SERVICE = `${ACCOUNT}/blobServices/{BlobServicesName}`;

const resourceGroup = z.string().min(1).max(90).describe("Resource group name within the subscription");
const accountName = z.string().min(3).max(24).describe("Storage account name");
const containerName = z.string().min(3).max(63).describe("Blob container name");
const immutabilityPolicyName = z.literal("default").describe("Immutability policy name, always 'default'");
const ifMatch = z.string().min(1).describe("Entity state (ETag) of the resource; '*' matches any existing value");

const immutabilityPolicyPropertySchema = z
  .object({
    immutabilityPeriodSinceCreationInDays: z.number().int().describe("Immutability period in days since policy creation"),
    state: z.enum(["Locked", "Unlocked"]).optional().describe("Read-only policy state reported by the service"),
  })
  .strict();

const immutabilityPolicySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: immutabilityPolicyPropertySchema,
  })
  .strict()
  .describe("Immutability policy payload");

const legalHoldSchema = z
  .object({
    hasLegalHold: z.boolean().optional(),
    tags: z.array(z.string().min(3).max(23)).describe("Legal hold tags, 3 to 23 alphanumeric characters each"),
  })
  .strict()
  .describe("Legal hold payload");

const blobContainerSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        metadata: z.record(z.string()).optional().describe("Name-value metadata pairs"),
        publicAccess: z.enum(["Container", "Blob", "None"]).optional().describe("Public access level"),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Blob container payload");

const blobServicePropertiesSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        automaticSnapshotPolicyEnabled: z.boolean().optional(),
        changeFeed: z.object({ enabled: z.boolean().optional() }).strict().optional(),
        cors: z
          .object({
            corsRules: z
              .array(
                z
                  .object({
                    allowedHeaders: z.array(z.string()),
                    allowedMethods: z.array(z.enum(["DELETE", "GET", "HEAD", "MERGE", "POST", "OPTIONS", "PUT"])),
                    allowedOrigins: z.array(z.string()),
                    exposedHeaders: z.array(z.string()),
                    maxAgeInSeconds: z.number().int(),
                  })
                  .strict()
              )
              .optional(),
          })
          .strict()
          .optional(),
        defaultServiceVersion: z.string().optional(),
        deleteRetentionPolicy: z
          .object({ days: z.number().int().min(1).max(365).optional(), enabled: z.boolean().optional() })
          .strict()
          .optional(),
        restorePolicy: z
          .object({ enabled: z.boolean(), days: z.number().int().min(1).max(365).optional() })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
    sku: z
      .object({
        name: z.enum([
          "Standard_LRS",
          "Standard_GRS",
          "Standard_RAGRS",
          "Standard_ZRS",
          "Premium_LRS",
          "Premium_ZRS",
          "Standard_GZRS",
          "Standard_RAGZRS",
        ]),
        tier: z.enum(["Standard", "Premium"]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Blob service properties payload");

const leaseRequestSchema = z
  .object({
    action: z.enum(["Acquire", "Renew", "Change", "Release", "Break"]).describe("Lease action to perform"),
    breakPeriod: z.number().int().optional().describe("Proposed break duration in seconds (0-60)"),
    leaseDuration: z.number().int().optional().describe("Lease duration in seconds, or -1 for infinite"),
    leaseId: z.string().optional().describe("Existing lease identifier"),
    proposedLeaseId: z.string().optional().describe("Proposed lease identifier for acquire/change"),
  })
  .strict()
  .describe("Lease container request payload");

export const MCP_TOOLS: ReadonlyArray<McpTool<z.ZodTypeAny>> = [
  {
    name: "blob_services_list",
    description: "List blob services of a storage account. Returns a collection with the single 'default' service.",
    method: "GET",
    path: `${ACCOUNT}/blobServices`,
    inputSchema: z.object({ resourceGroupName: resourceGroup, accountName }).strict(),
    handler: (input, { client }) => client.blobServicesList(input.resourceGroupName, input.accountName),
  },
  {
    name: "blob_containers_list",
    description: "List every container of a storage account, optionally paged or filtered by name prefix.",
    method: "GET",
    path: `${ACCOUNT}/blobServices/default/containers`,
    inputSchema: z
      .object({
        resourceGroupName: resourceGroup,
        accountName,
        maxpagesize: z.string().optional().describe("Maximum number of containers to include"),
        filter: z.string().optional().describe("Only container names starting with this value are listed"),
      })
      .strict(),
    handler: (input, { client }) =>
      client.blobContainersList(input.resourceGroupName, input.accountName, {
        maxpagesize: input.maxpagesize,
        filter: input.filter,
      }),
  },
  {
    name: "blob_containers_delete",
    description: "Delete the specified container under its storage account.",
    method: "DELETE",
    path: CONTAINER,
    inputSchema: z.object({ resourceGroupName: resourceGroup, accountName, containerName }).strict(),
    handler: (input, { client }) =>
      client.blobContainersDelete(input.resourceGroupName, input.accountName, input.containerName),
  },
  {
    name: "blob_containers_get",
    description: "Get the properties, metadata, legal hold and immutability policy of a container.",
    method: "GET",
    path: CONTAINER,
    inputSchema: z.object({ resourceGroupName: resourceGroup, accountName, containerName }).strict(),
    handler: (input, { client }) => client.blobContainersGet(input.resourceGroupName, input.accountName, input.containerName),
  },
  {
    name: "blob_containers_update",
    description: "Update container properties; unmentioned properties stay unchanged.",
    method: "PATCH",
    path: CONTAINER,
    inputSchema: z
      .object({ resourceGroupName: resourceGroup, accountName, containerName, body: blobContainerSchema })
      .strict(),
    handler: (input, { client }) =>
      client.blobContainersUpdate(
        input.resourceGroupName,
        input.accountName,
        input.containerName,
        input.body as BlobContainer
      ),
  },
  {
    name: "blob_containers_create",
    description: "Create a new container under the specified storage account.",
    method: "PUT",
    path: CONTAINER,
    inputSchema: z
      .object({ resourceGroupName: resourceGroup, accountName, containerName, body: blobContainerSchema })
      .strict(),
    handler: (input, { client }) =>
      client.blobContainersCreate(
        input.resourceGroupName,
        input.accountName,
        input.containerName,
        input.body as BlobContainer
      ),
  },
  {
    name: "blob_containers_clear_legal_hold",
    description: "Clear the given legal hold tags from a container. Idempotent per tag.",
    method: "POST",
    path: `${CONTAINER}/clearLegalHold`,
    inputSchema: z
      .object({ resourceGroupName: resourceGroup, accountName, containerName, body: legalHoldSchema })
      .strict(),
    handler: (input, { client }) =>
      client.blobContainersClearLegalHold(
        input.resourceGroupName,
        input.accountName,
        input.containerName,
        input.body as LegalHold
      ),
  },
  {
    name: "blob_containers_extend_immutability_policy",
    description: "Extend the immutability period of a locked immutability policy. Requires If-Match.",
    method: "POST",
    path: `${CONTAINER}/immutabilityPolicies/default/extend`,
    inputSchema: z
      .object({
        resourceGroupName: resourceGroup,
        accountName,
        containerName,
        ifMatch,
        body: immutabilityPolicySchema.optional(),
      })
      .strict(),
    handler: (input, { client }) =>
      client.blobContainersExtendImmutabilityPolicy(
        input.resourceGroupName,
        input.accountName,
        input.containerName,
        input.ifMatch,
        input.body as ImmutabilityPolicy | undefined
      ),
  },
  {
    name: "blob_containers_lock_immutability_policy",
    description: "Lock an immutability policy so only extend is allowed afterwards. Requires If-Match.",
    method: "POST",
    path: `${CONTAINER}/immutabilityPolicies/default/lock`,
    inputSchema: z.object({ resourceGroupName: resourceGroup, accountName, containerName, ifMatch }).strict(),
    handler: (input, { client }) =>
      client.blobContainersLockImmutabilityPolicy(
        input.resourceGroupName,
        input.accountName,
        input.containerName,
        input.ifMatch
      ),
  },
  {
    name: "blob_containers_delete_immutability_policy",
    description: "Abort an unlocked immutability policy. Requires If-Match.",
    method: "DELETE",
    path: POLICY,
    inputSchema: z
      .object({ resourceGroupName: resourceGroup, accountName, containerName, immutabilityPolicyName, ifMatch })
      .strict(),
    handler: (input, { client }) =>
      client.blobContainersDeleteImmutabilityPolicy(
        input.resourceGroupName,
        input.accountName,
        input.containerName,
        input.immutabilityPolicyName,
        input.ifMatch
      ),
  },
  {
    name: "blob_containers_get_immutability_policy",
    description: "Get an existing immutability policy together with its ETag.",
    method: "GET",
    path: POLICY,
    inputSchema: z
      .object({
        resourceGroupName: resourceGroup,
        accountName,
        containerName,
        immutabilityPolicyName,
        ifMatch: ifMatch.optional(),
      })
      .strict(),
    handler: (input, { client }) =>
      client.blobContainersGetImmutabilityPolicy(
        input.resourceGroupName,
        input.accountName,
        input.containerName,
        input.immutabilityPolicyName,
        input.ifMatch
      ),
  },
  {
    name: "blob_containers_create_or_update_immutability_policy",
    description: "Create or update an unlocked immutability policy for a container.",
    method: "PUT",
    path: POLICY,
    inputSchema: z
      .object({
        resourceGroupName: resourceGroup,
        accountName,
        containerName,
        immutabilityPolicyName,
        body: immutabilityPolicySchema.optional(),
        ifMatch: ifMatch.optional(),
      })
      .strict(),
    handler: (input, { client }) =>
      client.blobContainersCreateOrUpdateImmutabilityPolicy(
        input.resourceGroupName,
        input.accountName,
        input.containerName,
        input.immutabilityPolicyName,
        input.body as ImmutabilityPolicy | undefined,
        input.ifMatch
      ),
  },
  {
    name: "blob_containers_lease",
    description: "Acquire, renew, change, release or break a lease on a container.",
    method: "POST",
    path: `${CONTAINER}/lease`,
    inputSchema: z
      .object({ resourceGroupName: resourceGroup, accountName, containerName, body: leaseRequestSchema })
      .strict(),
    handler: (input, { client }) =>
      client.blobContainersLease(
        input.resourceGroupName,
        input.accountName,
        input.containerName,
        input.body as LeaseContainerRequest
      ),
  },
  {
    name: "blob_containers_set_legal_hold",
    description: "Append legal hold tags to a container without clearing existing tags.",
    method: "POST",
    path: `${CONTAINER}/setLegalHold`,
    inputSchema: z
      .object({ resourceGroupName: resourceGroup, accountName, containerName, body: legalHoldSchema })
      .strict(),
    handler: (input, { client }) =>
      client.blobContainersSetLegalHold(
        input.resourceGroupName,
        input.accountName,
        input.containerName,
        input.body as LegalHold
      ),
  },
  {
    name: "blob_services_get_properties",
    description: "Get the Blob service properties including CORS rules and retention policies.",
    method: "GET",
    path: SERVICE,
    inputSchema: z
      .object({ resourceGroupName: resourceGroup, accountName, blobServicesName: z.literal("default").optional() })
      .strict(),
    handler: (input, { client }) =>
      client.blobServicesGetServiceProperties(input.resourceGroupName, input.accountName, input.blobServicesName ?? "default"),
  },
  {
    name: "blob_services_set_properties",
    description: "Set the Blob service properties including CORS rules and retention policies.",
    method: "PUT",
    path: SERVICE,
    inputSchema: z
      .object({
        resourceGroupName: resourceGroup,
        accountName,
        blobServicesName: z.literal("default").optional(),
        body: blobServicePropertiesSchema,
      })
      .strict(),
    handler: (input, { client }) =>
      client.blobServicesSetServiceProperties(
        input.resourceGroupName,
        input.accountName,
        input.body as BlobServiceProperties,
        input.blobServicesName ?? "default"
      ),
  },
];

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool<z.ZodTypeAny> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Execute a tool by name after validating its input against the Zod schema. */
export async function callTool(
  name: string,
  input: unknown,
  context: ToolContext
): Promise<unknown> {
  const tool = findTool(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  const parsed = tool.inputSchema.parse(input);
  return tool.handler(parsed, context);
}
