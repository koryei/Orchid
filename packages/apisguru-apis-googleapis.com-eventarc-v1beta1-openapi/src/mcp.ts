/**
 * Semantic MCP (Model Context Protocol) server surface for the Google Cloud
 * Eventarc API v1beta1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link EventarcClient}.
 */
import { z } from "zod";
import { EventarcClient } from "./client";
import type { CallOptions, ListOptions, Trigger } from "./types";

/** A single MCP tool exposing one Eventarc operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (args: unknown, client: EventarcClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodType<unknown>, R>(config: {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: EventarcClient) => Promise<R>;
}): McpTool {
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

// ---- shared parameter schemas ---------------------------------------------

const resourceName = z
  .string()
  .min(1)
  .describe("Google resource name, e.g. projects/my-project/locations/us-central1/triggers/my-trigger");

const standardQuerySchema = z
  .object({
    "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
    access_token: z.string().optional().describe("OAuth access token."),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
    callback: z.string().optional().describe("JSONP callback."),
    fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
    key: z.string().optional().describe("API key."),
    oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
    prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks."),
    quotaUser: z.string().optional().describe("Quota user identifier."),
    upload_protocol: z.string().optional().describe("Upload protocol (raw, multipart)."),
    uploadType: z.string().optional().describe("Legacy upload protocol for media."),
  })
  .strict();

const cloudRunServiceSchema = z
  .object({
    service: z.string().optional().describe("The name of the Cloud Run service being addressed."),
    region: z.string().optional().describe("The region the Cloud Run service is deployed in."),
    path: z.string().optional().describe("The relative path on the Cloud Run service the events are sent to."),
  })
  .strict();

const destinationSchema = z
  .object({
    cloudRunService: cloudRunServiceSchema.optional(),
    httpEndpoint: z
      .object({
        uri: z.string().optional().describe("The URI of the HTTP endpoint."),
        httpOptions: z
          .object({ selector: z.string().optional().describe("Path selector applied to the HTTP response.") })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Represents a target of an invocation over HTTP.");

const matchingCriteriaSchema = z
  .object({
    attribute: z.string().optional().describe("The name of a CloudEvents attribute."),
    value: z.string().optional().describe("The value for the attribute."),
  })
  .strict();

const triggerSchema = z
  .object({
    name: resourceName.optional(),
    uid: z.string().optional().describe("Output only. Server-assigned unique identifier."),
    createTime: z.string().optional().describe("Output only. The creation time."),
    updateTime: z.string().optional().describe("Output only. The last-modified time."),
    destination: destinationSchema.optional(),
    matchingCriteria: z.array(matchingCriteriaSchema).optional(),
    serviceAccount: z.string().optional().describe("IAM service account email associated with the trigger."),
    labels: z.record(z.string(), z.string()).optional().describe("User labels attached to the trigger."),
    etag: z.string().optional().describe("Output only. Server-computed checksum."),
  })
  .strict();

const policySchema = z
  .object({
    version: z.number().int().optional().describe("Specifies the format of the policy (0, 1 or 3)."),
    bindings: z
      .array(
        z
          .object({
            role: z.string().optional().describe("Role assigned to the members."),
            members: z.array(z.string()).optional().describe("Principals requesting access."),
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
    etag: z.string().optional().describe("Optimistic concurrency control token."),
  })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "eventarc_triggers_delete",
    description: "Deletes a single Eventarc trigger.",
    method: "DELETE",
    path: "/v1beta1/{name}",
    inputSchema: z
      .object({
        name: resourceName,
        allowMissing: z.boolean().optional().describe("Succeed even if the trigger is not found."),
        etag: z.string().optional().describe("Delete only when the etag matches the current resource etag."),
        validateOnly: z.boolean().optional().describe("Validate the request without executing it."),
        query: standardQuerySchema.optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.deleteTrigger(input.name, {
        ...(input.query as CallOptions | undefined),
        allowMissing: input.allowMissing,
        etag: input.etag,
        validateOnly: input.validateOnly,
      }),
  }),
  defineTool({
    name: "eventarc_triggers_get",
    description: "Gets a single Eventarc trigger by resource name.",
    method: "GET",
    path: "/v1beta1/{name}",
    inputSchema: z.object({ name: resourceName, query: standardQuerySchema.optional() }).strict(),
    handler: (input, client) => client.getTrigger(input.name, input.query as CallOptions | undefined),
  }),
  defineTool({
    name: "eventarc_triggers_update",
    description: "Updates a single Eventarc trigger (patch semantics with an optional field mask).",
    method: "PATCH",
    path: "/v1beta1/{name}",
    inputSchema: z
      .object({
        name: resourceName,
        body: triggerSchema,
        allowMissing: z.boolean().optional().describe("Create the trigger when it is missing."),
        updateMask: z.string().optional().describe('Fields to update; use "*" for all provided fields.'),
        validateOnly: z.boolean().optional().describe("Validate the request without executing it."),
        query: standardQuerySchema.optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.updateTrigger(input.name, input.body as Trigger, {
        ...(input.query as CallOptions | undefined),
        allowMissing: input.allowMissing,
        updateMask: input.updateMask,
        validateOnly: input.validateOnly,
      }),
  }),
  defineTool({
    name: "eventarc_locations_list",
    description: "Lists the Google Cloud locations supported by Eventarc.",
    method: "GET",
    path: "/v1beta1/{name}/locations",
    inputSchema: z
      .object({
        name: resourceName,
        filter: z.string().optional().describe("AIP-160 filter narrowing the results."),
        pageSize: z.number().int().positive().optional().describe("Maximum number of results to return."),
        pageToken: z.string().optional().describe("Token for the next page of results."),
        query: standardQuerySchema.optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.listLocations(input.name, {
        ...(input.query as ListOptions | undefined),
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "eventarc_operations_list",
    description: "Lists long-running operations that match the specified filter.",
    method: "GET",
    path: "/v1beta1/{name}/operations",
    inputSchema: z
      .object({
        name: resourceName,
        filter: z.string().optional().describe("The standard list filter."),
        pageSize: z.number().int().positive().optional().describe("The standard list page size."),
        pageToken: z.string().optional().describe("The standard list page token."),
        query: standardQuerySchema.optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.listOperations(input.name, {
        ...(input.query as ListOptions | undefined),
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "eventarc_operations_cancel",
    description: "Starts asynchronous cancellation on a long-running Eventarc operation.",
    method: "POST",
    path: "/v1beta1/{name}:cancel",
    inputSchema: z
      .object({
        name: resourceName,
        body: z.object({}).strict().optional().describe("The CancelOperationRequest payload (empty)."),
        query: standardQuerySchema.optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.cancelOperation(input.name, input.body ?? {}, input.query as CallOptions | undefined),
  }),
  defineTool({
    name: "eventarc_triggers_list",
    description: "Lists the Eventarc triggers under a parent collection.",
    method: "GET",
    path: "/v1beta1/{parent}/triggers",
    inputSchema: z
      .object({
        parent: resourceName,
        orderBy: z.string().optional().describe('Comma separated sort fields, e.g. "name desc".'),
        pageSize: z.number().int().positive().optional().describe("Maximum number of triggers per page."),
        pageToken: z.string().optional().describe("Page token from a previous ListTriggers call."),
        query: standardQuerySchema.optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.listTriggers(input.parent, {
        ...(input.query as CallOptions | undefined),
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "eventarc_triggers_create",
    description: "Creates a new Eventarc trigger in a project and location.",
    method: "POST",
    path: "/v1beta1/{parent}/triggers",
    inputSchema: z
      .object({
        parent: resourceName,
        body: triggerSchema,
        triggerId: z.string().optional().describe("User-provided ID assigned to the trigger."),
        validateOnly: z.boolean().optional().describe("Validate the request without executing it."),
        query: standardQuerySchema.optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.createTrigger(input.parent, input.body as Trigger, {
        ...(input.query as CallOptions | undefined),
        triggerId: input.triggerId,
        validateOnly: input.validateOnly,
      }),
  }),
  defineTool({
    name: "eventarc_triggers_get_iam_policy",
    description: "Gets the IAM access control policy for a trigger resource.",
    method: "GET",
    path: "/v1beta1/{resource}:getIamPolicy",
    inputSchema: z
      .object({
        resource: resourceName,
        requestedPolicyVersion: z
          .number()
          .int()
          .min(0)
          .optional()
          .describe("Maximum policy version used to format the policy (0, 1 or 3)."),
        query: standardQuerySchema.optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.getIamPolicy(input.resource, {
        ...(input.query as CallOptions | undefined),
        requestedPolicyVersion: input.requestedPolicyVersion,
      }),
  }),
  defineTool({
    name: "eventarc_triggers_set_iam_policy",
    description: "Sets the IAM access control policy on a trigger resource, replacing any existing policy.",
    method: "POST",
    path: "/v1beta1/{resource}:setIamPolicy",
    inputSchema: z
      .object({
        resource: resourceName,
        body: z
          .object({
            policy: policySchema.optional(),
            updateMask: z.string().optional().describe("Field mask limiting which policy fields change."),
          })
          .strict(),
        query: standardQuerySchema.optional(),
      })
      .strict(),
    handler: (input, client) => client.setIamPolicy(input.resource, input.body, input.query as CallOptions | undefined),
  }),
  defineTool({
    name: "eventarc_triggers_test_iam_permissions",
    description: "Returns the permissions a caller has on a trigger resource.",
    method: "POST",
    path: "/v1beta1/{resource}:testIamPermissions",
    inputSchema: z
      .object({
        resource: resourceName,
        body: z
          .object({
            permissions: z.array(z.string()).optional().describe("Permissions to check; wildcards are not allowed."),
          })
          .strict(),
        query: standardQuerySchema.optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.testIamPermissions(input.resource, input.body, input.query as CallOptions | undefined),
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
