import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BlobContainer,
  type BlobServiceProperties,
  type ImmutabilityPolicy,
  type LeaseContainerRequest,
  type LegalHold,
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

const SERVER_NAME = "apisguru-apis-azure.com-storage-blob-2018-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const ACCOUNT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}";
const CONTAINERS = `${ACCOUNT}/blobServices/default/containers`;
const CONTAINER = `${CONTAINERS}/{containerName}`;
const IMMUTABILITY_POLICY = `${CONTAINER}/immutabilityPolicies/{immutabilityPolicyName}`;
const BLOB_SERVICE = `${ACCOUNT}/blobServices/{BlobServicesName}`;
const LEASE = `/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/blobServices/default/containers/{containerName}/lease`;

const resourceFields = {
  subscriptionId: z.string().min(1).describe("The ID of the target subscription"),
  resourceGroupName: z
    .string()
    .min(1)
    .max(90)
    .describe("The name of the resource group within the user's subscription (case insensitive)"),
  accountName: z
    .string()
    .min(3)
    .max(24)
    .describe("The storage account name (3-24 chars, numbers and lower-case letters only)"),
  apiVersion: z.string().min(1).optional().describe("The API version to use, defaults to 2018-11-01"),
};

const containerName = z
  .string()
  .min(3)
  .max(63)
  .describe("The blob container name (3-63 chars: numbers, lower-case letters and dash)");

const immutabilityPolicyName = z
  .literal("default")
  .describe("The immutability policy name; must be 'default'");

const blobServicesName = z.literal("default").describe("The blob service name; must be 'default'");

const ifMatch = z
  .string()
  .min(1)
  .optional()
  .describe('ETag sent in the If-Match header; "*" requires that the policy already exists');

const containerBody = z
  .object({
    etag: z.string().optional(),
    properties: z
      .object({
        metadata: z.record(z.string()).optional().describe("Name-value pairs of the container"),
        publicAccess: z
          .enum(["Container", "Blob", "None"])
          .optional()
          .describe("Level of public access to the container data"),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Properties of the blob container to create or update");

const legalHoldBody = z
  .object({
    tags: z
      .array(z.string().min(3).max(23))
      .describe("Legal hold tags, 3-23 alphanumeric characters each"),
  })
  .strict()
  .describe("The LegalHold property of a blob container");

const immutabilityPolicyBody = z
  .object({
    properties: z
      .object({
        immutabilityPeriodSinceCreationInDays: z
          .number()
          .int()
          .describe("The immutability period for blobs in the container, in days"),
      })
      .strict()
      .describe("The ImmutabilityPolicy attributes"),
  })
  .strict()
  .optional()
  .describe("The ImmutabilityPolicy properties to create, update or extend");

const leaseBody = z
  .object({
    action: z
      .enum(["Acquire", "Renew", "Change", "Release", "Break"])
      .describe("The lease action to perform"),
    breakPeriod: z.number().int().optional().describe("For a break action, seconds between 0 and 60"),
    leaseDuration: z
      .number()
      .int()
      .optional()
      .describe("Required for acquire; duration in seconds or -1 for an infinite lease"),
    leaseId: z.string().optional().describe("Identifies the lease (GUID string format)"),
    proposedLeaseId: z.string().optional().describe("Optional for acquire, required for change"),
  })
  .strict()
  .describe("Lease Container request body");

const blobServiceBody = z
  .object({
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
          .strict()
          .optional(),
        defaultServiceVersion: z.string().optional(),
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
  .strict()
  .describe("The properties of a storage account's Blob service");

const accountSchema = z.object(resourceFields).strict();
const containerSchema = z.object({ ...resourceFields, containerName }).strict();
const containerBodySchema = z.object({ ...resourceFields, containerName, body: containerBody }).strict();
const legalHoldSchema = z.object({ ...resourceFields, containerName, body: legalHoldBody }).strict();
const leaseSchema = z.object({ ...resourceFields, containerName, body: leaseBody }).strict();
const policySchema = z.object({ ...resourceFields, containerName, immutabilityPolicyName }).strict();
const policyIfMatchSchema = z
  .object({ ...resourceFields, containerName, immutabilityPolicyName, ifMatch })
  .strict();
const policyBodySchema = z
  .object({ ...resourceFields, containerName, immutabilityPolicyName, ifMatch, body: immutabilityPolicyBody })
  .strict();
const lockSchema = z.object({ ...resourceFields, containerName, ifMatch }).strict();
const serviceSchema = z.object({ ...resourceFields, blobServicesName }).strict();
const serviceBodySchema = z.object({ ...resourceFields, blobServicesName, body: blobServiceBody }).strict();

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
      description:
        "List all blob containers of a storage account (no prefix support, no continuation token).",
      method: "GET",
      path: CONTAINERS,
      operationId: "BlobContainers_List",
      inputSchema: accountSchema,
      handler: (input) => run(accountSchema, input, async (parsed) => client.listContainers(parsed)),
    },
    {
      name: "blob_containers_get",
      description: "Get the properties of a specified blob container.",
      method: "GET",
      path: CONTAINER,
      operationId: "BlobContainers_Get",
      inputSchema: containerSchema,
      handler: (input) => run(containerSchema, input, async (parsed) => client.getContainer(parsed)),
    },
    {
      name: "blob_containers_create",
      description: "Create a new blob container under the specified storage account.",
      method: "PUT",
      path: CONTAINER,
      operationId: "BlobContainers_Create",
      inputSchema: containerBodySchema,
      handler: (input) =>
        run(containerBodySchema, input, async (parsed) =>
          client.createContainer(parsed, parsed.body as BlobContainer)
        ),
    },
    {
      name: "blob_containers_update",
      description:
        "Update blob container properties; properties not mentioned in the body stay unchanged.",
      method: "PATCH",
      path: CONTAINER,
      operationId: "BlobContainers_Update",
      inputSchema: containerBodySchema,
      handler: (input) =>
        run(containerBodySchema, input, async (parsed) =>
          client.updateContainer(parsed, parsed.body as BlobContainer)
        ),
    },
    {
      name: "blob_containers_delete",
      description: "Delete the specified blob container under its storage account.",
      method: "DELETE",
      path: CONTAINER,
      operationId: "BlobContainers_Delete",
      inputSchema: containerSchema,
      handler: (input) =>
        run(containerSchema, input, async (parsed) => {
          await client.deleteContainer(parsed);
          return {};
        }),
    },
    {
      name: "blob_containers_set_legal_hold",
      description: "Set legal hold tags (append semantics: existing tags not listed are preserved).",
      method: "POST",
      path: `${CONTAINER}/setLegalHold`,
      operationId: "BlobContainers_SetLegalHold",
      inputSchema: legalHoldSchema,
      handler: (input) =>
        run(legalHoldSchema, input, async (parsed) => client.setLegalHold(parsed, parsed.body as LegalHold)),
    },
    {
      name: "blob_containers_clear_legal_hold",
      description: "Clear the specified legal hold tags (idempotent for missing tags).",
      method: "POST",
      path: `${CONTAINER}/clearLegalHold`,
      operationId: "BlobContainers_ClearLegalHold",
      inputSchema: legalHoldSchema,
      handler: (input) =>
        run(legalHoldSchema, input, async (parsed) =>
          client.clearLegalHold(parsed, parsed.body as LegalHold)
        ),
    },
    {
      name: "blob_containers_lease",
      description: "Acquire, renew, change, release or break the lease of a blob container.",
      method: "POST",
      path: LEASE,
      operationId: "BlobContainers_Lease",
      inputSchema: leaseSchema,
      handler: (input) =>
        run(leaseSchema, input, async (parsed) =>
          client.leaseContainer(parsed, parsed.body as LeaseContainerRequest)
        ),
    },
    {
      name: "blob_containers_extend_immutability_policy",
      description: "Extend the immutability period of a locked policy; If-Match ETag is required.",
      method: "POST",
      path: `${CONTAINER}/immutabilityPolicies/default/extend`,
      operationId: "BlobContainers_ExtendImmutabilityPolicy",
      inputSchema: z
        .object({ ...resourceFields, containerName, ifMatch, body: immutabilityPolicyBody })
        .strict(),
      handler: (input) =>
        run(policyBodySchema, input, async (parsed) =>
          client.extendImmutabilityPolicy(parsed, parsed.body as ImmutabilityPolicy | undefined, {
            ifMatch: parsed.ifMatch,
          })
        ),
    },
    {
      name: "blob_containers_lock_immutability_policy",
      description: "Lock an immutability policy; If-Match ETag is required.",
      method: "POST",
      path: `${CONTAINER}/immutabilityPolicies/default/lock`,
      operationId: "BlobContainers_LockImmutabilityPolicy",
      inputSchema: lockSchema,
      handler: (input) =>
        run(lockSchema, input, async (parsed) =>
          client.lockImmutabilityPolicy(parsed, { ifMatch: parsed.ifMatch })
        ),
    },
    {
      name: "blob_containers_get_immutability_policy",
      description: "Get an existing immutability policy with its ETag in headers and body.",
      method: "GET",
      path: IMMUTABILITY_POLICY,
      operationId: "BlobContainers_GetImmutabilityPolicy",
      inputSchema: policyIfMatchSchema,
      handler: (input) =>
        run(policyIfMatchSchema, input, async (parsed) =>
          client.getImmutabilityPolicy(parsed, { ifMatch: parsed.ifMatch })
        ),
    },
    {
      name: "blob_containers_create_or_update_immutability_policy",
      description: "Create or update an unlocked immutability policy; If-Match is honoured if given.",
      method: "PUT",
      path: IMMUTABILITY_POLICY,
      operationId: "BlobContainers_CreateOrUpdateImmutabilityPolicy",
      inputSchema: policyBodySchema,
      handler: (input) =>
        run(policyBodySchema, input, async (parsed) =>
          client.createOrUpdateImmutabilityPolicy(
            parsed,
            parsed.body as ImmutabilityPolicy | undefined,
            { ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "blob_containers_delete_immutability_policy",
      description: "Abort an unlocked immutability policy; If-Match ETag is required.",
      method: "DELETE",
      path: IMMUTABILITY_POLICY,
      operationId: "BlobContainers_DeleteImmutabilityPolicy",
      inputSchema: policyIfMatchSchema,
      handler: (input) =>
        run(policyIfMatchSchema, input, async (parsed) =>
          client.deleteImmutabilityPolicy(parsed, { ifMatch: parsed.ifMatch })
        ),
    },
    {
      name: "blob_services_get_service_properties",
      description:
        "Get the properties of a storage account's Blob service, including analytics and CORS rules.",
      method: "GET",
      path: BLOB_SERVICE,
      operationId: "BlobServices_GetServiceProperties",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed) => client.getBlobServiceProperties(parsed)),
    },
    {
      name: "blob_services_set_service_properties",
      description:
        "Set the properties of a storage account's Blob service, including analytics and CORS rules.",
      method: "PUT",
      path: BLOB_SERVICE,
      operationId: "BlobServices_SetServiceProperties",
      inputSchema: serviceBodySchema,
      handler: (input) =>
        run(serviceBodySchema, input, async (parsed) =>
          client.setBlobServiceProperties(parsed, parsed.body as BlobServiceProperties)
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
