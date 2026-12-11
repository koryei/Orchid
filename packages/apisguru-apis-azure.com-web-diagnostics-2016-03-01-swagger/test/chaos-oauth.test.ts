import { describe, expect, test } from "bun:test";
import { OrchidClient, type ClientOptions } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { delay, jsonResponse, statefulFetch, type MockFetch } from "./chaos-harness";

const SUB_ID = "00000000-0000-0000-0000-000000000000";
const RESOURCE_GROUP = "Sample-WestUSResourceGroup";
const SITE_NAME = "SampleApp";
const CATEGORY = "availability";
const DETECTOR = "runtimeavailability";

function client(mock: MockFetch, extra: ClientOptions = {}): OrchidClient {
  return new OrchidClient({
    fetch: mock.fetch,
    subscriptionId: SUB_ID,
    resourceGroupName: RESOURCE_GROUP,
    baseDelayMs: 1,
    maxRetries: 2,
    ...extra,
  });
}

function categories(c: OrchidClient): Promise<unknown> {
  return c.listSiteDiagnosticCategories({ siteName: SITE_NAME });
}

describe("chaos: OAuth refresh races", () => {
  test("five concurrent requests share exactly one refresh", async () => {
    let refreshes = 0;
    const mock = statefulFetch(() => jsonResponse({ value: [] }));
    const c = client(mock, {
      accessToken: async () => {
        refreshes += 1;
        await delay(10);
        return `token-${refreshes}`;
      },
    });
    await Promise.all([
      categories(c),
      categories(c),
      c.listSiteDetectors({ siteName: SITE_NAME, diagnosticCategory: CATEGORY }),
      c.getSiteDetector({ siteName: SITE_NAME, diagnosticCategory: CATEGORY, detectorName: DETECTOR }),
      c.listSiteDetectorResponses({ siteName: SITE_NAME }),
    ]);
    expect(refreshes).toBe(1);
    for (const call of mock.calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });

  test("a failed refresh is not cached and the next request retries it", async () => {
    let refreshes = 0;
    const mock = statefulFetch(() => jsonResponse({ value: [] }));
    const c = client(mock, {
      maxRetries: 0,
      accessToken: async () => {
        refreshes += 1;
        if (refreshes === 1) {
          throw new Error("identity provider unavailable");
        }
        return "token-good";
      },
    });
    await expect(categories(c)).rejects.toThrow("identity provider unavailable");
    await expect(categories(c)).resolves.toEqual({ value: [] });
    expect(refreshes).toBe(2);
    expect(mock.calls[0]?.headers.get("Authorization")).toBe("Bearer token-good");
  });

  test("concurrent callers all observe the same refresh rejection", async () => {
    let refreshes = 0;
    const mock = statefulFetch(() => jsonResponse({ value: [] }));
    const c = client(mock, {
      maxRetries: 0,
      accessToken: async () => {
        refreshes += 1;
        await delay(5);
        throw new Error("refresh denied");
      },
    });
    const outcomes = await Promise.allSettled([categories(c), categories(c), categories(c)]);
    expect(outcomes.map((entry) => entry.status)).toEqual(["rejected", "rejected", "rejected"]);
    expect(refreshes).toBe(1);
    expect(mock.calls).toHaveLength(0);
  });

  test("an empty token sends no Authorization header", async () => {
    const mock = statefulFetch(() => jsonResponse({ value: [] }));
    const c = client(mock, { accessToken: async () => "" });
    await categories(c);
    expect(mock.calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("a 401 is surfaced as ApiError and the cached token is kept", async () => {
    const mock = statefulFetch(() => jsonResponse({ code: "Unauthorized" }, 401));
    let refreshes = 0;
    const c = client(mock, {
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    const error = await categories(c).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error && "status" in error) {
      expect((error as { status: unknown }).status).toBe(401);
    }
    expect(mock.calls).toHaveLength(1);
    await categories(c).catch(() => undefined);
    expect(refreshes).toBe(1);
    expect(mock.calls[1]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("a 401 with a static token is not retried", async () => {
    const mock = statefulFetch(() => jsonResponse({ code: "Unauthorized" }, 401));
    const c = client(mock, { accessToken: "static-token", maxRetries: 2 });
    await expect(categories(c)).rejects.toThrow("HTTP 401");
    expect(mock.calls).toHaveLength(1);
  });

  test("the MCP server reuses the SDK token cache across tool calls", async () => {
    let refreshes = 0;
    const mock = statefulFetch(() => jsonResponse({ value: [] }));
    const server = createMcpServer(
      client(mock, {
        accessToken: async () => {
          refreshes += 1;
          return `token-${refreshes}`;
        },
      })
    );
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, siteName: SITE_NAME };
    await server.callTool("list_site_diagnostic_categories", base);
    await server.callTool("list_site_detector_responses", base);
    expect(refreshes).toBe(1);
  });

  test("a token containing CRLF is rejected before any request is sent", async () => {
    const mock = statefulFetch(() => jsonResponse({ value: [] }));
    const c = client(mock, { accessToken: async () => "abc\r\nX-Injected: 1" });
    await expect(categories(c)).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls).toHaveLength(0);
  });

  test("a token is refreshed lazily only once across sequential requests", async () => {
    let refreshes = 0;
    const mock = statefulFetch(() => jsonResponse({ value: [] }));
    const c = client(mock, {
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await categories(c);
    await categories(c);
    await categories(c);
    expect(refreshes).toBe(1);
    expect(mock.calls.map((call) => call.headers.get("Authorization"))).toEqual([
      "Bearer token-1",
      "Bearer token-1",
      "Bearer token-1",
    ]);
  });
});
