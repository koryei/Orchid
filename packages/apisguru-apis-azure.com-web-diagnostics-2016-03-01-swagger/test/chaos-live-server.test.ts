import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { delay, serveStateful, type ServedMock } from "./chaos-harness";

const SUB_ID = "00000000-0000-0000-0000-000000000000";
const RESOURCE_GROUP = "Sample-WestUSResourceGroup";
const SITE_NAME = "SampleApp";
const CATEGORY = "availability";

const open: ServedMock[] = [];

function serve(handler: Parameters<typeof serveStateful>[0]): ServedMock {
  const mock = serveStateful(handler);
  open.push(mock);
  return mock;
}

function clientFor(mock: ServedMock, extra: ConstructorParameters<typeof OrchidClient>[0] = {}): OrchidClient {
  return new OrchidClient({
    baseUrl: mock.origin,
    subscriptionId: SUB_ID,
    resourceGroupName: RESOURCE_GROUP,
    baseDelayMs: 1,
    ...extra,
  });
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });
}

afterEach(() => {
  while (open.length > 0) {
    open.pop()?.stop();
  }
});

describe("chaos: live stateful HTTP mock", () => {
  test("429 with Retry-After from a real server is retried once", async () => {
    const mock = serve((_request, index) =>
      index === 0 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const result = await clientFor(mock, { maxRetries: 1 }).listSiteDiagnosticCategories({ siteName: SITE_NAME });
    expect(result).toEqual({ value: [] });
    expect(mock.hits()).toBe(2);
  });

  test("503 outage recovers on the third attempt", async () => {
    const mock = serve((_request, index) =>
      index < 2 ? json({ code: "Unavailable" }, 503) : json({ value: [{ name: "availability" }] })
    );
    const result = await clientFor(mock, { maxRetries: 2 }).listSiteDiagnosticCategories({ siteName: SITE_NAME });
    expect(result).toEqual({ value: [{ name: "availability" }] });
    expect(mock.hits()).toBe(3);
  });

  test("a hanging server is cut off by the request timeout", async () => {
    const mock = serve(async () => {
      await delay(2_000);
      return json({ value: [] });
    });
    const error = await clientFor(mock, { timeoutMs: 25, maxRetries: 0 })
      .listSiteDiagnosticCategories({ siteName: SITE_NAME })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
  });

  test("malformed JSON from a real server surfaces ApiError", async () => {
    const mock = serve(() => new Response("{oops", { status: 200 }));
    const error = await clientFor(mock, { maxRetries: 0 })
      .listSiteDiagnosticCategories({ siteName: SITE_NAME })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toContain("Malformed JSON response");
    }
  });

  test("empty 204 from a real server resolves to undefined", async () => {
    const mock = serve(() => new Response(null, { status: 204 }));
    const result = await clientFor(mock, { maxRetries: 0 }).executeSiteDetector({
      siteName: SITE_NAME,
      diagnosticCategory: CATEGORY,
      detectorName: "runtimeavailability",
    });
    expect(result).toBeUndefined();
    expect(mock.hits()).toBe(1);
  });

  test("the MCP server drives the live server through one tool call", async () => {
    const mock = serve(() => json({ value: [{ name: "availability" }] }));
    const server = createMcpServer(clientFor(mock));
    const result = await server.callTool("list_site_diagnostic_categories", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      siteName: SITE_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [{ name: "availability" }] }));
    expect(mock.hits()).toBe(1);
  });

  test("the MCP server reports a live 503 as a tool error after retries", async () => {
    const mock = serve(() => json({ code: "Unavailable" }, 503));
    const server = createMcpServer(clientFor(mock, { maxRetries: 1 }));
    const result = await server.callTool("list_site_diagnostic_categories", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      siteName: SITE_NAME,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("503: Request failed");
    expect(mock.hits()).toBe(2);
  });

  test("alternating failures and successes keep the client stateful across calls", async () => {
    const mock = serve((_request, index) => {
      const pattern = [500, 200, 429, 200];
      const status = pattern[index % pattern.length] ?? 200;
      return status === 200
        ? json({ value: [{ name: `round-${index}` }] })
        : json({ code: String(status) }, status);
    });
    const client = clientFor(mock, { maxRetries: 0 });
    await expect(client.listSiteDiagnosticCategories({ siteName: SITE_NAME })).rejects.toThrow("HTTP 500");
    await expect(client.listSiteDiagnosticCategories({ siteName: SITE_NAME })).resolves.toEqual({
      value: [{ name: "round-1" }],
    });
    await expect(client.listSiteDiagnosticCategories({ siteName: SITE_NAME })).rejects.toThrow("HTTP 429");
    await expect(client.listSiteDiagnosticCategories({ siteName: SITE_NAME })).resolves.toEqual({
      value: [{ name: "round-3" }],
    });
  });
});
