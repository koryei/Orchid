/**
 * Semantic MCP (Model Context Protocol) server surface for the Google Cloud
 * Data Fusion API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link DataFusionClient}.
 */
import { z } from "zod";
import { DataFusionClient } from "./client";

/** A single MCP tool exposing one Data Fusion operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: DataFusionClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: DataFusionClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: DataFusionClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const resourceName = (label: string) =>
  z
    .string()
    .min(1)
    .max(1024)
    .refine((value) => !value.includes(".."), { message: "resource name must not contain path traversal" })
    .describe(label);

const name = resourceName("Resource name, e.g. projects/p/locations/l/operations/o");
const parent = resourceName("Parent resource, e.g. projects/p/locations/l");
const resource = resourceName("Resource whose IAM policy is addressed");

const pageSize = z.number().int().min(1).max(1000).optional().describe("Maximum number of results to return");
const pageToken = z.string().optional().describe("Token from a previous response's nextPageToken");
const listFilter = z.string().optional().describe("Standard list filter expression");
const orderBy = z.string().optional().describe("Sort order, e.g. \"name\" or \"name desc\"");

const jsonObject = z.record(z.string(), z.unknown());

const operationSchema = z
  .object({
    name: z.string().optional().describe("Server-assigned operation name"),
    metadata: jsonObject.optional().describe("Service-specific operation metadata"),
    done: z.boolean().optional().describe("Whether the operation has completed"),
    error: z
      .object({ code: z.number().int().optional(), message: z.string().optional(), details: z.array(jsonObject).optional() })
      .strict()
      .optional()
      .describe("Error result when the operation failed"),
    response: jsonObject.optional().describe("Successful response payload"),
  })
  .strict();

const instanceSchema = z
  .object({
    name: z.string().optional().describe("Output only. Instance resource name"),
    description: z.string().optional().describe("Human readable description"),
    type: z.enum(["TYPE_UNSPECIFIED", "BASIC", "ENTERPRISE", "DEVELOPER"]).optional().describe("Instance type"),
    displayName: z.string().optional().describe("Display name for the instance"),
    enableStackdriverLogging: z.boolean().optional().describe("Enable Stackdriver Logging"),
    enableStackdriverMonitoring: z.boolean().optional().describe("Enable Stackdriver Monitoring"),
    privateInstance: z.boolean().optional().describe("Give all instance nodes a private IP"),
    networkConfig: z
      .object({
        network: z.string().optional(),
        ipAllocation: z.string().optional(),
        connectionType: z
          .enum(["CONNECTION_TYPE_UNSPECIFIED", "VPC_PEERING", "PRIVATE_SERVICE_CONNECT_INTERFACES"])
          .optional(),
        privateServiceConnectConfig: z
          .object({
            networkAttachment: z.string().optional(),
            unreachableCidrBlock: z.string().optional(),
            effectiveUnreachableCidrBlock: z.string().optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional()
      .describe("Network configuration options"),
    labels: z.record(z.string(), z.string()).optional().describe("Resource labels"),
    options: z.record(z.string(), z.string()).optional().describe("Additional instance options"),
    zone: z.string().optional().describe("Zone for DEVELOPER instances"),
    version: z.string().optional().describe("Data Fusion version, only settable on update"),
    patchRevision: z.string().optional().describe("Current patch revision"),
    serviceAccount: z.string().optional().describe("Deprecated. Use tenantProjectId instead"),
    dataprocServiceAccount: z.string().optional().describe("Service account used by Dataproc"),
    enableRbac: z.boolean().optional().describe("Enable granular role-based access control"),
    enableZoneSeparation: z.boolean().optional().describe("Enable granular zone separation"),
    dataplexDataLineageIntegrationEnabled: z.boolean().optional().describe("Enable Dataplex lineage integration"),
    cryptoKeyConfig: z
      .object({ keyReference: z.string().optional() })
      .strict()
      .optional()
      .describe("Customer-managed encryption key configuration"),
    eventPublishConfig: z
      .object({ enabled: z.boolean().optional(), topic: z.string().optional() })
      .strict()
      .optional()
      .describe("Event publishing configuration"),
  })
  .strict();

const dnsPeeringSchema = z
  .object({
    name: z.string().optional().describe("Resource name of the DNS peering zone"),
    domain: z.string().optional().describe("Required. DNS name suffix of the zone"),
    description: z.string().optional().describe("Description of the DNS zone"),
    targetProject: z.string().optional().describe("Target project for DNS peering"),
    targetNetwork: z.string().optional().describe("Target network for DNS peering"),
  })
  .strict();

const policySchema = z
  .object({
    version: z.number().int().optional().describe("Policy format version"),
    bindings: z
      .array(
        z
          .object({
            role: z.string().optional(),
            members: z.array(z.string()).optional(),
            condition: z
              .object({
                expression: z.string().optional(),
                title: z.string().optional(),
                description: z.string().optional(),
                location: z.string().optional(),
              })
              .strict()
              .optional(),
          })
          .strict()
      )
      .optional(),
    auditConfigs: z
      .array(
        z
          .object({
            service: z.string().optional(),
            auditLogConfigs: z
              .array(
                z
                  .object({
                    logType: z.enum(["LOG_TYPE_UNSPECIFIED", "ADMIN_READ", "DATA_WRITE", "DATA_READ"]).optional(),
                    exemptedMembers: z.array(z.string()).optional(),
                  })
                  .strict()
              )
              .optional(),
          })
          .strict()
      )
      .optional(),
    etag: z.string().optional().describe("Optimistic concurrency control token"),
  })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "delete_operation",
    description: "Deletes a long-running operation without cancelling it.",
    method: "DELETE",
    path: "/v1/{name}",
    inputSchema: z.object({ name }).strict(),
    handler: (input, client) => client.deleteOperation(input.name),
  }),
  defineTool({
    name: "get_operation",
    description: "Gets the latest state of a long-running operation for polling.",
    method: "GET",
    path: "/v1/{name}",
    inputSchema: z.object({ name }).strict(),
    handler: (input, client) => client.getOperation(input.name),
  }),
  defineTool({
    name: "update_instance",
    description: "Updates a single Data Fusion instance, optionally with an update mask.",
    method: "PATCH",
    path: "/v1/{name}",
    inputSchema: z.object({ name, updateMask: z.string().optional(), body: instanceSchema }).strict(),
    handler: (input, client) => client.updateInstance(input.name, input.body, input.updateMask),
  }),
  defineTool({
    name: "list_locations",
    description: "Lists the locations supported by the Data Fusion service.",
    method: "GET",
    path: "/v1/{name}/locations",
    inputSchema: z
      .object({
        name,
        filter: listFilter,
        includeUnrevealedLocations: z.boolean().optional().describe("Include not-yet-revealed locations"),
        pageSize,
        pageToken,
      })
      .strict(),
    handler: (input, client) =>
      client.listLocations(input.name, {
        filter: input.filter,
        includeUnrevealedLocations: input.includeUnrevealedLocations,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "list_operations",
    description: "Lists operations that match the specified filter.",
    method: "GET",
    path: "/v1/{name}/operations",
    inputSchema: z.object({ name, filter: listFilter, pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listOperations(input.name, {
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "cancel_operation",
    description: "Starts asynchronous cancellation of a long-running operation.",
    method: "POST",
    path: "/v1/{name}:cancel",
    inputSchema: z
      .object({ name, body: z.object({}).strict().optional().describe("CancelOperationRequest payload") })
      .strict(),
    handler: (input, client) => client.cancelOperation(input.name, input.body ?? {}),
  }),
  defineTool({
    name: "restart_instance",
    description: "Restarts a single Data Fusion instance.",
    method: "POST",
    path: "/v1/{name}:restart",
    inputSchema: z
      .object({ name, body: z.object({}).strict().optional().describe("RestartInstanceRequest payload") })
      .strict(),
    handler: (input, client) => client.restartInstance(input.name, input.body ?? {}),
  }),
  defineTool({
    name: "list_dns_peerings",
    description: "Lists DNS peerings configured on an instance.",
    method: "GET",
    path: "/v1/{parent}/dnsPeerings",
    inputSchema: z.object({ parent, pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listDnsPeerings(input.parent, { pageSize: input.pageSize, pageToken: input.pageToken }),
  }),
  defineTool({
    name: "create_dns_peering",
    description: "Creates a DNS peering on the given instance.",
    method: "POST",
    path: "/v1/{parent}/dnsPeerings",
    inputSchema: z
      .object({ parent, dnsPeeringId: z.string().optional().describe("Name of the peering to create"), body: dnsPeeringSchema })
      .strict(),
    handler: (input, client) => client.createDnsPeering(input.parent, input.body, input.dnsPeeringId),
  }),
  defineTool({
    name: "list_instances",
    description: "Lists Data Fusion instances in a project and location.",
    method: "GET",
    path: "/v1/{parent}/instances",
    inputSchema: z.object({ parent, filter: listFilter, orderBy, pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listInstances(input.parent, {
        filter: input.filter,
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "create_instance",
    description: "Creates a new Data Fusion instance in a project and location.",
    method: "POST",
    path: "/v1/{parent}/instances",
    inputSchema: z
      .object({ parent, instanceId: z.string().optional().describe("Name of the instance to create"), body: instanceSchema })
      .strict(),
    handler: (input, client) => client.createInstance(input.parent, input.body, input.instanceId),
  }),
  defineTool({
    name: "list_available_versions",
    description: "Lists the Data Fusion versions available in a project and location.",
    method: "GET",
    path: "/v1/{parent}/versions",
    inputSchema: z
      .object({
        parent,
        latestPatchOnly: z.boolean().optional().describe("Only return the latest patch of each minor version"),
        pageSize,
        pageToken,
      })
      .strict(),
    handler: (input, client) =>
      client.listAvailableVersions(input.parent, {
        latestPatchOnly: input.latestPatchOnly,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "get_iam_policy",
    description: "Gets the IAM access control policy for a resource.",
    method: "GET",
    path: "/v1/{resource}:getIamPolicy",
    inputSchema: z
      .object({
        resource,
        requestedPolicyVersion: z
          .number()
          .int()
          .min(0)
          .max(3)
          .optional()
          .describe("Maximum policy version used to format the policy"),
      })
      .strict(),
    handler: (input, client) => client.getIamPolicy(input.resource, input.requestedPolicyVersion),
  }),
  defineTool({
    name: "set_iam_policy",
    description: "Sets the IAM access control policy on a resource.",
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    inputSchema: z
      .object({
        resource,
        body: z
          .object({ policy: policySchema.optional(), updateMask: z.string().optional() })
          .strict()
          .describe("SetIamPolicyRequest payload"),
      })
      .strict(),
    handler: (input, client) => client.setIamPolicy(input.resource, input.body),
  }),
  defineTool({
    name: "test_iam_permissions",
    description: "Returns the permissions the caller has on a resource.",
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    inputSchema: z
      .object({
        resource,
        body: z
          .object({ permissions: z.array(z.string()).optional() })
          .strict()
          .describe("TestIamPermissionsRequest payload"),
      })
      .strict(),
    handler: (input, client) => client.testIamPermissions(input.resource, input.body),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: DataFusionClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
