export {
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  DEFAULT_SERVICE,
  Ec2InstanceConnectApiError,
  Ec2InstanceConnectClient,
  SDK_ENDPOINTS,
  createClient,
} from "./client";

export { TokenProvider } from "./auth";

export type { RefreshFn } from "./auth";

export {
  assertBodySize,
  assertPlainJson,
  assertSafeHeader,
  dropPollutionKeys,
  isPollutionKey,
  structuralProblem,
} from "./guard";

export {
  appendQuery,
  encodePathParam,
  fillPath,
  resolveSameOrigin,
  splitTemplate,
  targetHeader,
} from "./url";

export type { QueryParams, QueryValue, TemplateParts } from "./url";

export type {
  AvailabilityZone,
  Call,
  Ec2InstanceConnectClientConfig,
  EndpointSpec,
  InstanceId,
  InstanceOSUser,
  JsonObject,
  RequestId,
  RequestOptions,
  SdkEndpoint,
  SendSSHPublicKeyRequest,
  SendSSHPublicKeyResponse,
  SendSerialConsoleSSHPublicKeyRequest,
  SendSerialConsoleSSHPublicKeyResponse,
  SerialPort,
  SSHPublicKey,
  Success,
} from "./client";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool } from "./mcp";
