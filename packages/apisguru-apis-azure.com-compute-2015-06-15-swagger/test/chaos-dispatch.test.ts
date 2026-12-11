import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

const SUBSCRIPTION = "sub-dispatch";

/**
 * One server answering every ARM path with a small JSON envelope. Path
 * segments starting with `fail-` produce a 503 so the retry path is exercised
 * through real SDK dispatch, not only through `send`.
 */
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let requests = 0;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(request) {
      requests += 1;
      const url = new URL(request.url);
      if (url.pathname.includes("fail-")) {
        return new Response(JSON.stringify({ message: "unavailable" }), {
          status: 503,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ ok: true, path: url.pathname }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  });
  baseUrl = `http://localhost:${server.port}`;
});

afterAll(async () => {
  await server.stop(true);
});

function client(): OrchidClient {
  return new OrchidClient({ baseUrl, subscriptionId: SUBSCRIPTION, token: "dispatch-token", maxRetries: 0 });
}

/** Fill every placeholder of a path template with a safe sample value. */
function samplePath(path: string): string {
  return path.replace(/\{([^}]+)\}/g, (_match: string, name: string) =>
    name === "subscriptionId" ? SUBSCRIPTION : `sample-${name}`
  );
}

function pathParamsOf(path: string): Record<string, string> {
  const params: Record<string, string> = {};
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1] ?? "";
    if (name !== "subscriptionId") {
      params[name] = `sample-${name}`;
    }
  }
  return params;
}

describe("chaos: full endpoint dispatch against a live mock", () => {
  test("every SDK_ENDPOINT dispatches through invoke() and returns the envelope", async () => {
    const api = client();
    let dispatched = 0;
    for (const endpoint of SDK_ENDPOINTS) {
      const params = pathParamsOf(endpoint.path);
      const writes = endpoint.method !== "GET" && endpoint.method !== "DELETE";
      const result = await api.invoke<{ ok: boolean; path: string }>(endpoint.operationId, {
        pathParams: params,
        ...(writes ? { body: { sample: true } } : {}),
      });
      expect(result.ok).toBe(true);
      expect(result.path).toBe(samplePath(endpoint.path));
      dispatched += 1;
    }
    expect(dispatched).toBe(SDK_ENDPOINTS.length);
    expect(requests).toBe(SDK_ENDPOINTS.length);
  });

  test("every MCP tool dispatches with valid path parameters", async () => {
    const mcp = createMcpServer(client());
    for (const tool of MCP_TOOLS) {
      const input: Record<string, unknown> = pathParamsOf(tool.path);
      if (tool.method !== "GET" && tool.method !== "DELETE") {
        input.body = { sample: true };
      }
      const result = await mcp.callTool(tool.name, input);
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.text).toContain('"ok":true');
    }
  });

  test("a 503 from the mock surfaces as an MCP error with the status prefix", async () => {
    const mcp = createMcpServer(client());
    const result = await mcp.callTool("availability_sets_get", {
      resourceGroupName: "fail-rg",
      availabilitySetName: "as-1",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("a 503 from the mock rejects the SDK call with an ApiError", async () => {
    const error = await client()
      .getAvailabilitySet("fail-rg", "as-1")
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("HTTP 503");
    }
  });
});
