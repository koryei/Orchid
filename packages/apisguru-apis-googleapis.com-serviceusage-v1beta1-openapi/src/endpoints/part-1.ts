import type { EndpointSpec } from "./types";

/**
 * Operations of the Service Usage API (v1beta1), one short row per
 * `(METHOD, path)` pair declared in the OpenAPI document.
 */
export const ENDPOINTS_PART_1: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/v1beta1/operations",
    operationId: "serviceusage.operations.list",
  },
  {
    method: "DELETE",
    path: "/v1beta1/{name}",
    operationId: "serviceusage.services.consumerQuotaMetrics.limits.consumerOverrides.delete",
  },
  {
    method: "GET",
    path: "/v1beta1/{name}",
    operationId: "serviceusage.services.consumerQuotaMetrics.limits.get",
  },
  {
    method: "PATCH",
    path: "/v1beta1/{name}",
    operationId: "serviceusage.services.consumerQuotaMetrics.limits.consumerOverrides.patch",
  },
  {
    method: "POST",
    path: "/v1beta1/{name}:disable",
    operationId: "serviceusage.services.disable",
  },
  {
    method: "POST",
    path: "/v1beta1/{name}:enable",
    operationId: "serviceusage.services.enable",
  },
  {
    method: "GET",
    path: "/v1beta1/{parent}/adminOverrides",
    operationId: "serviceusage.services.consumerQuotaMetrics.limits.adminOverrides.list",
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}/adminOverrides",
    operationId: "serviceusage.services.consumerQuotaMetrics.limits.adminOverrides.create",
  },
  {
    method: "GET",
    path: "/v1beta1/{parent}/consumerOverrides",
    operationId: "serviceusage.services.consumerQuotaMetrics.limits.consumerOverrides.list",
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}/consumerOverrides",
    operationId: "serviceusage.services.consumerQuotaMetrics.limits.consumerOverrides.create",
  },
  {
    method: "GET",
    path: "/v1beta1/{parent}/consumerQuotaMetrics",
    operationId: "serviceusage.services.consumerQuotaMetrics.list",
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}/consumerQuotaMetrics:importAdminOverrides",
    operationId: "serviceusage.services.consumerQuotaMetrics.importAdminOverrides",
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}/consumerQuotaMetrics:importConsumerOverrides",
    operationId: "serviceusage.services.consumerQuotaMetrics.importConsumerOverrides",
  },
  {
    method: "GET",
    path: "/v1beta1/{parent}/services",
    operationId: "serviceusage.services.list",
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}/services:batchEnable",
    operationId: "serviceusage.services.batchEnable",
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}:generateServiceIdentity",
    operationId: "serviceusage.services.generateServiceIdentity",
  },
];
