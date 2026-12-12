/**
 * Zero-dependency TypeScript SDK for the Azure IoT Hub management API
 * (`apisguru-apis-azure.com-iothub-2019-03-22-preview-swagger`).
 *
 * The endpoint table, the request engine and the public types are shared code
 * from `@factory/core`, so this file only re-exports the SDK surface:
 * `SDK_ENDPOINTS`, `IotHubClient`, `ApiError`, `TimeoutError` and `createClient`.
 */
export * from "@factory/core/kits/apisguru-apis-azure.com-iothub-2019-03-22-preview-swagger/types";
export * from "@factory/core/kits/apisguru-apis-azure.com-iothub-2019-03-22-preview-swagger/endpoints";
export * from "@factory/core/kits/apisguru-apis-azure.com-iothub-2019-03-22-preview-swagger/engine";
