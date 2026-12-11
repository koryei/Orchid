import { afterEach, describe, expect, test } from "bun:test";
import { ApiError } from "../src/client";
import { jsonResponse, mockClient, startMockServer, type MockServer } from "./chaos-helpers";

const servers: MockServer[] = [];

afterEach(() => {
  while (servers.length > 0) {
    servers.pop()?.stop();
  }
});

function serve(handler: Parameters<typeof startMockServer>[0]): MockServer {
  const server = startMockServer(handler);
  servers.push(server);
  return server;
}

describe("chaos: 429 rate limiting and Retry-After backoff", () => {
  test("retries a 429 with a numeric Retry-After and then succeeds", async () => {
    const server = serve((_request, call) =>
      call === 1
        ? jsonResponse({ message: "slow down" }, 429, { "Retry-After": "0" })
        : jsonResponse({ results: [] })
    );
    const client = mockClient(server.url);
    const result = await client.fetchFields();
    expect(result).toEqual({ results: [] });
    expect(server.calls).toHaveLength(2);
  });

  test("honours an HTTP-date Retry-After header", async () => {
    const server = serve((_request, call) =>
      call === 1
        ? jsonResponse({ message: "later" }, 429, { "Retry-After": new Date(Date.now() + 1000).toUTCString() })
        : jsonResponse({ results: [] })
    );
    const client = mockClient(server.url);
    await expect(client.fetchOperations()).resolves.toEqual({ results: [] });
    expect(server.calls).toHaveLength(2);
  });

  test("falls back to exponential backoff for an unparsable Retry-After", async () => {
    const server = serve((_request, call) =>
      call < 3 ? jsonResponse({ message: "wait" }, 429, { "Retry-After": "soon-ish" }) : jsonResponse({ id: "field-1" })
    );
    const client = mockClient(server.url);
    const field = await client.fetchFieldById("field-1");
    expect(field.id).toBe("field-1");
    expect(server.calls).toHaveLength(3);
  });

  test("retries a 429 with an empty body without throwing on text()", async () => {
    const server = serve((_request, call) =>
      call === 1 ? new Response(null, { status: 429, headers: { "Retry-After": "0" } }) : jsonResponse({ results: [] })
    );
    const client = mockClient(server.url);
    await expect(client.fetchAllFields()).resolves.toEqual({ results: [] });
    expect(server.calls).toHaveLength(2);
  });

  test("surfaces ApiError with the parsed body once 429 retries are exhausted", async () => {
    const server = serve(() => jsonResponse({ error: { code: "rate_limited" } }, 429, { "Retry-After": "0" }));
    const client = mockClient(server.url, { maxRetries: 1 });
    const error = await client.fetchOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ error: { code: "rate_limited" } });
    }
    expect(server.calls).toHaveLength(2);
  });

  test("replays the JSON body when a POST is retried", async () => {
    const server = serve((_request, call) =>
      call === 1 ? jsonResponse({ message: "busy" }, 429, { "Retry-After": "0" }) : jsonResponse({ id: "export-1" })
    );
    const client = mockClient(server.url);
    const created = await client.postExport({ contentType: "application/vnd.climate.harvest.geojson" });
    expect(created.id).toBe("export-1");
    expect(server.calls).toHaveLength(2);
    expect(server.calls[1]?.body).toBe(JSON.stringify({ contentType: "application/vnd.climate.harvest.geojson" }));
    expect(server.calls[1]?.headers.get("Content-Type")).toBe("application/json");
  });
});

describe("chaos: transient 502/503/504 outages", () => {
  test("retries a 502 bad gateway and then succeeds", async () => {
    const server = serve((_request, call) =>
      call === 1 ? jsonResponse({ message: "bad gateway" }, 502) : jsonResponse({ results: [] })
    );
    const client = mockClient(server.url);
    await expect(client.fetchFields()).resolves.toEqual({ results: [] });
    expect(server.calls).toHaveLength(2);
  });

  test("retries two 503 outages before succeeding", async () => {
    const server = serve((_request, call) =>
      call < 3 ? jsonResponse({ message: "unavailable" }, 503) : jsonResponse({ results: [{ id: "op-1" }] })
    );
    const client = mockClient(server.url);
    const operations = await client.fetchOperations();
    expect(operations.results).toHaveLength(1);
    expect(server.calls).toHaveLength(3);
  });

  test("surfaces ApiError when 504 retries are exhausted", async () => {
    const server = serve(() => jsonResponse({ message: "gateway timeout" }, 504));
    const client = mockClient(server.url, { maxRetries: 2 });
    const error = await client.fetchFieldById("field-1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
    expect(server.calls).toHaveLength(3);
  });

  test("does not retry a 500 internal error", async () => {
    const server = serve(() => jsonResponse({ message: "boom" }, 500));
    const client = mockClient(server.url, { maxRetries: 3 });
    await expect(client.fetchFields()).rejects.toThrow("HTTP 500");
    expect(server.calls).toHaveLength(1);
  });

  test("does not retry a 404 not found", async () => {
    const server = serve(() => jsonResponse({ message: "missing" }, 404));
    const client = mockClient(server.url, { maxRetries: 3 });
    await expect(client.fetchBoundaryById("boundary-1")).rejects.toThrow("HTTP 404");
    expect(server.calls).toHaveLength(1);
  });
});
