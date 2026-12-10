import { z } from "zod";
import {
  ApigatewayClient,
  type ApigatewayListLocationsResponse,
  type ApigatewayListOperationsResponse,
  type ApigatewayOperation,
  type ApigatewayPolicy,
  type ApigatewayTestIamPermissionsResponse,
  type ClientOptions,
  type CommonQueryParams,
  type Empty,
} from "./client.js";

/** Google API system parameters shared by every v1alpha2 method. */
const commonQueryShape = {
  dollarXgafv: z
    .enum(["1", "2"])
    .optional()
    .describe("V1 error format, sent as the $.xgafv query parameter."),
  accessToken: z.string().min(1).optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response."),
  callback: z.string().min(1).optional().describe("JSONP callback name."),
  fields: z
    .string()
    .min(1)
    .optional()
    .describe("Selector specifying which fields to include in a partial response."),
  key: z.string().min(1).optional().describe("API key identifying the calling project."),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation."),
  quotaUser: z
    .string()
    .max(40)
    .optional()
    .describe("Opaque quota identifier for server-side applications."),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol, for example raw."),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol, for example media."),
};

const ExprSchema = z
  .object({
    description: z.string().optional(),
    expression: z.string().optional(),
    location: z.string().optional(),
    title: z.string().optional(),
  })
  .strict();

const AuditLogConfigSchema = z
  .object({
    exemptedMembers: z.array(z.string()).optional(),
    logType: z.enum(["LOG_TYPE_UNSPECIFIED", "ADMIN_READ", "DATA_WRITE", "DATA_READ"]).optional(),
  })
  .strict();

const AuditConfigSchema = z
  .object({
    auditLogConfigs: z.array(AuditLogConfigSchema).optional(),
    service: z.string().optional(),
  })
  .strict();

const BindingSchema = z
  .object({
    condition: ExprSchema.optional(),
    members: z.array(z.string()).optional(),
    role: z.string().optional(),
  })
  .strict();

export const PolicySchema = z
  .object({
    auditConfigs: z.array(AuditConfigSchema).optional(),
    bindings: z.array(BindingSchema).optional(),
    etag: z.string().optional(),
    version: z.number().int().min(0).optional(),
  })
  .strict();

const resourceName = (label: string): z.ZodString =>
  z
    .string()
    .min(1)
    .describe(
      `Resource name for the ${label}, for example projects/my-project/locations/us-central1/operations/op-1.`
    );

export const DeleteOperationInput = z
  .object({ name: resourceName("operation to delete"), ...commonQueryShape })
  .strict();
export type DeleteOperationInput = z.infer<typeof DeleteOperationInput>;

export const GetOperationInput = z
  .object({ name: resourceName("operation to fetch"), ...commonQueryShape })
  .strict();
export type GetOperationInput = z.infer<typeof GetOperationInput>;

export const ListLocationsInput = z
  .object({
    name: resourceName("resource that owns the locations collection"),
    filter: z.string().min(1).optional().describe("AIP-160 filter, for example displayName=tokyo."),
    pageSize: z.number().int().min(1).optional().describe("Maximum number of results."),
    pageToken: z.string().min(1).optional().describe("Token from a previous response."),
    ...commonQueryShape,
  })
  .strict();
export type ListLocationsInput = z.infer<typeof ListLocationsInput>;

export const ListOperationsInput = z
  .object({
    name: resourceName("parent resource of the operations"),
    filter: z.string().min(1).optional().describe("The standard list filter."),
    pageSize: z.number().int().min(1).optional().describe("The standard list page size."),
    pageToken: z.string().min(1).optional().describe("The standard list page token."),
    ...commonQueryShape,
  })
  .strict();
export type ListOperationsInput = z.infer<typeof ListOperationsInput>;

export const CancelOperationInput = z
  .object({
    name: resourceName("operation to cancel"),
    body: z
      .object({})
      .strict()
      .optional()
      .describe("ApigatewayCancelOperationRequest; the message carries no fields."),
    ...commonQueryShape,
  })
  .strict();
export type CancelOperationInput = z.infer<typeof CancelOperationInput>;

export const GetIamPolicyInput = z
  .object({
    resource: resourceName("resource whose policy is requested"),
    optionsRequestedPolicyVersion: z
      .number()
      .int()
      .min(0)
      .max(3)
      .optional()
      .describe("Maximum policy version to format in the response."),
    ...commonQueryShape,
  })
  .strict();
export type GetIamPolicyInput = z.infer<typeof GetIamPolicyInput>;

export const SetIamPolicyInput = z
  .object({
    resource: resourceName("resource whose policy is replaced"),
    policy: PolicySchema.optional().describe("The complete policy to apply to the resource."),
    updateMask: z
      .string()
      .min(1)
      .optional()
      .describe("FieldMask of policy fields to modify, for example bindings,etag."),
    ...commonQueryShape,
  })
  .strict();
export type SetIamPolicyInput = z.infer<typeof SetIamPolicyInput>;

export const TestIamPermissionsInput = z
  .object({
    resource: resourceName("resource whose permissions are checked"),
    permissions: z
      .array(z.string().min(1))
      .optional()
      .describe("Permissions to check, for example apigateway.gateways.get."),
    ...commonQueryShape,
  })
  .strict();
export type TestIamPermissionsInput = z.infer<typeof TestIamPermissionsInput>;

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<unknown>;
}

function commonParams(input: Record<string, unknown>): CommonQueryParams {
  const params: CommonQueryParams = {};
  const dollarXgafv = input["dollarXgafv"];
  if (dollarXgafv === "1" || dollarXgafv === "2") params.dollarXgafv = dollarXgafv;
  const alt = input["alt"];
  if (alt === "json" || alt === "media" || alt === "proto") params.alt = alt;
  const accessToken = input["accessToken"];
  if (typeof accessToken === "string") params.accessToken = accessToken;
  const callback = input["callback"];
  if (typeof callback === "string") params.callback = callback;
  const fields = input["fields"];
  if (typeof fields === "string") params.fields = fields;
  const key = input["key"];
  if (typeof key === "string") params.key = key;
  const oauthToken = input["oauthToken"];
  if (typeof oauthToken === "string") params.oauthToken = oauthToken;
  const prettyPrint = input["prettyPrint"];
  if (typeof prettyPrint === "boolean") params.prettyPrint = prettyPrint;
  const quotaUser = input["quotaUser"];
  if (typeof quotaUser === "string") params.quotaUser = quotaUser;
  const uploadProtocol = input["uploadProtocol"];
  if (typeof uploadProtocol === "string") params.uploadProtocol = uploadProtocol;
  const uploadType = input["uploadType"];
  if (typeof uploadType === "string") params.uploadType = uploadType;
  return params;
}

export function createDeleteOperationTool(options: ClientOptions = {}): McpTool {
  return {
    name: "apigateway_delete_operation",
    description:
      "Deletes a long-running operation. The client signals it is no longer interested in the operation result; the operation itself is not cancelled.",
    method: "DELETE",
    path: "/v1alpha2/{name}",
    operationId: "apigateway.projects.locations.operations.delete",
    inputSchema: DeleteOperationInput,
    handler: async (input: unknown): Promise<Empty> => {
      const parsed = DeleteOperationInput.parse(input);
      const client = new ApigatewayClient(options);
      return client.deleteOperation(parsed.name, commonParams(parsed));
    },
  };
}

export function createGetOperationTool(options: ClientOptions = {}): McpTool {
  return {
    name: "apigateway_get_operation",
    description:
      "Gets the latest state of a long-running operation so clients can poll the operation result.",
    method: "GET",
    path: "/v1alpha2/{name}",
    operationId: "apigateway.projects.locations.operations.get",
    inputSchema: GetOperationInput,
    handler: async (input: unknown): Promise<ApigatewayOperation> => {
      const parsed = GetOperationInput.parse(input);
      const client = new ApigatewayClient(options);
      return client.getOperation(parsed.name, commonParams(parsed));
    },
  };
}

export function createListLocationsTool(options: ClientOptions = {}): McpTool {
  return {
    name: "apigateway_list_locations",
    description:
      "Lists information about the supported API Gateway locations, with optional AIP-160 filtering and pagination.",
    method: "GET",
    path: "/v1alpha2/{name}/locations",
    operationId: "apigateway.projects.locations.list",
    inputSchema: ListLocationsInput,
    handler: async (input: unknown): Promise<ApigatewayListLocationsResponse> => {
      const parsed = ListLocationsInput.parse(input);
      const client = new ApigatewayClient(options);
      return client.listLocations(parsed.name, {
        ...commonParams(parsed),
        filter: parsed.filter,
        pageSize: parsed.pageSize,
        pageToken: parsed.pageToken,
      });
    },
  };
}

export function createListOperationsTool(options: ClientOptions = {}): McpTool {
  return {
    name: "apigateway_list_operations",
    description:
      "Lists long-running operations under a resource that match the specified filter, with pagination.",
    method: "GET",
    path: "/v1alpha2/{name}/operations",
    operationId: "apigateway.projects.locations.operations.list",
    inputSchema: ListOperationsInput,
    handler: async (input: unknown): Promise<ApigatewayListOperationsResponse> => {
      const parsed = ListOperationsInput.parse(input);
      const client = new ApigatewayClient(options);
      return client.listOperations(parsed.name, {
        ...commonParams(parsed),
        filter: parsed.filter,
        pageSize: parsed.pageSize,
        pageToken: parsed.pageToken,
      });
    },
  };
}

export function createCancelOperationTool(options: ClientOptions = {}): McpTool {
  return {
    name: "apigateway_cancel_operation",
    description:
      "Starts asynchronous cancellation on a long-running operation. On success the operation becomes an operation with a CANCELLED error status.",
    method: "POST",
    path: "/v1alpha2/{name}:cancel",
    operationId: "apigateway.projects.locations.operations.cancel",
    inputSchema: CancelOperationInput,
    handler: async (input: unknown): Promise<Empty> => {
      const parsed = CancelOperationInput.parse(input);
      const client = new ApigatewayClient(options);
      return client.cancelOperation(parsed.name, parsed.body ?? {}, commonParams(parsed));
    },
  };
}

export function createGetIamPolicyTool(options: ClientOptions = {}): McpTool {
  return {
    name: "apigateway_get_iam_policy",
    description:
      "Gets the access control policy for a gateway resource. Returns an empty policy when the resource exists without a policy set.",
    method: "GET",
    path: "/v1alpha2/{resource}:getIamPolicy",
    operationId: "apigateway.projects.locations.gateways.getIamPolicy",
    inputSchema: GetIamPolicyInput,
    handler: async (input: unknown): Promise<ApigatewayPolicy> => {
      const parsed = GetIamPolicyInput.parse(input);
      const client = new ApigatewayClient(options);
      return client.getIamPolicy(parsed.resource, {
        ...commonParams(parsed),
        optionsRequestedPolicyVersion: parsed.optionsRequestedPolicyVersion,
      });
    },
  };
}

export function createSetIamPolicyTool(options: ClientOptions = {}): McpTool {
  return {
    name: "apigateway_set_iam_policy",
    description:
      "Sets the access control policy on a gateway resource, replacing any existing policy. May return NOT_FOUND, INVALID_ARGUMENT or PERMISSION_DENIED.",
    method: "POST",
    path: "/v1alpha2/{resource}:setIamPolicy",
    operationId: "apigateway.projects.locations.gateways.setIamPolicy",
    inputSchema: SetIamPolicyInput,
    handler: async (input: unknown): Promise<ApigatewayPolicy> => {
      const parsed = SetIamPolicyInput.parse(input);
      const client = new ApigatewayClient(options);
      const body: { policy?: ApigatewayPolicy; updateMask?: string } = {};
      if (parsed.policy !== undefined) body.policy = parsed.policy;
      if (parsed.updateMask !== undefined) body.updateMask = parsed.updateMask;
      return client.setIamPolicy(parsed.resource, body, commonParams(parsed));
    },
  };
}

export function createTestIamPermissionsTool(options: ClientOptions = {}): McpTool {
  return {
    name: "apigateway_test_iam_permissions",
    description:
      "Returns the subset of requested permissions that the caller holds on a gateway resource, for permission-aware UIs.",
    method: "POST",
    path: "/v1alpha2/{resource}:testIamPermissions",
    operationId: "apigateway.projects.locations.gateways.testIamPermissions",
    inputSchema: TestIamPermissionsInput,
    handler: async (input: unknown): Promise<ApigatewayTestIamPermissionsResponse> => {
      const parsed = TestIamPermissionsInput.parse(input);
      const client = new ApigatewayClient(options);
      const body = parsed.permissions === undefined ? {} : { permissions: parsed.permissions };
      return client.testIamPermissions(parsed.resource, body, commonParams(parsed));
    },
  };
}

export const MCP_TOOLS: readonly McpTool[] = [
  createDeleteOperationTool(),
  createGetOperationTool(),
  createListLocationsTool(),
  createListOperationsTool(),
  createCancelOperationTool(),
  createGetIamPolicyTool(),
  createSetIamPolicyTool(),
  createTestIamPermissionsTool(),
];

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
