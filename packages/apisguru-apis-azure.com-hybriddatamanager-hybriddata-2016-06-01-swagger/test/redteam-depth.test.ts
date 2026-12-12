import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { assertSameOrigin, sanitizeHeaderValue, sanitizeJson } from "../src/security";
import { DATA_MANAGER, DATA_STORE_RESOURCE, MANAGER, RESOURCE_GROUP, SUB_ID } from "./fixtures";

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const MANAGER_PARAMS = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, dataManagerName: MANAGER };

function emptyFetch(): FetchLike {
  return async () => json(DATA_MANAGER);
}

function hasOwnPropertyOf(value: unknown, key: string): boolean {
  return value !== null && typeof value === "object" && Object.prototype.hasOwnProperty.call(value, key);
}

describe("redteam depth: empty and malformed inputs", () => {
  test("empty path parameters are refused, not silently dropped", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    const unscoped = new OrchidClient();
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    expect(() => unscoped.buildUrl("/subscriptions/{subscriptionId}/x", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("malformed percent-encoding and non-finite numbers are refused", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "%zz" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: Number.NaN })).toThrow(
      "Unsafe path parameter"
    );
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: Number.POSITIVE_INFINITY })
    ).toThrow("Unsafe path parameter");
  });

  test("NUL bytes and CRLF in path parameters are refused", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    for (const value of ["a\u0000b", "a\r\nb", "a\nb"]) {
      expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: value })).toThrow(
        "Unsafe path parameter"
      );
    }
  });

  test("oversized and control-character query values are refused", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/dataManagers", {}, { $filter: "a".repeat(9000) })).toThrow(
      "Query parameter too long"
    );
    expect(() => client.buildUrl("/dataManagers", {}, { $filter: "a\r\nb" })).toThrow(
      "Query parameter contains control characters"
    );
  });

  test("empty query values are omitted rather than serialised", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    const url = client.buildUrl("/dataManagers", {}, { $filter: undefined, $expand: "", "api-version": "2016-06-01" });
    expect(url.searchParams.has("$filter")).toBe(false);
    expect(url.searchParams.has("$expand")).toBe(false);
    expect(url.searchParams.get("api-version")).toBe("2016-06-01");
  });
});

describe("redteam depth: response handling", () => {
  test("an error response with a hostile body still surfaces as ApiError", async () => {
    const fetchImpl: FetchLike = async () => json({ error: "boom", __proto__: { x: 1 } }, 500);
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    const error = await client.getDataManager(MANAGER_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
    }
  });

  test("a non-JSON error body is returned as text, not thrown as a parse error", async () => {
    const fetchImpl: FetchLike = async () => new Response("<html>bad gateway</html>", { status: 400 });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    const error = await client.getDataManager(MANAGER_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("Retry-After is capped so a hostile header cannot stall the caller", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      return calls === 1 ? json({}, 429, { "Retry-After": "999999" }) : json(DATA_MANAGER);
    };
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 1, baseDelayMs: 1 });
    const started = Date.now();
    await expect(client.getDataManager(MANAGER_PARAMS)).resolves.toEqual(DATA_MANAGER);
    expect(Date.now() - started).toBeLessThan(4000);
    expect(calls).toBe(2);
  });
});

describe("redteam depth: headers", () => {
  test("header values over the length cap are refused", () => {
    expect(() => sanitizeHeaderValue("a".repeat(4096))).toThrow("Header value too long");
    expect(sanitizeHeaderValue("short")).toBe("short");
  });

  test("a per-request header with CRLF is refused too", async () => {
    const client = new OrchidClient({ fetch: emptyFetch(), subscriptionId: SUB_ID });
    await expect(
      client.getDataManager(MANAGER_PARAMS, { headers: { "X-Trace": "ok\r\nX-Evil: 1" } })
    ).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("redteam depth: origin assertion", () => {
  test("assertSameOrigin rejects protocol downgrade and userinfo", () => {
    const base = new URL("https://management.azure.com");
    expect(() => assertSameOrigin(new URL("http://management.azure.com/x"), base)).toThrow("SSRF blocked");
    expect(() => assertSameOrigin(new URL("https://user:pw@management.azure.com/x"), base)).toThrow("SSRF blocked");
    expect(() => assertSameOrigin(new URL("https://management.azure.com.evil.test/x"), base)).toThrow("SSRF blocked");
    expect(() => assertSameOrigin(new URL("https://management.azure.com/x"), base)).not.toThrow();
  });
});

describe("redteam depth: prototype pollution in nested structures", () => {
  test("arrays and nested objects are sanitised recursively", () => {
    const value = JSON.parse('[{"constructor":{"prototype":{"polluted":true}}},"ok"]') as unknown;
    const clean = sanitizeJson(value) as unknown[];
    expect(clean[1]).toBe("ok");
    expect(hasOwnPropertyOf(clean[0], "constructor")).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("payload nesting beyond the limit is refused", () => {
    let deep: unknown = "leaf";
    for (let i = 0; i < 40; i += 1) {
      deep = { deep };
    }
    expect(() => sanitizeJson(deep)).toThrow("Payload nesting too deep");
  });
});

describe("redteam depth: MCP schemas", () => {
  test("every tool rejects CRLF in its string parameters", () => {
    for (const tool of MCP_TOOLS) {
      const parsed = tool.inputSchema.safeParse({ subscriptionId: "a\r\nb" });
      expect(parsed.success).toBe(false);
    }
  });

  test("every tool rejects a non-object payload", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse(null).success).toBe(false);
      expect(tool.inputSchema.safeParse("string").success).toBe(false);
    }
  });

  test("api-version is shape-checked instead of passed through verbatim", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list missing");
    }
    expect(tool.inputSchema.safeParse({ apiVersion: "2016-06-01" }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ apiVersion: "../../etc/passwd" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ apiVersion: "a".repeat(500) }).success).toBe(false);
  });

  test("filter parameters are length-bounded and CRLF-free", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "jobs_list_by_data_manager");
    if (!tool) {
      throw new Error("jobs_list_by_data_manager missing");
    }
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, dataManagerName: MANAGER };
    expect(tool.inputSchema.safeParse({ ...base, filter: "state eq 'Enabled'" }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ ...base, filter: "x".repeat(5000) }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...base, filter: "a\r\nb" }).success).toBe(false);
  });

  test("data store bodies reject unknown keys and oversized arrays", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: emptyFetch(), subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, dataManagerName: MANAGER };
    const unknownKey = await server.callTool("data_stores_create_or_update", {
      ...base,
      dataStoreName: "store",
      dataStore: { properties: { dataStoreTypeId: "t", state: "Enabled" }, extra: 1 },
    });
    expect(unknownKey.isError).toBe(true);
    const tooManySecrets = await server.callTool("data_stores_create_or_update", {
      ...base,
      dataStoreName: "store",
      dataStore: {
        properties: {
          dataStoreTypeId: "t",
          state: "Enabled",
          customerSecrets: Array.from({ length: 100 }, () => ({
            algorithm: "PlainText",
            keyIdentifier: "k",
            keyValue: "v",
          })),
        },
      },
    });
    expect(tooManySecrets.isError).toBe(true);
  });

  test("a valid data store call still succeeds after hardening", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: async () => json(DATA_STORE_RESOURCE), subscriptionId: SUB_ID })
    );
    const result = await server.callTool("data_stores_create_or_update", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      dataManagerName: MANAGER,
      dataStoreName: "store",
      dataStore: { properties: { dataStoreTypeId: "t", state: "Enabled" } },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe(DATA_STORE_RESOURCE.name);
  });
});
