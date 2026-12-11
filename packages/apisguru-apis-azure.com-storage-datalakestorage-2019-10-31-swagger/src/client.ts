/**
 * Public entry point of the Azure Data Lake Storage Gen2 SDK.
 *
 * The implementation is split so every file stays small and readable:
 * `_head` holds the endpoint manifest and the response types, `_params` the
 * per-operation parameter interfaces and `_client` the typed client itself.
 */
export * from "./_head";
export * from "./_params";
export { ApiError, DataLakeStorageClient, createClient } from "./_client";
