/**
 * Semantic MCP (Model Context Protocol) server surface for the Google Cloud
 * Eventarc API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link EventarcClient}.
 */
import { z } from "zod";
import {
  EventarcClient,
  type CommonQueryParams,
  type CreateChannelConnectionParams,
  type CreateChannelParams,
  type CreateTriggerParams,
  type DeleteTriggerParams,
  type GetIamPolicyParams,
  type ListChannelConnectionsParams,
  type ListChannelsParams,
  type ListLocationsParams,
  type ListOperationsParams,
  type ListProvidersParams,
  type ListTriggersParams,
  type PatchTriggerParams,
} from "./client";
import type {
  Channel,
  ChannelConnection,
  GoogleLongrunningCancelOperationRequest,
  SetIamPolicyRequest,
  TestIamPermissionsRequest,
  Trigger,
} from "./types";

/** A single MCP tool exposing one Eventarc operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: EventarcClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: EventarcClient) => Promise<unknown>;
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
    handler: (args: unknown, client: EventarcClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared schemas -------------------------------------------------------

/** Query parameters shared by every Eventarc v1 method. */
const commonQuerySchema = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format"),
  access_token: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().min(1).optional().describe("JSONP callback"),
  fields: z.string().min(1).optional().describe("Selector for partial response fields"),
  key: z.string().min(1).optional().describe("API key"),
  oauth_token: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return indented JSON"),
  quotaUser: z.string().max(40).optional().describe("Quota bucket for server-side applications"),
  upload_protocol: z.string().min(1).optional().describe("Upload protocol for media requests"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media requests"),
};

/** A Google resource name such as `projects/p/locations/l/triggers/t`. */
const resourceName = z
  .string()
  .min(1)
  .max(1024)
  .describe("Full resource name, for example projects/my-project/locations/us-central1/triggers/my-trigger");

/** A Google collection name such as `projects/p/locations/l`. */
const parentName = z
  .string()
  .min(1)
  .max(1024)
  .describe("Parent collection, for example projects/my-project/locations/us-central1");

const cloudRunSchema = z
  .object({
    path: z.string().optional(),
    region: z.string().optional(),
    service: z.string().optional(),
  })
  .strict()
  .describe("Cloud Run destination");

const gkeSchema = z
  .object({
    cluster: z.string().optional(),
    location: z.string().optional(),
    namespace: z.string().optional(),
    path: z.string().optional(),
    service: z.string().optional(),
  })
  .strict()
  .describe("GKE destination");

const httpEndpointSchema = z.object({ uri: z.string().optional() }).strict().describe("HTTP endpoint destination");

const networkConfigSchema = z
  .object({ networkAttachment: z.string().optional() })
  .strict()
  .describe("Network attachment used to reach the destination VPC");

const destinationSchema = z
  .object({
    cloudFunction: z.string().optional(),
    cloudRun: cloudRunSchema.optional(),
    gke: gkeSchema.optional(),
    httpEndpoint: httpEndpointSchema.optional(),
    networkConfig: networkConfigSchema.optional(),
    workflow: z.string().optional(),
  })
  .strict()
  .describe("Where the events are delivered");

const eventFilterSchema = z
  .object({
    attribute: z.string().optional(),
    operator: z.string().optional(),
    value: z.string().optional(),
  })
  .strict()
  .describe("CloudEvents attribute filter");

const pubsubSchema = z
  .object({ subscription: z.string().optional(), topic: z.string().optional() })
  .strict()
  .describe("Pub/Sub transport");

const triggerSchema = z
  .object({
    channel: z.string().optional(),
    createTime: z.string().optional(),
    destination: destinationSchema.optional(),
    etag: z.string().optional(),
    eventDataContentType: z.string().optional(),
    eventFilters: z.array(eventFilterSchema).optional(),
    labels: z.record(z.string(), z.string()).optional(),
    name: z.string().optional(),
    serviceAccount: z.string().optional(),
    transport: z.object({ pubsub: pubsubSchema.optional() }).strict().optional(),
    uid: z.string().optional(),
    updateTime: z.string().optional(),
  })
  .strict()
  .describe("Eventarc Trigger resource");

const channelSchema = z
  .object({
    activationToken: z.string().optional(),
    createTime: z.string().optional(),
    cryptoKeyName: z.string().optional(),
    name: z.string().optional(),
    provider: z.string().optional(),
    pubsubTopic: z.string().optional(),
    state: z.enum(["STATE_UNSPECIFIED", "PENDING", "ACTIVE", "INACTIVE"]).optional(),
    uid: z.string().optional(),
    updateTime: z.string().optional(),
  })
  .strict()
  .describe("Eventarc Channel resource");

const channelConnectionSchema = z
  .object({
    activationToken: z.string().optional(),
    channel: z.string().optional(),
    createTime: z.string().optional(),
    name: z.string().optional(),
    uid: z.string().optional(),
    updateTime: z.string().optional(),
  })
  .strict()
  .describe("Eventarc ChannelConnection resource");

const policySchema = z
  .object({
    auditConfigs: z
      .array(
        z
          .object({
            auditLogConfigs: z
              .array(
                z
                  .object({
                    exemptedMembers: z.array(z.string()).optional(),
                    logType: z.enum(["LOG_TYPE_UNSPECIFIED", "ADMIN_READ", "DATA_WRITE", "DATA_READ"]).optional(),
                  })
                  .strict()
              )
              .optional(),
            service: z.string().optional(),
          })
          .strict()
      )
      .optional(),
    bindings: z
      .array(
        z
          .object({
            condition: z
              .object({
                description: z.string().optional(),
                expression: z.string().optional(),
                location: z.string().optional(),
                title: z.string().optional(),
              })
              .strict()
              .optional(),
            members: z.array(z.string()).optional(),
            role: z.string().optional(),
          })
          .strict()
      )
      .optional(),
    etag: z.string().optional(),
    version: z.number().int().min(0).optional(),
  })
  .strict()
  .describe("IAM Policy document");

const setIamPolicyRequestSchema = z
  .object({ policy: policySchema.optional(), updateMask: z.string().optional() })
  .strict()
  .describe("SetIamPolicy request body");

const testIamPermissionsRequestSchema = z
  .object({ permissions: z.array(z.string()).optional() })
  .strict()
  .describe("TestIamPermissions request body");

const cancelOperationRequestSchema = z
  .object({})
  .strict()
  .describe("Operations.CancelOperation request body (empty message)");

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "delete_trigger",
    description: "Deletes a single Eventarc trigger and returns the long-running operation.",
    method: "DELETE",
    path: "/v1/{name}",
    inputSchema: z
      .object({
        name: resourceName,
        allowMissing: z.boolean().optional().describe("Succeed even when the trigger is missing"),
        etag: z.string().optional().describe("Delete only when the etag matches"),
        validateOnly: z.boolean().optional().describe("Validate the request without executing it"),
        ...commonQuerySchema,
      })
      .strict(),
    handler: (input, client) => {
      const { name, allowMissing, etag, validateOnly, ...query } = input;
      const params: DeleteTriggerParams = { ...query, allowMissing, etag, validateOnly };
      return client.deleteTrigger(name, params);
    },
  }),
  defineTool({
    name: "get_trigger",
    description: "Gets a single Eventarc trigger by resource name.",
    method: "GET",
    path: "/v1/{name}",
    inputSchema: z.object({ name: resourceName, ...commonQuerySchema }).strict(),
    handler: (input, client) => {
      const { name, ...query } = input;
      return client.getTrigger(name, query as CommonQueryParams);
    },
  }),
  defineTool({
    name: "patch_trigger",
    description: "Updates a single Eventarc trigger and returns the long-running operation.",
    method: "PATCH",
    path: "/v1/{name}",
    inputSchema: z
      .object({
        name: resourceName,
        body: triggerSchema,
        allowMissing: z.boolean().optional().describe("Create the trigger when it is missing"),
        updateMask: z.string().optional().describe("Field mask of the fields to update"),
        validateOnly: z.boolean().optional().describe("Validate the request without executing it"),
        ...commonQuerySchema,
      })
      .strict(),
    handler: (input, client) => {
      const { name, body, allowMissing, updateMask, validateOnly, ...query } = input;
      const params: PatchTriggerParams = { ...query, allowMissing, updateMask, validateOnly };
      return client.patchTrigger(name, body as Trigger, params);
    },
  }),
  defineTool({
    name: "list_locations",
    description: "Lists the Google Cloud locations supported by Eventarc.",
    method: "GET",
    path: "/v1/{name}/locations",
    inputSchema: z
      .object({
        name: parentName,
        filter: z.string().optional().describe("AIP-160 filter"),
        pageSize: z.number().int().positive().optional(),
        pageToken: z.string().optional(),
        ...commonQuerySchema,
      })
      .strict(),
    handler: (input, client) => {
      const { name, filter, pageSize, pageToken, ...query } = input;
      const params: ListLocationsParams = { ...query, filter, pageSize, pageToken };
      return client.listLocations(name, params);
    },
  }),
  defineTool({
    name: "list_operations",
    description: "Lists long-running operations matching a filter.",
    method: "GET",
    path: "/v1/{name}/operations",
    inputSchema: z
      .object({
        name: parentName,
        filter: z.string().optional().describe("Standard list filter"),
        pageSize: z.number().int().positive().optional(),
        pageToken: z.string().optional(),
        ...commonQuerySchema,
      })
      .strict(),
    handler: (input, client) => {
      const { name, filter, pageSize, pageToken, ...query } = input;
      const params: ListOperationsParams = { ...query, filter, pageSize, pageToken };
      return client.listOperations(name, params);
    },
  }),
  defineTool({
    name: "cancel_operation",
    description: "Starts asynchronous cancellation of a long-running operation.",
    method: "POST",
    path: "/v1/{name}:cancel",
    inputSchema: z
      .object({ name: resourceName, body: cancelOperationRequestSchema.optional(), ...commonQuerySchema })
      .strict(),
    handler: (input, client) => {
      const { name, body, ...query } = input;
      const payload: GoogleLongrunningCancelOperationRequest = body ?? {};
      return client.cancelOperation(name, payload, query as CommonQueryParams);
    },
  }),
  defineTool({
    name: "list_channel_connections",
    description: "Lists the channel connections of a project location.",
    method: "GET",
    path: "/v1/{parent}/channelConnections",
    inputSchema: z
      .object({
        parent: parentName,
        pageSize: z.number().int().positive().optional(),
        pageToken: z.string().optional(),
        ...commonQuerySchema,
      })
      .strict(),
    handler: (input, client) => {
      const { parent, pageSize, pageToken, ...query } = input;
      const params: ListChannelConnectionsParams = { ...query, pageSize, pageToken };
      return client.listChannelConnections(parent, params);
    },
  }),
  defineTool({
    name: "create_channel_connection",
    description: "Creates a channel connection binding a provider to a subscriber channel.",
    method: "POST",
    path: "/v1/{parent}/channelConnections",
    inputSchema: z
      .object({
        parent: parentName,
        body: channelConnectionSchema,
        channelConnectionId: z.string().optional().describe("User-provided ID of the channel connection"),
        ...commonQuerySchema,
      })
      .strict(),
    handler: (input, client) => {
      const { parent, body, channelConnectionId, ...query } = input;
      const params: CreateChannelConnectionParams = { ...query, channelConnectionId };
      return client.createChannelConnection(parent, body as ChannelConnection, params);
    },
  }),
  defineTool({
    name: "list_channels",
    description: "Lists the channels of a project location.",
    method: "GET",
    path: "/v1/{parent}/channels",
    inputSchema: z
      .object({
        parent: parentName,
        orderBy: z.string().optional().describe("Comma-separated sort fields"),
        pageSize: z.number().int().positive().optional(),
        pageToken: z.string().optional(),
        ...commonQuerySchema,
      })
      .strict(),
    handler: (input, client) => {
      const { parent, orderBy, pageSize, pageToken, ...query } = input;
      const params: ListChannelsParams = { ...query, orderBy, pageSize, pageToken };
      return client.listChannels(parent, params);
    },
  }),
  defineTool({
    name: "create_channel",
    description: "Creates a channel in a project location.",
    method: "POST",
    path: "/v1/{parent}/channels",
    inputSchema: z
      .object({
        parent: parentName,
        body: channelSchema,
        channelId: z.string().optional().describe("User-provided ID of the channel"),
        validateOnly: z.boolean().optional().describe("Validate the request without executing it"),
        ...commonQuerySchema,
      })
      .strict(),
    handler: (input, client) => {
      const { parent, body, channelId, validateOnly, ...query } = input;
      const params: CreateChannelParams = { ...query, channelId, validateOnly };
      return client.createChannel(parent, body as Channel, params);
    },
  }),
  defineTool({
    name: "list_providers",
    description: "Lists the event providers available in a project location.",
    method: "GET",
    path: "/v1/{parent}/providers",
    inputSchema: z
      .object({
        parent: parentName,
        filter: z.string().optional().describe("Filter applied to the list request"),
        orderBy: z.string().optional().describe("Comma-separated sort fields"),
        pageSize: z.number().int().positive().optional(),
        pageToken: z.string().optional(),
        ...commonQuerySchema,
      })
      .strict(),
    handler: (input, client) => {
      const { parent, filter, orderBy, pageSize, pageToken, ...query } = input;
      const params: ListProvidersParams = { ...query, filter, orderBy, pageSize, pageToken };
      return client.listProviders(parent, params);
    },
  }),
  defineTool({
    name: "list_triggers",
    description: "Lists the triggers of a project location.",
    method: "GET",
    path: "/v1/{parent}/triggers",
    inputSchema: z
      .object({
        parent: parentName,
        filter: z.string().optional().describe("AIP-160 filter, for example destination:gke"),
        orderBy: z.string().optional().describe("Comma-separated sort fields"),
        pageSize: z.number().int().positive().optional(),
        pageToken: z.string().optional(),
        ...commonQuerySchema,
      })
      .strict(),
    handler: (input, client) => {
      const { parent, filter, orderBy, pageSize, pageToken, ...query } = input;
      const params: ListTriggersParams = { ...query, filter, orderBy, pageSize, pageToken };
      return client.listTriggers(parent, params);
    },
  }),
  defineTool({
    name: "create_trigger",
    description: "Creates a new Eventarc trigger in a project location.",
    method: "POST",
    path: "/v1/{parent}/triggers",
    inputSchema: z
      .object({
        parent: parentName,
        body: triggerSchema,
        triggerId: z.string().optional().describe("User-provided ID of the trigger"),
        validateOnly: z.boolean().optional().describe("Validate the request without executing it"),
        ...commonQuerySchema,
      })
      .strict(),
    handler: (input, client) => {
      const { parent, body, triggerId, validateOnly, ...query } = input;
      const params: CreateTriggerParams = { ...query, triggerId, validateOnly };
      return client.createTrigger(parent, body as Trigger, params);
    },
  }),
  defineTool({
    name: "get_iam_policy",
    description: "Gets the IAM access control policy of a resource.",
    method: "GET",
    path: "/v1/{resource}:getIamPolicy",
    inputSchema: z
      .object({
        resource: resourceName,
        "options.requestedPolicyVersion": z
          .number()
          .int()
          .min(0)
          .optional()
          .describe("Maximum policy version used to format the policy"),
        ...commonQuerySchema,
      })
      .strict(),
    handler: (input, client) => {
      const { resource, "options.requestedPolicyVersion": requestedPolicyVersion, ...query } = input;
      const params: GetIamPolicyParams = {
        ...query,
        "options.requestedPolicyVersion": requestedPolicyVersion,
      };
      return client.getIamPolicy(resource, params);
    },
  }),
  defineTool({
    name: "set_iam_policy",
    description: "Replaces the IAM policy of a resource.",
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    inputSchema: z
      .object({ resource: resourceName, body: setIamPolicyRequestSchema, ...commonQuerySchema })
      .strict(),
    handler: (input, client) => {
      const { resource, body, ...query } = input;
      return client.setIamPolicy(resource, body as SetIamPolicyRequest, query as CommonQueryParams);
    },
  }),
  defineTool({
    name: "test_iam_permissions",
    description: "Returns the permissions the caller has on a resource.",
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    inputSchema: z
      .object({ resource: resourceName, body: testIamPermissionsRequestSchema, ...commonQuerySchema })
      .strict(),
    handler: (input, client) => {
      const { resource, body, ...query } = input;
      return client.testIamPermissions(resource, body as TestIamPermissionsRequest, query as CommonQueryParams);
    },
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: EventarcClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
