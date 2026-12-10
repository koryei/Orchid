/**
 * Types-only entry point for the Azure App Service Plans SDK.
 *
 * Consumers that need only compile-time shapes can import from here so that
 * no runtime client code is pulled into their bundle.
 */

export type {
  AppServicePlan,
  AppServicePlanCollection,
  AppServicePlanPatchResource,
  ArmResource,
  Capability,
  ClientOptions,
  CommonParams,
  CsmUsageQuotaCollection,
  EndpointSpec,
  FetchLike,
  GatewayParams,
  HybridConnection,
  HybridConnectionCollection,
  HybridConnectionKey,
  HybridConnectionLimits,
  JsonObject,
  PlanParams,
  QueryValue,
  RelayParams,
  ResourceCollection,
  ResourceGroupParams,
  ResourceMetricCollection,
  ResourceMetricDefinitionCollection,
  RouteParams,
  Site,
  SiteCollection,
  SkuDescription,
  VnetGateway,
  VnetInfo,
  VnetParams,
  VnetRoute,
  WorkerParams,
} from "./client";

export type {
  McpServer,
  McpTextContent,
  McpTool,
  McpToolResult,
} from "./mcp";
