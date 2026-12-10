export {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type BaseResource,
  type ClientOptions,
  type EndpointSpec,
  type FetchLike,
  type GetVirtualMachineScaleSetNetworkInterfaceParams,
  type ListVirtualMachineScaleSetNetworkInterfacesParams,
  type ListVirtualMachineScaleSetVMNetworkInterfacesParams,
  type NetworkInterface,
  type NetworkInterfaceList,
  type NetworkInterfaceProperties,
  type QueryValue,
  type RequestOptions,
} from "./client";

export {
  MCP_SERVER,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "./mcp";
