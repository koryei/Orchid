/**
 * Hostile-input hardened transport that refuses SSRF, path traversal,
 * prototype pollution, header injection, oversized payloads and token
 * leakage before anything reaches the network.
 */
export * from "@factory/core/kits/apisguru-apis-amazonaws.com-kafka-2018-11-14-openapi/secure";
