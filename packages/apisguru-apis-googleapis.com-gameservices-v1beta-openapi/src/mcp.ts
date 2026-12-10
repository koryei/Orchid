import { z } from "zod";
import {
  GameServicesClient,
  type ClientOptions,
  type Empty,
  type ListLocationsResponse,
  type ListOperationsResponse,
  type Operation,
  type Policy,
  type SystemQueryParams,
  type TestIamPermissionsResponse,
} from "./client.js";

const SystemQuerySchema = z
  .object({
    "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
    access_token: z.string().optional().describe("OAuth access token."),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
    callback: z.string().optional().describe("JSONP callback name."),
    fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
    key: z.string().optional().describe("API key identifying your project for quota and reports."),
    oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
    prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks."),
    quotaUser: z.string().optional().describe("Arbitrary string (max 40 chars) used for quota accounting."),
    upload_protocol: z.string().optional().describe("Upload protocol for media, e.g. raw or multipart."),
    uploadType: z.string().optional().describe("Legacy upload protocol for media, e.g. media or multipart."),
  })
  .strict();

function systemQueryOf(input: { system?: SystemQueryParams }): SystemQueryParams {
  return input.system ?? {};
}

const DeleteOperationInput = z
  .object({
    name: z.string().min(1).describe("The name of the operation resource to be deleted."),
    system: SystemQuerySchema.optional(),
  })
  .strict();

const GetOperationInput = z
  .object({
    name: z.string().min(1).describe("The name of the operation resource."),
    system: SystemQuerySchema.optional(),
  })
  .strict();

const ListLocationsInput = z
  .object({
    name: z.string().min(1).describe("The resource that owns the locations collection, if applicable."),
    filter: z.string().optional().describe('A filter to narrow down results, e.g. "displayName=tokyo" (AIP-160).'),
    includeUnrevealedLocations: z
      .boolean()
      .optional()
      .describe("If true, the returned list will include locations which are not yet revealed."),
    pageSize: z.number().int().min(1).optional().describe("The maximum number of results to return."),
    pageToken: z.string().optional().describe("A page token received from the next_page_token field."),
    system: SystemQuerySchema.optional(),
  })
  .strict();

const ListOperationsInput = z
  .object({
    name: z.string().min(1).describe("The name of the operation's parent resource."),
    filter: z.string().optional().describe("The standard list filter."),
    pageSize: z.number().int().min(1).optional().describe("The standard list page size."),
    pageToken: z.string().optional().describe("The standard list page token."),
    system: SystemQuerySchema.optional(),
  })
  .strict();

const CancelOperationBody = z
  .object({})
  .strict()
  .describe("CancelOperationRequest payload; the message defines no fields.");

const CancelOperationInput = z
  .object({
    name: z.string().min(1).describe("The name of the operation resource to be cancelled."),
    body: CancelOperationBody.optional(),
    system: SystemQuerySchema.optional(),
  })
  .strict();

const GetIamPolicyInput = z
  .object({
    resource: z.string().min(1).describe("REQUIRED: The resource for which the policy is being requested."),
    requestedPolicyVersion: z
      .number()
      .int()
      .min(0)
      .optional()
      .describe("The maximum policy version used to format the policy (0, 1 or 3)."),
    system: SystemQuerySchema.optional(),
  })
  .strict();

const PolicyInput = z
  .object({
    version: z.number().int().optional().describe("Specifies the format of the policy (0, 1 or 3)."),
    etag: z.string().optional().describe("Opaque optimistic-concurrency token returned by getIamPolicy."),
    bindings: z
      .array(
        z
          .object({
            role: z.string().optional().describe("Role assigned to the members, e.g. roles/viewer."),
            members: z.array(z.string()).optional().describe("Principals requesting access."),
            bindingId: z.string().optional(),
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
      .optional()
      .describe("Associates members with a role."),
    auditConfigs: z
      .array(
        z
          .object({
            service: z.string().optional(),
            auditLogConfigs: z
              .array(
                z
                  .object({
                    logType: z.string().optional(),
                    exemptedMembers: z.array(z.string()).optional(),
                    ignoreChildExemptions: z.boolean().optional(),
                  })
                  .strict()
              )
              .optional(),
          })
          .strict()
      )
      .optional()
      .describe("Cloud audit logging configuration."),
    rules: z.array(z.object({}).passthrough()).optional().describe("Legacy IAM rules."),
  })
  .strict();

const SetIamPolicyInput = z
  .object({
    resource: z.string().min(1).describe("REQUIRED: The resource for which the policy is being specified."),
    body: z
      .object({
        policy: PolicyInput.optional().describe("The complete policy to be applied to the resource."),
        updateMask: z.string().optional().describe("FieldMask specifying which fields of the policy to modify."),
      })
      .strict()
      .describe("SetIamPolicyRequest payload."),
    system: SystemQuerySchema.optional(),
  })
  .strict();

const TestIamPermissionsInput = z
  .object({
    resource: z.string().min(1).describe("REQUIRED: The resource for which the policy detail is being requested."),
    body: z
      .object({
        permissions: z.array(z.string()).optional().describe("The set of permissions to check for the resource."),
      })
      .strict()
      .describe("TestIamPermissionsRequest payload."),
    system: SystemQuerySchema.optional(),
  })
  .strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

/** Builds one semantic MCP tool per OpenAPI operation: strict Zod schema plus executable handler. */
export function createMcpTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = (): GameServicesClient => new GameServicesClient(options);
  return [
    {
      name: "gameservices_delete_operation",
      description: "Deletes a long-running operation, indicating the client is no longer interested in the result.",
      method: "DELETE",
      path: "/v1beta/{name}",
      operationId: "gameservices.projects.locations.operations.delete",
      inputSchema: DeleteOperationInput,
      handler: async (input: unknown): Promise<Empty> => {
        const parsed = DeleteOperationInput.parse(input);
        return client().deleteOperation({ name: parsed.name, system: systemQueryOf(parsed) });
      },
    },
    {
      name: "gameservices_get_operation",
      description: "Gets the latest state of a long-running operation so the result can be polled.",
      method: "GET",
      path: "/v1beta/{name}",
      operationId: "gameservices.projects.locations.operations.get",
      inputSchema: GetOperationInput,
      handler: async (input: unknown): Promise<Operation> => {
        const parsed = GetOperationInput.parse(input);
        return client().getOperation({ name: parsed.name, system: systemQueryOf(parsed) });
      },
    },
    {
      name: "gameservices_list_locations",
      description: "Lists information about the supported locations for the Game Services API.",
      method: "GET",
      path: "/v1beta/{name}/locations",
      operationId: "gameservices.projects.locations.list",
      inputSchema: ListLocationsInput,
      handler: async (input: unknown): Promise<ListLocationsResponse> => {
        const parsed = ListLocationsInput.parse(input);
        return client().listLocations({
          name: parsed.name,
          filter: parsed.filter,
          includeUnrevealedLocations: parsed.includeUnrevealedLocations,
          pageSize: parsed.pageSize,
          pageToken: parsed.pageToken,
          system: systemQueryOf(parsed),
        });
      },
    },
    {
      name: "gameservices_list_operations",
      description: "Lists operations that match the specified filter in the request.",
      method: "GET",
      path: "/v1beta/{name}/operations",
      operationId: "gameservices.projects.locations.operations.list",
      inputSchema: ListOperationsInput,
      handler: async (input: unknown): Promise<ListOperationsResponse> => {
        const parsed = ListOperationsInput.parse(input);
        return client().listOperations({
          name: parsed.name,
          filter: parsed.filter,
          pageSize: parsed.pageSize,
          pageToken: parsed.pageToken,
          system: systemQueryOf(parsed),
        });
      },
    },
    {
      name: "gameservices_cancel_operation",
      description: "Starts asynchronous cancellation on a long-running operation.",
      method: "POST",
      path: "/v1beta/{name}:cancel",
      operationId: "gameservices.projects.locations.operations.cancel",
      inputSchema: CancelOperationInput,
      handler: async (input: unknown): Promise<Empty> => {
        const parsed = CancelOperationInput.parse(input);
        return client().cancelOperation({
          name: parsed.name,
          body: parsed.body ?? {},
          system: systemQueryOf(parsed),
        });
      },
    },
    {
      name: "gameservices_get_iam_policy",
      description: "Gets the access control policy for a game server deployment resource.",
      method: "GET",
      path: "/v1beta/{resource}:getIamPolicy",
      operationId: "gameservices.projects.locations.gameServerDeployments.getIamPolicy",
      inputSchema: GetIamPolicyInput,
      handler: async (input: unknown): Promise<Policy> => {
        const parsed = GetIamPolicyInput.parse(input);
        return client().getIamPolicy({
          resource: parsed.resource,
          requestedPolicyVersion: parsed.requestedPolicyVersion,
          system: systemQueryOf(parsed),
        });
      },
    },
    {
      name: "gameservices_set_iam_policy",
      description: "Sets the access control policy on the specified game server deployment resource.",
      method: "POST",
      path: "/v1beta/{resource}:setIamPolicy",
      operationId: "gameservices.projects.locations.gameServerDeployments.setIamPolicy",
      inputSchema: SetIamPolicyInput,
      handler: async (input: unknown): Promise<Policy> => {
        const parsed = SetIamPolicyInput.parse(input);
        return client().setIamPolicy({
          resource: parsed.resource,
          body: parsed.body,
          system: systemQueryOf(parsed),
        });
      },
    },
    {
      name: "gameservices_test_iam_permissions",
      description: "Returns permissions that a caller has on the specified game server deployment resource.",
      method: "POST",
      path: "/v1beta/{resource}:testIamPermissions",
      operationId: "gameservices.projects.locations.gameServerDeployments.testIamPermissions",
      inputSchema: TestIamPermissionsInput,
      handler: async (input: unknown): Promise<TestIamPermissionsResponse> => {
        const parsed = TestIamPermissionsInput.parse(input);
        return client().testIamPermissions({
          resource: parsed.resource,
          body: parsed.body,
          system: systemQueryOf(parsed),
        });
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createMcpTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
