/**
 * Method surface of the generated client: one callable per OpenAPI operation,
 * plus the intersection type the MCP kit dispatches through.
 */
import type { ApiResult } from "./types";
import type { Transport } from "./transport";

/** One SDK operation callable: path parameters first, then body or query, then options. */
export type OperationMethod = (...args: unknown[]) => Promise<ApiResult<unknown>>;

/** Every operation of the OpenAPI document exposed as a method. */
export interface ApiMethods {
  listConnections: OperationMethod;
  deleteConnection: OperationMethod;
  getConnection: OperationMethod;
  updateConnectionTags: OperationMethod;
  createOrUpdateConnection: OperationMethod;
  getConnectionSharedKey: OperationMethod;
  setConnectionSharedKey: OperationMethod;
  resetConnectionSharedKey: OperationMethod;
  vpnDeviceConfigurationScript: OperationMethod;
  listLocalNetworkGateways: OperationMethod;
  deleteLocalNetworkGateway: OperationMethod;
  getLocalNetworkGateway: OperationMethod;
  updateLocalNetworkGatewayTags: OperationMethod;
  createOrUpdateLocalNetworkGateway: OperationMethod;
  listVirtualNetworkGateways: OperationMethod;
  deleteVirtualNetworkGateway: OperationMethod;
  getVirtualNetworkGateway: OperationMethod;
  updateVirtualNetworkGatewayTags: OperationMethod;
  createOrUpdateVirtualNetworkGateway: OperationMethod;
  listGatewayConnections: OperationMethod;
  generateVpnClientPackage: OperationMethod;
  generateVpnProfile: OperationMethod;
  getAdvertisedRoutes: OperationMethod;
  getBgpPeerStatus: OperationMethod;
  getLearnedRoutes: OperationMethod;
  getVpnClientIpsecParameters: OperationMethod;
  getVpnProfilePackageUrl: OperationMethod;
  resetVirtualNetworkGateway: OperationMethod;
  resetVpnClientSharedKey: OperationMethod;
  setVpnClientIpsecParameters: OperationMethod;
  listSupportedVpnDevices: OperationMethod;
}

/** Runtime client shape: the transport plus every generated method. */
export type GatewayClient = Transport & ApiMethods;
