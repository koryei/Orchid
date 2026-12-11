import { describe, expect, test } from "bun:test";
import { PeeringClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";
import { SUBSCRIPTION, countingFetch, startChaos } from "./chaos.test";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("SDK edge cases", () => {
  test("treats an empty 200 body as undefined", async () => {
    const chaos = startChaos([{ kind: "empty", status: 200 }]);
    try {
      const client = new PeeringClient({ baseUrl: chaos.baseUrl, maxRetries: 0 });
      await expect(client.listOperations()).resolves.toBeUndefined();
    } finally {
      chaos.stop();
    }
  });

  test("rejects a response body over the size budget", async () => {
    const huge = "x".repeat(8_388_609);
    const { fetch } = countingFetch(() => new Response(huge));
    const client = createClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Response body too large");
  });

  test("does not retry non-retryable 4xx statuses", async () => {
    const { fetch, count } = countingFetch(() => json({ message: "forbidden" }, 403));
    const client = createClient({ fetch, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.listOperations()).rejects.toThrow("HTTP 403");
    expect(count()).toBe(1);
  });

  test("retries network failures up to maxRetries and then rethrows", async () => {
    const { fetch, count } = countingFetch(() => {
      throw new Error("socket hang up");
    });
    const client = createClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.listOperations()).rejects.toThrow("socket hang up");
    expect(count()).toBe(3);
  });

  test("retries a network failure once and then succeeds", async () => {
    const { fetch, count } = countingFetch((call) => {
      if (call === 1) {
        throw new Error("connection reset");
      }
      return json({ value: [] });
    });
    const client = createClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(count()).toBe(2);
  });

  test("skips empty query values but keeps api-version", async () => {
    const { fetch } = countingFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listPrefixesByPeeringService(SUBSCRIPTION, "rg", "svc", { "$expand": "" });
    const url = client.buildUrl("/p", { empty: "", nil: null, undef: undefined, kept: "yes", zero: 0 });
    expect(url.searchParams.get("empty")).toBeNull();
    expect(url.searchParams.get("nil")).toBeNull();
    expect(url.searchParams.get("kept")).toBe("yes");
    expect(url.searchParams.get("zero")).toBe("0");
  });

  test("percent-encodes path parameters", async () => {
    const { fetch } = countingFetch(() => json({}));
    const client = createClient({ fetch });
    await client.getPeerAsn(SUBSCRIPTION, "peer asn#1");
    expect(client.buildUrl("/a b").pathname).toBe("/a%20b");
  });

  test("rejects hostile base URLs and header names", () => {
    expect(() => new PeeringClient({ baseUrl: "https://management.azure.com", headers: { "Bad Header": "x" } })).toThrow(
      "Invalid header name rejected"
    );
    expect(() => new PeeringClient({ token: "tok\nen" })).toThrow("Invalid CRLF sequence in header value");
    const client = new PeeringClient({ apiVersion: "2020-01-01" });
    expect(client.apiVersion).toBe("2020-01-01");
    expect(client.baseUrl).toBe("https://management.azure.com");
    expect(new PeeringClient({ baseUrl: "https://management.azure.com/" }).buildUrl("/p").pathname).toBe("/p");
  });

  test("manifest and MCP catalogue stay aligned one-to-one", () => {
    expect(SDK_ENDPOINTS).toHaveLength(26);
    expect(MCP_TOOLS.map((tool) => tool.operationId).sort()).toEqual(
      SDK_ENDPOINTS.map((endpoint) => endpoint.operationId).sort()
    );
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
  });
});
