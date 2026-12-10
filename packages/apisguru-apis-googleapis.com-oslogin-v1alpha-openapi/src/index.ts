/**
 * Cloud OS Login API (v1alpha) SDK and semantic MCP server.
 *
 * @example
 * import { OsLoginClient, MCP_SERVER } from "@orchid/apisguru-apis-googleapis.com-oslogin-v1alpha-openapi";
 *
 * const client = new OsLoginClient({ accessToken: process.env.TOKEN });
 * const profile = await client.getLoginProfile("users/demo");
 */
export {
  ApiError,
  BASE_URL,
  OsLoginClient,
  SDK_ENDPOINTS,
  createClient,
  type ClientOptions,
  type DeleteSshPublicKeyQuery,
  type Empty,
  type EndpointSpec,
  type FetchLike,
  type GetLoginProfileQuery,
  type ImportSshPublicKeyQuery,
  type ImportSshPublicKeyResponse,
  type JsonObject,
  type LoginProfile,
  type LoginProfileView,
  type OperatingSystemType,
  type OperationId,
  type PatchSshPublicKeyQuery,
  type PathValue,
  type PosixAccount,
  type QueryValue,
  type RequestOptions,
  type SecurityKey,
  type SignSshPublicKeyRequest,
  type SignSshPublicKeyResponse,
  type SshPublicKey,
  type UniversalTwoFactor,
  type WebAuthn,
} from "./client";

export { findEndpoint } from "./endpoints";

export {
  MCP_SERVER,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
  pathParamNames,
  toolNameFor,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolDescriptor,
  type McpToolResult,
} from "./mcp";
