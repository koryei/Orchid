/**
 * Shared fixtures of the URL hardening tests. Kept out of the test files so
 * both the SDK and MCP suites can measure the same origin.
 */
import { AzureClient } from "../src/client";

/** Azure Resource Manager root used by every fixture. */
export const BASE = "https://management.azure.com";

/** A client bound to {@link BASE}. */
export function baseClient(): AzureClient {
  return new AzureClient({ baseUrl: BASE });
}

/** Origin of a built URL, as the SSRF guard compares it. */
export function originOf(path: string): string {
  return baseClient().buildUrl(path).origin;
}
