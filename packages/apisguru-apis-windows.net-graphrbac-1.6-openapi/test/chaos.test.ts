import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, GraphClient } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import {
  TENANT,
  empty,
  hang,
  json,
  makeClient,
  raw,
  startChaosServer,
  type ChaosHandle,
} from "./chaos-server";

const chaos: ChaosHandle = startChaosServer();

beforeEach(() => {
  chaos.reset();
});

afterAll(() => {
  chaos.stop();
});

describe("chaos: 429 rate limiting", () => {
  test("retries after a 429 and succeeds", async () => {
    chaos.state.queue = [json({ "odata.error": { code: "throttled" } }, 429, { "Retry-After": "0" }), json({ value: [] })];
    const client = makeClient(chaos, { maxRetries: 2 });
    await expect(client.listGroups()).resolves.toEqual({ value: [] });
    expect(chaos.state.hits).toHaveLength(2);
  });

  test("honours Retry-After seconds before retrying", async () => {
    chaos.state.queue = [json({}, 429, { "Retry-After": "1" }), json({ value: [] })];
    const client = makeClient(chaos, { maxRetries: 1 });
    const started = performance.now();
    await client.listUsers();
    expect(performance.now() - started).toBeGreaterThanOrEqual(900);
    expect(chaos.state.hits).toHaveLength(2);
  });

  test("falls back to exponential backoff when Retry-After is malformed", async () => {
    chaos.state.queue = [json({}, 429, { "Retry-After": "soon" }), json({}, 429, { "Retry-After": "later" }), json({ value: [] })];
    const client = makeClient(chaos, { maxRetries: 2, baseDelayMs: 1 });
    await expect(client.listDomains()).resolves.toEqual({ value: [] });
    expect(chaos.state.hits).toHaveLength(3);
  });

  test("surfaces ApiError with the parsed body when 429 retries are exhausted", async () => {
    chaos.state.fallback = json({ "odata.error": { code: "TooManyRequests" } }, 429, { "Retry-After": "0" });
    const client = makeClient(chaos, { maxRetries: 1 });
    const error: unknown = await client.getApplication("app-1").catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ "odata.error": { code: "TooManyRequests" } });
    }
    expect(chaos.state.hits).toHaveLength(2);
  });
});

describe("chaos: transient gateway outages", () => {
  test("retries 502 then succeeds", async () => {
    chaos.state.queue = [json({ message: "bad gateway" }, 502), json({ objectId: "g-1", displayName: "G" })];
    const client = makeClient(chaos, { maxRetries: 2 });
    await expect(client.getGroup("g-1")).resolves.toMatchObject({ objectId: "g-1" });
    expect(chaos.state.hits).toHaveLength(2);
  });

  test("retries 503 then succeeds", async () => {
    chaos.state.queue = [json({ message: "unavailable" }, 503), json({ value: [] })];
    const client = makeClient(chaos, { maxRetries: 2 });
    await expect(client.listServicePrincipals()).resolves.toEqual({ value: [] });
    expect(chaos.state.hits).toHaveLength(2);
  });

  test("retries 504 and reports the final status", async () => {
    chaos.state.fallback = json({ message: "gateway timeout" }, 504);
    const client = makeClient(chaos, { maxRetries: 2 });
    const error: unknown = await client.listApplications().catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
    expect(chaos.state.hits).toHaveLength(3);
  });

  test("retries 500 responses", async () => {
    chaos.state.queue = [json({ message: "boom" }, 500), json({ value: [{ name: "contoso.com" }] })];
    const client = makeClient(chaos, { maxRetries: 1 });
    const domains = await client.listDomains();
    expect(domains.value).toHaveLength(1);
  });

  test("does not retry 401 or 404", async () => {
    chaos.state.fallback = json({ "odata.error": { code: "Unauthorized" } }, 401);
    const client = makeClient(chaos, { maxRetries: 3 });
    await expect(client.listGroups()).rejects.toThrow("HTTP 401");
    expect(chaos.state.hits).toHaveLength(1);
    chaos.reset();
    chaos.state.fallback = json({ message: "missing" }, 404);
    await expect(client.getGroup("nope")).rejects.toThrow("HTTP 404");
    expect(chaos.state.hits).toHaveLength(1);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("AbortController timeout aborts a hanging request", async () => {
    chaos.state.fallback = hang;
    const client = makeClient(chaos, { timeoutMs: 50, maxRetries: 0 });
    const started = performance.now();
    await expect(client.getSignedInUser()).rejects.toThrow();
    expect(performance.now() - started).toBeLessThan(1_000);
  });

  test("a caller signal aborts a hanging request", async () => {
    chaos.state.fallback = hang;
    const client = makeClient(chaos, { timeoutMs: 5_000, maxRetries: 0 });
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 20);
    const started = performance.now();
    await expect(client.getSignedInUser({ signal: controller.signal })).rejects.toThrow();
    expect(performance.now() - started).toBeLessThan(1_000);
  });

  test("a timeout is retried when retries remain", async () => {
    chaos.state.queue = [hang, json({ objectId: "u-1" })];
    const client = makeClient(chaos, { timeoutMs: 40, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.getUser("u-1")).resolves.toMatchObject({ objectId: "u-1" });
    expect(chaos.state.hits).toHaveLength(2);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("returns raw text for malformed JSON on a 200 response", async () => {
    chaos.state.fallback = raw("{not-json", 200);
    const client = makeClient(chaos);
    const result: unknown = await client.listGroups();
    expect(result).toBe("{not-json");
  });

  test("keeps the malformed error body on a failing response", async () => {
    chaos.state.fallback = raw("<html>bad gateway</html>", 502);
    const client = makeClient(chaos, { maxRetries: 0 });
    const error: unknown = await client.listGroups().catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(502);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("204 responses resolve to undefined for delete operations", async () => {
    chaos.state.fallback = empty(204);
    const client = makeClient(chaos);
    await expect(client.deleteGroup("g-1")).resolves.toBeUndefined();
    await expect(client.removeGroupMember("g-1", "m-1")).resolves.toBeUndefined();
    expect(chaos.state.hits[1]?.method).toBe("DELETE");
  });

  test("204 responses on non-empty operations resolve to undefined", async () => {
    chaos.state.fallback = empty(204);
    const client = makeClient(chaos);
    await expect(client.getGroup("g-1")).resolves.toBeUndefined();
  });

  test("empty 200 bodies resolve to undefined", async () => {
    chaos.state.fallback = raw("", 200);
    const client = makeClient(chaos);
    await expect(client.listUsers()).resolves.toBeUndefined();
  });

  test("MCP tools report empty responses as an ok envelope", async () => {
    chaos.state.fallback = empty(204);
    const tools = createMcpTools(makeClient(chaos));
    const tool = tools.find((entry) => entry.name === "groups_delete");
    if (!tool) {
      throw new Error("groups_delete tool missing");
    }
    const result = await tool.handler({ objectId: "g-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"ok":true}');
  });
});

describe("chaos: stateful concurrency", () => {
  test("many concurrent requests each reach the server", async () => {
    const client = makeClient(chaos);
    const results = await Promise.all(Array.from({ length: 12 }, (_value, index) => client.getUser(`u-${index}`)));
    expect(results).toHaveLength(12);
    expect(chaos.state.hits).toHaveLength(12);
    const paths = new Set(chaos.state.hits.map((hit) => hit.path));
    expect(paths.size).toBe(12);
  });

  test("a burst of 429 responses retries independently per request", async () => {
    for (let index = 0; index < 4; index += 1) {
      chaos.state.queue.push(json({}, 429, { "Retry-After": "0" }));
    }
    const client = makeClient(chaos, { maxRetries: 1 });
    const results = await Promise.all([
      client.listGroups(),
      client.listUsers(),
      client.listDomains(),
      client.listApplications(),
    ]);
    expect(results).toHaveLength(4);
    expect(chaos.state.hits).toHaveLength(8);
  });

  test("query parameters and JSON bodies survive the round trip", async () => {
    chaos.state.fallback = json({ objectId: "g-1" });
    const client = makeClient(chaos);
    await client.listUsers({ $filter: "startswith(displayName,'a')", $top: 5 });
    await client.createGroup({ displayName: "g", mailEnabled: false, mailNickname: "g", securityEnabled: true });
    const first = chaos.state.hits[0];
    expect(first?.search).toContain("api-version=1.6");
    expect(decodeURIComponent(first?.search ?? "")).toContain("$top=5");
    const second = chaos.state.hits[1];
    expect(second?.method).toBe("POST");
    expect(JSON.parse(second?.body ?? "{}")).toMatchObject({ displayName: "g" });
  });

  test("MCP handlers surface server failures and stay usable afterwards", async () => {
    chaos.state.queue = [json({ "odata.error": { code: "Unavailable" } }, 503), json({ objectId: "u-1" })];
    const server = createMcpServer(makeClient(chaos, { maxRetries: 1 }));
    const failure = await server.callTool("users_get", { upnOrObjectId: "u-1" });
    expect(failure.isError).toBeUndefined();
    chaos.reset();
    chaos.state.fallback = json({ "odata.error": { code: "Unauthorized" } }, 401);
    const rejected = await server.callTool("users_get", { upnOrObjectId: "u-1" });
    expect(rejected.isError).toBe(true);
    expect(rejected.content[0]?.text).toBe("401: HTTP 401 for GET /{tenantID}/users/{upnOrObjectId}");
    const recovered = createMcpServer(new GraphClient({ baseUrl: chaos.baseUrl, tenantId: TENANT }));
    chaos.state.fallback = json({ objectId: "u-2" });
    const ok = await recovered.callTool("users_get", { upnOrObjectId: "u-2" });
    expect(ok.isError).toBeUndefined();
  });
});
