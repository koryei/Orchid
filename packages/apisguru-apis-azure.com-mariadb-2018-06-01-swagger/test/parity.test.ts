/**
 * Exhaustive surface tests: every OpenAPI operation is dispatched once through
 * the SDK pipeline, and every generated MCP schema accepts a minimal valid
 * input, so no endpoint is left untested.
 */
import { describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS, type FetchLike, type Params } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
}

function recordingFetch(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: new URL(input instanceof Request ? input.url : String(input)).toString(),
      method: init?.method ?? "GET",
    });
    return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
  };
  return { fetch: fetchImpl, calls };
}

const FIXED: Readonly<Record<string, string>> = {
  subscriptionId: "sub",
  resourceGroupName: "rg",
  serverName: "srv",
  locationName: "westus",
  operationId: "op1",
};

const NAMED: Readonly<Record<string, string>> = {
  advisorName: "adv1",
  recommendedActionName: "act1",
};

function valueFor(placeholder: string): string {
  return FIXED[placeholder] ?? NAMED[placeholder] ?? "res1";
}

/** Params that satisfy every placeholder of a path template. */
function paramsFor(path: string): Record<string, unknown> {
  const params: Record<string, unknown> = {};
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const placeholder = match[1] ?? "";
    const key = FIXED[placeholder] !== undefined || NAMED[placeholder] !== undefined ? placeholder : "resourceName";
    params[key] = valueFor(placeholder);
  }
  return params;
}

function expectedPath(path: string): string {
  return path.replace(/\{([^}]+)\}/g, (_match, placeholder: string) => valueFor(placeholder));
}

describe("SDK: every operation dispatches to its OpenAPI path", () => {
  for (const endpoint of SDK_ENDPOINTS) {
    test(`${endpoint.method} ${endpoint.operationId}`, async () => {
      const { fetch, calls } = recordingFetch();
      const client = new OrchidClient({ fetch });
      await client.send(endpoint.method, endpoint.path, paramsFor(endpoint.path) as Params);
      expect(calls).toHaveLength(1);
      const url = new URL(calls[0]?.url ?? "");
      expect(calls[0]?.method).toBe(endpoint.method);
      expect(url.pathname).toBe(expectedPath(endpoint.path));
      expect(url.searchParams.get("api-version")).toBe("2018-06-01");
    });
  }
});

describe("MCP: every generated schema accepts a minimal valid input", () => {
  for (const tool of MCP_TOOLS) {
    test(tool.name, () => {
      const input = paramsFor(tool.path);
      if (tool.path.endsWith("/queryTexts")) {
        input.queryIds = ["1"];
      }
      if (tool.path.endsWith("/createRecommendedActionSession")) {
        input.databaseName = "db1";
      }
      if (tool.path.endsWith("/recommendedActions")) {
        input.sessionId = "session1";
      }
      if (!tool.inputSchema.safeParse(input).success) {
        input.body = { properties: { value: "on" } };
      }
      const parsed = tool.inputSchema.safeParse(input);
      if (!parsed.success) {
        throw new Error(`${tool.name}: ${parsed.error.issues.map((issue) => issue.message).join("; ")}`);
      }
      expect(parsed.success).toBe(true);
    });
  }
});
