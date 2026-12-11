import { describe, expect, test } from "bun:test";
import { ApiError, type AppServiceCertificateOrder } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { ORDER, SUB, mock } from "./mock-server";

describe("429 rate limiting", () => {
  test("honours Retry-After before the retry succeeds", async () => {
    mock.steps = [
      { status: 429, json: { message: "slow down" }, headers: { "Retry-After": "0.05" } },
      { status: 200, json: ORDER },
    ];
    const client = mock.client({ maxRetries: 2, baseDelayMs: 1 });
    const started = performance.now();
    await expect(client.get("rg", "order1", SUB)).resolves.toEqual(ORDER);
    const elapsed = performance.now() - started;
    expect(mock.hits).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(40);
  });

  test("falls back to exponential base delay without Retry-After", async () => {
    mock.steps = [{ status: 429, json: { message: "slow down" } }, { status: 200, json: ORDER }];
    const client = mock.client({ maxRetries: 2, baseDelayMs: 1 });
    const started = performance.now();
    await expect(client.get("rg", "order1", SUB)).resolves.toEqual(ORDER);
    expect(mock.hits).toHaveLength(2);
    expect(performance.now() - started).toBeLessThan(500);
  });

  test("surfaces ApiError 429 once retries are exhausted", async () => {
    mock.steps = [
      { status: 429, json: { code: "TooManyRequests" }, headers: { "Retry-After": "0" } },
      { status: 429, json: { code: "TooManyRequests" }, headers: { "Retry-After": "0" } },
    ];
    const client = mock.client({ maxRetries: 1 });
    const error = await client.list(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "TooManyRequests" });
    }
    expect(mock.hits).toHaveLength(2);
  });
});

describe("transient outages", () => {
  test("retries 502 once and then succeeds", async () => {
    mock.steps = [{ status: 502, text: "bad gateway" }, { status: 200, json: ORDER }];
    await expect(mock.client({ maxRetries: 1 }).get("rg", "order1", SUB)).resolves.toEqual(ORDER);
    expect(mock.hits).toHaveLength(2);
  });

  test("retries 503 twice before succeeding", async () => {
    mock.steps = [
      { status: 503, json: { message: "down" } },
      { status: 503, json: { message: "down" } },
      { status: 200, json: { value: [ORDER] } },
    ];
    const result = await mock.client({ maxRetries: 2 }).list(SUB);
    expect(result.value).toHaveLength(1);
    expect(mock.hits).toHaveLength(3);
  });

  test("gives up on 504 and reports the status", async () => {
    mock.steps = [{ status: 504, json: { message: "gateway timeout" } }];
    const error = await mock.client({ maxRetries: 0 }).list(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
  });

  test("keeps method, body and api-version stable across retries", async () => {
    mock.steps = [{ status: 503, json: { message: "down" } }, { status: 200, json: ORDER }];
    const client = mock.client({ maxRetries: 1 });
    await client.createOrUpdate("rg", "order1", SUB, ORDER);
    expect(mock.hits).toHaveLength(2);
    expect(mock.hits[0]?.method).toBe("PUT");
    expect(mock.hits[1]?.method).toBe("PUT");
    expect(mock.hits[0]?.body).toBe(mock.hits[1]?.body ?? "");
    expect(mock.hits[1]?.query).toContain("api-version=2015-08-01");
  });

  test("does not retry 400 client errors", async () => {
    mock.steps = [{ status: 400, json: { code: "BadRequest" } }];
    await expect(mock.client({ maxRetries: 3 }).list(SUB)).rejects.toThrow("HTTP 400");
    expect(mock.hits).toHaveLength(1);
  });

  test("does not retry 401 and keeps the body", async () => {
    mock.steps = [{ status: 401, json: { code: "Unauthorized" } }];
    const error = await mock.client({ maxRetries: 3 }).list(SUB).catch((err: unknown) => err);
    expect(mock.hits).toHaveLength(1);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
      expect(error.body).toEqual({ code: "Unauthorized" });
    } else {
      throw new Error("expected ApiError");
    }
  });
});

describe("timeouts and cancellation", () => {
  test("AbortController timeout aborts a hanging request and retries", async () => {
    mock.steps = [{ hang: true }, { hang: true }];
    const client = mock.client({ timeoutMs: 25, maxRetries: 1 });
    await expect(client.list(SUB)).rejects.toThrow();
    expect(mock.hits).toHaveLength(2);
  });

  test("a hanging request without retries is attempted exactly once", async () => {
    mock.steps = [{ hang: true }];
    const client = mock.client({ timeoutMs: 25, maxRetries: 0 });
    await expect(client.list(SUB)).rejects.toThrow();
    expect(mock.hits).toHaveLength(1);
  });

  test("the caller signal cancels an in-flight request", async () => {
    mock.steps = [{ hang: true }];
    const controller = new AbortController();
    const client = mock.client({ timeoutMs: 5_000 });
    const pending = client.list(SUB, { signal: controller.signal });
    setTimeout(() => controller.abort(), 10);
    await expect(pending).rejects.toThrow();
  });

  test("a slow but in-time response is not aborted", async () => {
    mock.steps = [{ delayMs: 15, status: 200, json: ORDER }];
    await expect(mock.client({ timeoutMs: 1_000 }).get("rg", "order1", SUB)).resolves.toEqual(ORDER);
  });
});

describe("malformed and empty payloads", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    mock.steps = [{ status: 200, text: "{not-json" }];
    const error = await mock.client().list(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
    }
  });

  test("accepts an empty 204 for delete", async () => {
    mock.steps = [{ status: 204 }];
    await expect(mock.client().delete("rg", "order1", SUB)).resolves.toBeUndefined();
    expect(mock.hits[0]?.method).toBe("DELETE");
  });

  test("accepts an empty 200 body as undefined", async () => {
    mock.steps = [{ status: 200 }];
    await expect(mock.client().list(SUB)).resolves.toBeUndefined();
  });

  test("keeps a non-JSON error body as text", async () => {
    mock.steps = [{ status: 500, text: "upstream exploded" }];
    const error = await mock.client().list(SUB).catch((err: unknown) => err);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("upstream exploded");
    } else {
      throw new Error("expected ApiError");
    }
  });
});

describe("stateful sequencing", () => {
  test("each request observes the next server state", async () => {
    mock.steps = [
      { status: 200, json: { value: [], nextLink: "page-2" } },
      { status: 200, json: { value: [ORDER] } },
    ];
    const client = mock.client();
    const first = await client.list(SUB);
    const second = await client.list(SUB);
    expect(first.nextLink).toBe("page-2");
    expect(second.value).toHaveLength(1);
    expect(mock.hits).toHaveLength(2);
  });

  test("concurrent requests all resolve against the stateful server", async () => {
    mock.steps = Array.from({ length: 5 }, (_entry, index) => ({
      delayMs: 2,
      status: 200,
      json: { value: [], nextLink: `page-${index}` },
    }));
    const client = mock.client();
    const results = await Promise.all(Array.from({ length: 5 }, () => client.list(SUB)));
    expect(results.map((result) => result.nextLink)).toEqual([
      "page-0",
      "page-1",
      "page-2",
      "page-3",
      "page-4",
    ]);
  });

  test("the Authorization header is present on every attempt", async () => {
    mock.steps = [{ status: 503, json: { message: "down" } }, { status: 200, json: ORDER }];
    await mock.client({ maxRetries: 1, accessToken: "chaos-token" }).get("rg", "order1", SUB);
    expect(mock.hits.map((hit) => hit.authorization)).toEqual([
      "Bearer chaos-token",
      "Bearer chaos-token",
    ]);
  });
});

describe("MCP dispatch under chaos", () => {
  test("tool handler reports an error after retries are exhausted", async () => {
    mock.steps = [{ status: 503, json: { message: "down" } }];
    const server = createMcpServer(mock.client({ maxRetries: 0 }));
    const result = await server.callTool("app_service_certificate_orders_get", {
      resourceGroupName: "rg",
      certificateOrderName: "order1",
      subscriptionId: SUB,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("tool handler returns parsed content after a retried 429", async () => {
    mock.steps = [
      { status: 429, json: { message: "slow down" }, headers: { "Retry-After": "0" } },
      { status: 200, json: ORDER },
    ];
    const server = createMcpServer(mock.client({ maxRetries: 1 }));
    const result = await server.callTool("app_service_certificate_orders_get", {
      resourceGroupName: "rg",
      certificateOrderName: "order1",
      subscriptionId: SUB,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ORDER));
    expect(mock.hits).toHaveLength(2);
  });

  test("tool handler serializes an empty 204 result", async () => {
    mock.steps = [{ status: 204 }];
    const server = createMcpServer(mock.client());
    const result = await server.callTool("app_service_certificate_orders_delete_certificate", {
      resourceGroupName: "rg",
      certificateOrderName: "order1",
      name: "cert1",
      subscriptionId: SUB,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("tool handler reports malformed JSON as an error", async () => {
    mock.steps = [{ status: 200, text: "<html>oops</html>" }];
    const server = createMcpServer(mock.client());
    const result = await server.callTool("app_service_certificate_orders_list", {
      subscriptionId: SUB,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });
});
