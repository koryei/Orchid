import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type ClientOptions, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { empty, json, raw, startMockServer, wait, type MockServer } from "./helpers/mock-server";

const PARENT = "projects/p1/locations/us-central1";

const running: MockServer[] = [];

afterEach(async () => {
  while (running.length > 0) {
    const server = running.pop();
    if (server) {
      await server.stop();
    }
  }
});

async function serve(handler: Parameters<typeof startMockServer>[0]): Promise<MockServer> {
  const server = await startMockServer(handler);
  running.push(server);
  return server;
}

function clientFor(server: MockServer, overrides: Partial<ClientOptions> = {}): OrchidClient {
  return new OrchidClient({
    baseUrl: server.url,
    baseDelayMs: 1,
    timeoutMs: 500,
    maxRetries: 2,
    ...overrides,
  });
}

describe("429 rate limiting", () => {
  test("honours Retry-After seconds before the retry succeeds", async () => {
    const server = await serve((_request, index) =>
      index === 1 ? json({ error: { message: "quota" } }, 429, { "Retry-After": "1" }) : json({ locations: [] })
    );
    const started = Date.now();
    const response = await clientFor(server).listLocations(PARENT);
    expect(response).toEqual({ locations: [] });
    expect(server.requests).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("caps a huge Retry-After header instead of sleeping for it", async () => {
    const server = await serve((_request, index) =>
      index === 1 ? json({}, 429, { "Retry-After": "3600" }) : json({ operations: [] })
    );
    const started = Date.now();
    await clientFor(server).listOperations(PARENT);
    expect(Date.now() - started).toBeLessThan(5_000);
    expect(server.requests).toHaveLength(2);
  });

  test("exhausts retries and reports ApiError with the parsed body", async () => {
    const server = await serve(() => json({ error: { message: "quota" } }, 429, { "Retry-After": "0" }));
    const error = await clientFor(server, { maxRetries: 2 })
      .listBackups(PARENT)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ error: { message: "quota" } });
    }
    expect(server.requests).toHaveLength(3);
  });

  test("a non-numeric Retry-After falls back to linear backoff", async () => {
    const server = await serve((_request, index) =>
      index < 3 ? json({}, 429, { "Retry-After": "soon" }) : json({ backups: [] })
    );
    await expect(clientFor(server, { maxRetries: 3 }).listBackups(PARENT)).resolves.toEqual({ backups: [] });
    expect(server.requests).toHaveLength(3);
  });
});

describe("transient 5xx outages", () => {
  test("retries 502 then succeeds", async () => {
    const server = await serve((_request, index) => (index === 1 ? json({}, 502) : json({ restorePlans: [] })));
    await expect(clientFor(server).listRestorePlans(PARENT)).resolves.toEqual({ restorePlans: [] });
    expect(server.requests).toHaveLength(2);
  });

  test("survives a 503 / 504 / 503 sequence", async () => {
    const statuses = [503, 504, 503];
    const server = await serve((_request, index) => {
      const status = statuses[index - 1];
      return status === undefined ? json({ restores: [] }) : json({}, status);
    });
    await expect(clientFor(server, { maxRetries: 3 }).listRestores(PARENT)).resolves.toEqual({ restores: [] });
    expect(server.requests).toHaveLength(4);
  });

  test("gives up after the retry budget and keeps the last status", async () => {
    const server = await serve(() => json({}, 504));
    const error = await clientFor(server, { maxRetries: 1 })
      .listVolumeBackups(PARENT)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
    expect(server.requests).toHaveLength(2);
  });

  test("does not retry a 400 bad request", async () => {
    const server = await serve(() => json({ error: { message: "bad" } }, 400));
    await expect(clientFor(server, { maxRetries: 3 }).listVolumeRestores(PARENT)).rejects.toThrow("HTTP 400");
    expect(server.requests).toHaveLength(1);
  });

  test("retries a network failure and then succeeds", async () => {
    const server = await serve(() => json({ permissions: ["backup.get"] }));
    let calls = 0;
    const flaky: FetchLike = async (input, init) => {
      calls += 1;
      if (calls === 1) {
        throw new Error("socket hang up");
      }
      return globalThis.fetch(input, init);
    };
    const client = clientFor(server, { maxRetries: 2, fetch: flaky });
    await expect(client.testIamPermissions("projects/p1/locations/l", { permissions: ["backup.get"] })).resolves.toEqual({
      permissions: ["backup.get"],
    });
    expect(calls).toBe(2);
    expect(server.requests).toHaveLength(1);
  });
});

describe("timeouts and aborts", () => {
  test("AbortController timeout aborts a hanging response", async () => {
    const server = await serve(async () => {
      await wait(300);
      return json({ locations: [] });
    });
    const client = clientFor(server, { timeoutMs: 50, maxRetries: 0 });
    const error = await client.listLocations(PARENT).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(error instanceof ApiError).toBe(false);
  });

  test("a caller signal aborts an in-flight request", async () => {
    const server = await serve(async () => {
      await wait(300);
      return json({});
    });
    const controller = new AbortController();
    const client = clientFor(server, { maxRetries: 0, timeoutMs: 5_000 });
    const pending = client.listOperations(PARENT, {}, { signal: controller.signal });
    setTimeout(() => controller.abort(), 20);
    const error = await pending.catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
  });

  test("a request that finishes before the timeout is not aborted", async () => {
    const server = await serve(() => json({ locations: [{ locationId: "us-central1" }] }));
    const client = clientFor(server, { timeoutMs: 200, maxRetries: 0 });
    await expect(client.listLocations(PARENT)).resolves.toEqual({ locations: [{ locationId: "us-central1" }] });
  });
});

describe("malformed and empty payloads", () => {
  test("malformed JSON on a 200 raises ApiError", async () => {
    const server = await serve(() => raw("{oops"));
    const error = await clientFor(server, { maxRetries: 0 })
      .listLocations(PARENT)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.body).toBe("{oops");
    }
  });

  test("malformed JSON on a 500 keeps the raw text as the error body", async () => {
    const server = await serve(() => raw("<html>gateway</html>", 500));
    const error = await clientFor(server, { maxRetries: 0 })
      .listLocations(PARENT)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>gateway</html>");
    }
  });

  test("an empty 204 body resolves to undefined", async () => {
    const server = await serve(() => empty());
    const result = await clientFor(server, { maxRetries: 0 }).cancelOperation("operations/op-1");
    expect(result).toBeUndefined();
    expect(server.requests[0]?.method).toBe("POST");
  });

  test("a truncated JSON body is rejected, not silently accepted", async () => {
    const server = await serve(() => raw('{"locations": ['));
    await expect(clientFor(server, { maxRetries: 0 }).listLocations(PARENT)).rejects.toThrow("Malformed JSON response");
  });

  test("a JSON string payload is returned verbatim", async () => {
    const server = await serve(() => json("plain"));
    const payload: unknown = await clientFor(server, { maxRetries: 0 }).listLocations(PARENT);
    expect(payload).toBe("plain");
  });
});

describe("request shaping under chaos", () => {
  test("the retried request keeps method, body and headers", async () => {
    const server = await serve((_request, index) => (index === 1 ? json({}, 503) : json({ name: "operations/op-9" })));
    const client = clientFor(server, { accessToken: "secret-token" });
    await client.createBackup(PARENT, { description: "nightly" }, { backupId: "b1" });
    expect(server.requests).toHaveLength(2);
    const second = server.requests[1];
    expect(second?.method).toBe("POST");
    expect(second?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(second?.search.get("backupId")).toBe("b1");
    expect(JSON.parse(second?.body ?? "{}")).toEqual({ description: "nightly" });
  });

  test("CRLF in a configured header is rejected before any request", async () => {
    const server = await serve(() => json({}));
    const client = clientFor(server, { headers: { "X-Trace": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.listLocations(PARENT)).rejects.toThrow("Invalid CRLF sequence");
    expect(server.requests).toHaveLength(0);
  });

  test("query delimiters inside a resource name are percent-encoded", async () => {
    const server = await serve(() => json({}));
    await clientFor(server, { maxRetries: 0 }).getVolumeRestore("projects/p1/restores/r#frag?x=1");
    const request = server.requests[0];
    expect(request?.path).toBe("/v1/projects/p1/restores/r%23frag%3Fx%3D1");
    expect(request?.search.get("x")).toBeNull();
  });

  test("a missing path parameter fails before any request", async () => {
    const server = await serve(() => json({}));
    await expect(clientFor(server).listBackupPlans("")).rejects.toThrow("Missing path parameter");
    expect(server.requests).toHaveLength(0);
  });
});

describe("MCP server under chaos", () => {
  test("a retried 503 is absorbed by the tool handler", async () => {
    const server = await serve((_request, index) => (index === 1 ? json({}, 503) : json({ locations: [] })));
    const tools = createMcpServer(clientFor(server));
    const result = await tools.callTool("list_locations", { name: PARENT });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ locations: [] });
  });

  test("a permanent failure becomes an isError result carrying the status", async () => {
    const server = await serve(() => json({ error: { message: "unavailable" } }, 503));
    const serverTools = createMcpServer(clientFor(server, { maxRetries: 0 }));
    const result = await serverTools.callTool("list_operations", { name: PARENT });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("malformed JSON surfaces as a tool error, not a crash", async () => {
    const server = await serve(() => raw("nope"));
    const result = await createMcpServer(clientFor(server, { maxRetries: 0 })).callTool("list_backups", { parent: PARENT });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.includes("Malformed JSON response")).toBe(true);
  });

  test("schema validation rejects unknown fields without touching the network", async () => {
    const server = await serve(() => json({}));
    const result = await createMcpServer(clientFor(server)).callTool("get_iam_policy", { resource: "r", bogus: 1 });
    expect(result.isError).toBe(true);
    expect(server.requests).toHaveLength(0);
  });
});
