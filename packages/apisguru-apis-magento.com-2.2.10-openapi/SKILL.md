---
name: apisguru-apis-magento-com-2-2-10-openapi
description: Call the Magento B2B API (version 2.2.10, 455 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-magento.com-2.2.10-openapi. Use when a task mentions Magento B2B or operations such as customerAddressRepositoryV1DeleteByIdDelete, amazonPaymentAddressManagementV1GetBillingAddressPut, amazonPaymentAddressManagementV1GetShippingAddressPut.
---

# Magento B2B

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Magento B2B API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-magento.com-2.2.10-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-magento.com-2.2.10-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://example.com/rest/default`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 455 shown)

- `customerAddressRepositoryV1DeleteByIdDelete` — `DELETE /V1/addresses/{addressId}`: addresses/{addressId}
- `amazonPaymentAddressManagementV1GetBillingAddressPut` — `PUT /V1/amazon-billing-address/{amazonOrderReferenceId}`: amazon-billing-address/{amazonOrderReferenceId}
- `amazonPaymentAddressManagementV1GetShippingAddressPut` — `PUT /V1/amazon-shipping-address/{amazonOrderReferenceId}`: amazon-shipping-address/{amazonOrderReferenceId}
- `amazonPaymentOrderInformationManagementV1RemoveOrderReferenceDelete` — `DELETE /V1/amazon/order-ref`: amazon/order-ref
- `analyticsLinkProviderV1GetGet` — `GET /V1/analytics/link`: analytics/link
- `customerCustomerMetadataV1GetAllAttributesMetadataGet` — `GET /V1/attributeMetadata/customer`: attributeMetadata/customer
- `customerCustomerMetadataV1GetAttributeMetadataGet` — `GET /V1/attributeMetadata/customer/attribute/{attributeCode}`: attributeMetadata/customer/attribute/{attributeCode}
- `customerCustomerMetadataV1GetCustomAttributesMetadataGet` — `GET /V1/attributeMetadata/customer/custom`: attributeMetadata/customer/custom
- `customerCustomerMetadataV1GetAttributesGet` — `GET /V1/attributeMetadata/customer/form/{formCode}`: attributeMetadata/customer/form/{formCode}
- `customerAddressMetadataV1GetAllAttributesMetadataGet` — `GET /V1/attributeMetadata/customerAddress`: attributeMetadata/customerAddress
- `customerAddressMetadataV1GetAttributeMetadataGet` — `GET /V1/attributeMetadata/customerAddress/attribute/{attributeCode}`: attributeMetadata/customerAddress/attribute/{attributeCode}
- `customerAddressMetadataV1GetCustomAttributesMetadataGet` — `GET /V1/attributeMetadata/customerAddress/custom`: attributeMetadata/customerAddress/custom
- `customerAddressMetadataV1GetAttributesGet` — `GET /V1/attributeMetadata/customerAddress/form/{formCode}`: attributeMetadata/customerAddress/form/{formCode}
- `asynchronousOperationsBulkStatusV1GetBulkDetailedStatusGet` — `GET /V1/bulk/{bulkUuid}/detailed-status`: bulk/{bulkUuid}/detailed-status
- `asynchronousOperationsBulkStatusV1GetOperationsCountByBulkIdAndStatusGet` — `GET /V1/bulk/{bulkUuid}/operation-status/{status}`: bulk/{bulkUuid}/operation-status/{status}
- `asynchronousOperationsBulkStatusV1GetBulkShortStatusGet` — `GET /V1/bulk/{bulkUuid}/status`: bulk/{bulkUuid}/status
- `bundleProductOptionManagementV1SavePost` — `POST /V1/bundle-products/options/add`: bundle-products/options/add
- `bundleProductOptionTypeListV1GetItemsGet` — `GET /V1/bundle-products/options/types`: bundle-products/options/types
- `bundleProductOptionManagementV1SavePut` — `PUT /V1/bundle-products/options/{optionId}`: bundle-products/options/{optionId}
- `bundleProductLinkManagementV1GetChildrenGet` — `GET /V1/bundle-products/{productSku}/children`: bundle-products/{productSku}/children
- `bundleProductLinkManagementV1SaveChildPut` — `PUT /V1/bundle-products/{sku}/links/{id}`: bundle-products/{sku}/links/{id}
- `bundleProductLinkManagementV1AddChildByProductSkuPost` — `POST /V1/bundle-products/{sku}/links/{optionId}`: bundle-products/{sku}/links/{optionId}
- `bundleProductOptionRepositoryV1GetListGet` — `GET /V1/bundle-products/{sku}/options/all`: bundle-products/{sku}/options/all
- `bundleProductOptionRepositoryV1GetGet` — `GET /V1/bundle-products/{sku}/options/{optionId}`: bundle-products/{sku}/options/{optionId}
- `bundleProductOptionRepositoryV1DeleteByIdDelete` — `DELETE /V1/bundle-products/{sku}/options/{optionId}`: bundle-products/{sku}/options/{optionId}

## Verify

Run `bun test` inside `packages/apisguru-apis-magento.com-2.2.10-openapi/`.
