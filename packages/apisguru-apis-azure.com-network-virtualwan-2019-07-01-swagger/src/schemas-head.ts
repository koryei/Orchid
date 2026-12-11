import { z } from "zod";
import {
  MAX_DEPTH,
  MAX_PARAM,
  PATH_SEGMENT,
  headerName,
  headerValue,
  unsafeKey,
} from "./guard";

/**
 * Shared Zod primitives for the MCP input schemas: the subscription id and
 * one hardened string schema per path parameter of the Azure VirtualWAN API.
 */
const PARAM_NAMES = [
  "resourceGroupName",
  "gatewayName",
  "virtualHubName",
  "connectionName",
  "VirtualWANName",
  "virtualWANName",
  "p2SVpnServerConfigurationName",
  "linkConnectionName",
  "vpnSiteName",
  "vpnSiteLinkName",
] as const;

/** Maximum keys accepted in one request payload. */
const MAX_KEYS = 256;

/** Count the keys of a payload, refusing anything oversized. */
function keyCount(value: unknown, budget: { left: number }): boolean {
  if (budget.left < 0) return false;
  if (value === null || typeof value !== "object") return true;
  const entries = Array.isArray(value)
    ? (value as unknown[]).map((item, index) => [String(index), item] as const)
    : Object.entries(value as Record<string, unknown>);
  for (const [key, child] of entries) {
    if (unsafeKey(key)) return false;
    budget.left -= 1;
    if (!keyCount(child, budget)) return false;
  }
  return true;
}

/** Depth of a payload, measured iteratively so it can never overflow. */
function depthOf(value: unknown): number {
  let max = 0;
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  while (stack.length > 0) {
    const entry = stack.pop();
    if (!entry) break;
    max = Math.max(max, entry.depth);
    if (max > MAX_DEPTH) return max;
    const node = entry.node;
    if (node === null || typeof node !== "object") continue;
    const children = Array.isArray(node)
      ? (node as unknown[])
      : Object.values(node as Record<string, unknown>);
    for (const child of children) stack.push({ node: child, depth: entry.depth + 1 });
  }
  return max;
}

/** Bounded JSON payload schema (size, depth, key count, prototype keys). */
export const jsonPayload: z.ZodType<unknown> = z.unknown().refine(
  (value: unknown): boolean =>
    depthOf(value) <= MAX_DEPTH && keyCount(value, { left: MAX_KEYS }),
  { message: "Payload too large, too deep or containing unsafe keys" }
);

/** Header name schema used by the MCP header injection surface. */
export const headerNameSchema = z.string().min(1).max(MAX_PARAM).refine(
  (name: string): boolean => {
    try {
      headerName(name);
      return true;
    } catch {
      return false;
    }
  },
  { message: "Invalid header name" }
);

/** Header value schema rejecting CRLF and control characters. */
export const headerValueSchema = z.string().max(MAX_PARAM).refine(
  (value: string): boolean => {
    try {
      headerValue(value);
      return true;
    } catch {
      return false;
    }
  },
  { message: "Invalid header value" }
);

/** Optional subscription id, resolved from client defaults when omitted. */
export const subscriptionId = z
  .string()
  .min(1)
  .max(MAX_PARAM)
  .regex(PATH_SEGMENT, "Unsafe subscription id")
  .optional()
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

/** One hardened path parameter: bounded, single segment, no traversal. */
const pathParam = (name: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(MAX_PARAM)
    .regex(PATH_SEGMENT, "Unsafe path parameter")
    .describe(`The ${name} path parameter`);

/** Path parameter schemas keyed by the placeholder found in the path template. */
export const PATH_PARAMS: Readonly<Record<string, z.ZodString>> = Object.fromEntries(
  PARAM_NAMES.map((name) => [name, pathParam(name)])
);
