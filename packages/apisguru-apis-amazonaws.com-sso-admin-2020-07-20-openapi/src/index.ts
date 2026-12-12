/**
 * Public entry of the SSO Admin SDK: the client, its endpoint manifest, the
 * hardening helpers and the MCP tool surface.
 */
export {
  SsoAdminClient,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  SDK_ENDPOINTS,
  createClient,
  AwsJsonTargetClient,
  SsoAdminApiError,
  SERVICE_TARGET_PREFIX,
  TARGET_HEADER,
  MAX_PAYLOAD_DEPTH,
  appendQuery,
  assertSafeHeader,
  assertSafeHeaders,
  assertSafePayload,
  encodePathParam,
  endpointPath,
  fillPath,
  methodName,
  resolveSameOrigin,
  sanitizeValue,
  scrubSecret,
  serializePayload,
  splitTemplate,
  startAuthRefresh,
} from "./client";

export { OPERATION_IDS, PAGINATED } from "./operations";
export type { OperationId, SsoAdminMethods } from "./operations";

export type * from "./reexports";

export type {
  AccessControlAttribute,
  AccessControlAttributeValue,
  AccountAssignment,
  AccountAssignmentOperationStatus,
  AccountAssignmentOperationStatusList,
  AccountAssignmentOperationStatusMetadata,
  AccountId,
  AttachedManagedPolicy,
  CustomerManagedPolicyReference,
  CustomerManagedPolicyReferenceList,
  Duration,
  InstanceAccessControlAttributeConfiguration,
  InstanceAccessControlAttributeConfigurationStatus,
  InstanceArn,
  InstanceList,
  InstanceMetadata,
  ManagedPolicyArn,
  MaxResults,
  PermissionSet,
  PermissionSetArn,
  PermissionSetList,
  PermissionSetProvisioningStatus,
  PermissionSetProvisioningStatusList,
  PermissionSetProvisioningStatusMetadata,
  PermissionsBoundary,
  PrincipalId,
  PrincipalType,
  ProvisionTargetType,
  ProvisioningStatus,
  RelayState,
  SsoAdminInput,
  SsoAdminRequestOptions,
  SsoAdminResponse,
  StatusValues,
  Tag,
  TagKeyList,
  TagList,
  TaggableResourceArn,
  TargetType,
  Token,
  UUId,
} from "./types";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools, assertSafeToolInput } from "./mcp";

export type {
  McpTool,
  SsoAdminInstanceArn,
  SsoAdminPermissionSetArn,
  SsoAdminToolName,
} from "./mcp";
