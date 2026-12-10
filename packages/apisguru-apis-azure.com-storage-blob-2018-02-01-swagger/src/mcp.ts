import { z } from "zod";
import {
  ApiError,
  ENDPOINT_PATHS,
  OrchidClient,
  type BlobContainer,
  type ClientOptions,
  type ImmutabilityPolicy,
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

/** Semantic MCP server exposing every operation of the Storage Blob API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-storage-blob-2018-02-01-swagger";
const SERVER_VERSION = "2018-02-01";

const subscriptionId = z.string().min(1).describe("The ID of the target subscription");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .describe("The name of the resource group within the subscription (case insensitive)");
const accountName = z
  .string()
  .min(3)
  .max(24)
  .describe("The storage account name: 3-24 characters, numbers and lower-case letters only");
const containerName = z
  .string()
  .min(3)
  .max(63)
  .describe("The blob container name: 3-63 characters, lower-case letters, numbers and dashes");
const immutabilityPolicyName = z
  .literal("default")
  .optional()
  .describe("The immutability policy name, must be 'default'");
const apiVersion = z.string().min(1).optional().describe("Override the api-version query parameter");
const ifMatch = z
  .string()
  .min(1)
  .describe("Entity state (ETag) of the immutability policy; '*' matches any existing policy");

const scopeShape = { subscriptionId, resourceGroupName, accountName, apiVersion };
const containerShape = { ...scopeShape, containerName };

const tagPropertySchema = z
  .object({
    objectIdentifier: z.string().optional(),
    tag: z.string().optional(),
    tenantId: z.string().optional(),
    timestamp: z.string().optional(),
    upn: z.string().optional(),
  })
  .strict();

const immutabilityPolicyPropertySchema = z
  .object({
    immutabilityPeriodSinceCreationInDays: z.number().int(),
    state: z.enum(["Locked", "Unlocked"]).optional(),
  })
  .strict();

const updateHistorySchema = z
  .object({
    immutabilityPeriodSinceCreationInDays: z.number().int().optional(),
    objectIdentifier: z.string().optional(),
    tenantId: z.string().optional(),
    timestamp: z.string().optional(),
    update: z.enum(["put", "lock", "extend"]).optional(),
    upn: z.string().optional(),
  })
  .strict();

const containerPropertiesSchema = z
  .object({
    hasImmutabilityPolicy: z.boolean().optional(),
    hasLegalHold: z.boolean().optional(),
    immutabilityPolicy: z
      .object({
        etag: z.string().optional(),
        properties: immutabilityPolicyPropertySchema.optional(),
        updateHistory: z.array(updateHistorySchema).optional(),
      })
      .strict()
      .optional(),
    lastModifiedTime: z.string().optional(),
    leaseDuration: z.enum(["Infinite", "Fixed"]).optional(),
    leaseState: z.enum(["Available", "Leased", "Expired", "Breaking", "Broken"]).optional(),
    leaseStatus: z.enum(["Locked", "Unlocked"]).optional(),
    legalHold: z
      .object({
        hasLegalHold: z.boolean().optional(),
        tags: z.array(tagPropertySchema).optional(),
      })
      .strict()
      .optional(),
    metadata: z.record(z.string(), z.string()).optional(),
    publicAccess: z.enum(["Container", "Blob", "None"]).optional(),
  })
  .strict();

const blobContainerSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: containerPropertiesSchema.optional(),
  })
  .strict()
  .describe("The blob container resource");

const legalHoldSchema = z
  .object({
    hasLegalHold: z.boolean().optional(),
    tags: z
      .array(z.string().min(3).max(23))
      .describe("Each tag is 3-23 alphanumeric characters, normalized to lower case"),
  })
  .strict()
  .describe("The LegalHold property of a blob container");

const leaseRequestSchema = z
  .object({
    action: z.enum(["Acquire", "Renew", "Change", "Release", "Break"]).describe("The lease action"),
    breakPeriod: z.number().int().min(0).max(60).optional(),
    leaseDuration: z.number().int().optional(),
    leaseId: z.string().optional(),
    proposedLeaseId: z.string().optional(),
  })
  .strict()
  .describe("Lease Container request body");

const immutabilityPolicySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: immutabilityPolicyPropertySchema,
  })
  .strict()
  .describe("The ImmutabilityPolicy resource");

const listContainersSchema = z.object(scopeShape).strict();
const getContainerSchema = z.object(containerShape).strict();
const createContainerSchema = z.object({ ...containerShape, body: blobContainerSchema }).strict();
const updateContainerSchema = z.object({ ...containerShape, body: blobContainerSchema }).strict();
const deleteContainerSchema = z.object(containerShape).strict();
const clearLegalHoldSchema = z.object({ ...containerShape, body: legalHoldSchema }).strict();
const setLegalHoldSchema = z.object({ ...containerShape, body: legalHoldSchema }).strict();
const leaseContainerSchema = z.object({ ...containerShape, body: leaseRequestSchema }).strict();
const policyShape = { ...containerShape, immutabilityPolicyName };

const getImmutabilityPolicySchema = z.object({ ...policyShape, ifMatch: ifMatch.optional() }).strict();
const createOrUpdateImmutabilityPolicySchema = z
  .object({ ...policyShape, ifMatch: ifMatch.optional(), body: immutabilityPolicySchema.optional() })
  .strict();
const deleteImmutabilityPolicySchema = z.object({ ...policyShape, ifMatch }).strict();
const extendImmutabilityPolicySchema = z
  .object({ ...policyShape, ifMatch, body: immutabilityPolicySchema.optional() })
  .strict();
const lockImmutabilityPolicySchema = z.object({ ...policyShape, ifMatch }).strict();

function textResult(data: unknown): McpToolResult {
  return { content: [{ type: "text", text: data === undefined ? "null" : JSON.stringify(data) }] };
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
      name: "list_containers",
      description:
        "Lists all blob containers of a storage account from GET blobServices/default/containers. Does not support a prefix and returns no continuation token.",
      method: "GET",
      path: ENDPOINT_PATHS.containers,
      operationId: "BlobContainers_List",
      inputSchema: listContainersSchema,
      handler: (input) =>
        run(listContainersSchema, input, async (parsed): Promise<ListContainerItems> =>
          client.listContainers(parsed)
        ),
    },
    {
      name: "get_container",
      description: "Gets the properties, metadata and lease state of a specified blob container.",
      method: "GET",
      path: ENDPOINT_PATHS.container,
      operationId: "BlobContainers_Get",
      inputSchema: getContainerSchema,
      handler: (input) =>
        run(getContainerSchema, input, async (parsed): Promise<BlobContainer> => client.getContainer(parsed)),
    },
    {
      name: "create_container",
      description:
        "Creates a new container under the specified account as described by the request body. The container resource includes metadata and properties; it does not include the blobs it holds.",
      method: "PUT",
      path: ENDPOINT_PATHS.container,
      operationId: "BlobContainers_Create",
      inputSchema: createContainerSchema,
      handler: (input) =>
        run(createContainerSchema, input, async (parsed): Promise<BlobContainer> =>
          client.createContainer(parsed)
        ),
    },
    {
      name: "update_container",
      description:
        "Updates container properties as specified in the request body. Properties not mentioned stay unchanged; fails when the container does not exist.",
      method: "PATCH",
      path: ENDPOINT_PATHS.container,
      operationId: "BlobContainers_Update",
      inputSchema: updateContainerSchema,
      handler: (input) =>
        run(updateContainerSchema, input, async (parsed): Promise<BlobContainer> =>
          client.updateContainer(parsed)
        ),
    },
    {
      name: "delete_container",
      description: "Deletes the specified container under its account.",
      method: "DELETE",
      path: ENDPOINT_PATHS.container,
      operationId: "BlobContainers_Delete",
      inputSchema: deleteContainerSchema,
      handler: (input) =>
        run(deleteContainerSchema, input, async (parsed): Promise<null> => {
          await client.deleteContainer(parsed);
          return null;
        }),
    },
    {
      name: "clear_legal_hold",
      description:
        "Clears legal hold tags. Clearing the same or a non-existent tag is idempotent: only the specified tags are cleared from the request.",
      method: "POST",
      path: ENDPOINT_PATHS.clearLegalHold,
      operationId: "BlobContainers_ClearLegalHold",
      inputSchema: clearLegalHoldSchema,
      handler: (input) =>
        run(clearLegalHoldSchema, input, async (parsed): Promise<LegalHold> =>
          client.clearLegalHold(parsed)
        ),
    },
    {
      name: "set_legal_hold",
      description:
        "Sets legal hold tags. Setting the same tag is idempotent; it follows an append pattern and keeps existing tags not named in the request.",
      method: "POST",
      path: ENDPOINT_PATHS.setLegalHold,
      operationId: "BlobContainers_SetLegalHold",
      inputSchema: setLegalHoldSchema,
      handler: (input) =>
        run(setLegalHoldSchema, input, async (parsed): Promise<LegalHold> => client.setLegalHold(parsed)),
    },
    {
      name: "lease_container",
      description:
        "Establishes and manages a lock on a container for delete operations. Lease duration is 15 to 60 seconds or infinite.",
      method: "POST",
      path: ENDPOINT_PATHS.lease,
      operationId: "BlobContainers_Lease",
      inputSchema: leaseContainerSchema,
      handler: (input) =>
        run(leaseContainerSchema, input, async (parsed): Promise<LeaseContainerResponse> =>
          client.leaseContainer(parsed)
        ),
    },
    {
      name: "get_immutability_policy",
      description:
        "Gets the existing immutability policy together with its ETag in response headers and body.",
      method: "GET",
      path: ENDPOINT_PATHS.immutabilityPolicy,
      operationId: "BlobContainers_GetImmutabilityPolicy",
      inputSchema: getImmutabilityPolicySchema,
      handler: (input) =>
        run(getImmutabilityPolicySchema, input, async (parsed): Promise<ImmutabilityPolicy> =>
          client.getImmutabilityPolicy(parsed)
        ),
    },
    {
      name: "create_or_update_immutability_policy",
      description:
        "Creates or updates an unlocked immutability policy. If-Match is honoured when given but not required.",
      method: "PUT",
      path: ENDPOINT_PATHS.immutabilityPolicy,
      operationId: "BlobContainers_CreateOrUpdateImmutabilityPolicy",
      inputSchema: createOrUpdateImmutabilityPolicySchema,
      handler: (input) =>
        run(createOrUpdateImmutabilityPolicySchema, input, async (parsed): Promise<ImmutabilityPolicy> =>
          client.createOrUpdateImmutabilityPolicy(parsed)
        ),
    },
    {
      name: "delete_immutability_policy",
      description:
        "Aborts an unlocked immutability policy; the response has immutabilityPeriodSinceCreationInDays set to 0. Deleting a locked policy is not allowed.",
      method: "DELETE",
      path: ENDPOINT_PATHS.immutabilityPolicy,
      operationId: "BlobContainers_DeleteImmutabilityPolicy",
      inputSchema: deleteImmutabilityPolicySchema,
      handler: (input) =>
        run(deleteImmutabilityPolicySchema, input, async (parsed): Promise<ImmutabilityPolicy> =>
          client.deleteImmutabilityPolicy(parsed)
        ),
    },
    {
      name: "extend_immutability_policy",
      description:
        "Extends the immutabilityPeriodSinceCreationInDays of a locked policy, the only action allowed on a locked policy. If-Match is required.",
      method: "POST",
      path: ENDPOINT_PATHS.extendImmutabilityPolicy,
      operationId: "BlobContainers_ExtendImmutabilityPolicy",
      inputSchema: extendImmutabilityPolicySchema,
      handler: (input) =>
        run(extendImmutabilityPolicySchema, input, async (parsed): Promise<ImmutabilityPolicy> =>
          client.extendImmutabilityPolicy(parsed)
        ),
    },
    {
      name: "lock_immutability_policy",
      description:
        "Sets the immutability policy to the Locked state. The only action allowed afterwards is extend. If-Match is required.",
      method: "POST",
      path: ENDPOINT_PATHS.lockImmutabilityPolicy,
      operationId: "BlobContainers_LockImmutabilityPolicy",
      inputSchema: lockImmutabilityPolicySchema,
      handler: (input) =>
        run(lockImmutabilityPolicySchema, input, async (parsed): Promise<ImmutabilityPolicy> =>
          client.lockImmutabilityPolicy(parsed)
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
