import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementSubscriptionsClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import { MCP_TOOLS, createTools, findTool } from "../src/mcp.js";

interface CapturedRequest {
  method: string;
  url: string;
  body: string | undefined;
  headers: Headers;
}

interface MockResponse {
  status?: number;
  body?: string;
  headers?: Record<string, string>;
}

function mockFetch(responses: MockResponse[]): { fetch: typeof globalThis.fetch; captured: CapturedRequest[] } {
  const captured: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    captured.push({
      method: init?.method ?? "GET",
      url,
      body: typeof init?.body === "string" ? init.body : undefined,
      headers: new Headers(init?.headers),
    });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index++;
    return new Response(next.body ?? "", {
      status: next.status ?? 200,
      headers: next.headers ?? { "Content-Type": "application/json" },
    });
  }) as typeof globalThis.fetch;
  return { fetch: fetchImpl, captured };
}

const contract = {
  id: "/subscriptions/sub-1",
  userId: "/users/u-1",
  productId: "/products/p-1",
  name: "starter",
  state: "active",
  primaryKey: "pk-1",
  secondaryKey: "sk-1",
};

describe("SDK endpoint manifest", () => {
  test("covers all seven OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(7);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toContain("GET /subscriptions");
    expect(keys).toContain("GET /subscriptions/{sid}");
    expect(keys).toContain("PUT /subscriptions/{sid}");
    expect(keys).toContain("PATCH /subscriptions/{sid}");
    expect(keys).toContain("DELETE /subscriptions/{sid}");
    expect(keys).toContain("POST /subscriptions/{sid}/regeneratePrimaryKey");
    expect(keys).toContain("POST /subscriptions/{sid}/regenerateSecondaryKey");
  });

  test("every operationId is unique and non-empty", () => {
    const ids = SDK_ENDPOINTS.map((e) => e.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id.length).toBeGreaterThan(0);
  });
});

describe("path building", () => {
  test("encodes a single path segment", () => {
    expect(buildPath("/subscriptions/{sid}", { sid: "sub 1" })).toBe("/subscriptions/sub%201");
  });

  test("rejects path traversal and CRLF injection", () => {
    expect(() => sanitizePathParam("../admin")).toThrow();
    expect(() => sanitizePathParam("a\r\nb")).toThrow();
    expect(() => sanitizePathParam("a\\b")).toThrow();
    expect(() => sanitizePathParam("%2e%2e")).toThrow();
    expect(() => sanitizePathParam("")).toThrow();
  });

  test("throws on missing template parameter", () => {
    expect(() => buildPath("/subscriptions/{sid}", {})).toThrow(/Missing required path parameter/);
  });
});

describe("SDK HTTP behaviour", () => {
  test("listSubscriptions sends filter, top and skip query parameters", async () => {
    const { fetch, captured } = mockFetch([{ body: JSON.stringify({ value: [contract], count: 1 }) }]);
    const client = createClient({ baseUrl: "https://apim.example.com", fetch });
    const result = await client.listSubscriptions({ filter: "state eq 'active'", top: 10, skip: 5 });

    expect(result?.count).toBe(1);
    expect(result?.value?.[0]?.primaryKey).toBe("pk-1");
    const req = captured[0];
    expect(req?.method).toBe("GET");
    const url = new URL(req!.url);
    expect(url.pathname).toBe("/subscriptions");
    expect(url.searchParams.get("$filter")).toBe("state eq 'active'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("api-version")).toBe("2017-03-01");
  });

  test("getSubscription resolves sid into the path", async () => {
    const { fetch, captured } = mockFetch([{ body: JSON.stringify(contract), headers: { ETag: "W/\"1\"" } }]);
    const client = new ApiManagementSubscriptionsClient({ baseUrl: "https://apim.example.com", fetch });
    const result = await client.getSubscription({ sid: "sub-1" });

    expect(result?.id).toBe("/subscriptions/sub-1");
    expect(captured[0]?.method).toBe("GET");
    expect(new URL(captured[0]!.url).pathname).toBe("/subscriptions/sub-1");
  });

  test("createOrUpdateSubscription sends PUT with JSON body and notify", async () => {
    const { fetch, captured } = mockFetch([{ status: 201, body: JSON.stringify(contract) }]);
    const client = createClient({ baseUrl: "https://apim.example.com", fetch });
    const result = await client.createOrUpdateSubscription({
      sid: "sub-1",
      notify: "True",
      body: { userId: "/users/u-1", productId: "/products/p-1" },
    });

    expect(result?.state).toBe("active");
    const req = captured[0];
    expect(req?.method).toBe("PUT");
    expect(req?.headers.get("Content-Type")).toBe("application/json");
    expect(new URL(req!.url).searchParams.get("notify")).toBe("True");
    expect(JSON.parse(req!.body ?? "{}")).toEqual({ userId: "/users/u-1", productId: "/products/p-1" });
  });

  test("updateSubscription sends PATCH and tolerates 204 empty body", async () => {
    const { fetch, captured } = mockFetch([{ status: 204, body: "" }]);
    const client = createClient({ baseUrl: "https://apim.example.com", fetch });
    await client.updateSubscription({ sid: "sub-1", notify: "False", body: { name: "renamed" } });

    expect(captured[0]?.method).toBe("PATCH");
    expect(JSON.parse(captured[0]!.body ?? "{}")).toEqual({ name: "renamed" });
  });

  test("deleteSubscription forwards the If-Match header", async () => {
    const { fetch, captured } = mockFetch([{ status: 204, body: "" }]);
    const client = createClient({ baseUrl: "https://apim.example.com", fetch });
    await client.deleteSubscription({ sid: "sub-1", ifMatch: "W/\"2\"" });

    expect(captured[0]?.method).toBe("DELETE");
    expect(captured[0]?.headers.get("If-Match")).toBe("W/\"2\"");
  });

  test("deleteSubscription rejects CRLF in If-Match", async () => {
    const { fetch } = mockFetch([{ status: 204, body: "" }]);
    const client = createClient({ baseUrl: "https://apim.example.com", fetch });
    await expect(client.deleteSubscription({ sid: "sub-1", ifMatch: "a\r\nX-Injected: 1" })).rejects.toThrow(/CRLF/);
  });

  test("regenerate key endpoints use POST", async () => {
    const { fetch, captured } = mockFetch([{ status: 204, body: "" }, { status: 204, body: "" }]);
    const client = createClient({ baseUrl: "https://apim.example.com", fetch });
    await client.regeneratePrimaryKey({ sid: "sub-1" });
    await client.regenerateSecondaryKey({ sid: "sub-1" });

    expect(captured.map((c) => c.method)).toEqual(["POST", "POST"]);
    expect(new URL(captured[0]!.url).pathname).toBe("/subscriptions/sub-1/regeneratePrimaryKey");
    expect(new URL(captured[1]!.url).pathname).toBe("/subscriptions/sub-1/regenerateSecondaryKey");
  });

  test("retries 429 with Retry-After then succeeds", async () => {
    const { fetch, captured } = mockFetch([
      { status: 429, body: JSON.stringify({ code: "TooManyRequests" }), headers: { "Retry-After": "0" } },
      { body: JSON.stringify(contract) },
    ]);
    const client = createClient({ baseUrl: "https://apim.example.com", fetch, baseDelayMs: 1 });
    const result = await client.getSubscription({ sid: "sub-1" });

    expect(result?.state).toBe("active");
    expect(captured.length).toBe(2);
  });

  test("throws ApiError on 404 without retrying", async () => {
    const { fetch, captured } = mockFetch([{ status: 404, body: JSON.stringify({ code: "NotFound" }) }]);
    const client = createClient({ baseUrl: "https://apim.example.com", fetch, maxRetries: 2, baseDelayMs: 1 });

    try {
      await client.getSubscription({ sid: "missing" });
      throw new Error("expected rejection");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).status).toBe(404);
    }
    expect(captured.length).toBe(1);
  });

  test("blocks non-http protocols in the base URL", async () => {
    const { fetch } = mockFetch([{ body: "{}" }]);
    const client = createClient({ baseUrl: "file:///etc/passwd", fetch });
    await expect(client.listSubscriptions()).rejects.toThrow(/Unsupported protocol/);
  });
});

describe("MCP tool surface", () => {
  test("exposes one tool per OpenAPI operation with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(7);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.method.length).toBeGreaterThan(0);
      expect(tool.path.startsWith("/subscriptions")).toBe(true);
    }
    const keys = MCP_TOOLS.map((t) => `${t.method} ${t.path}`);
    expect(new Set(keys).size).toBe(7);
  });

  test("findTool locates a tool by name", () => {
    expect(findTool("apim_subscription_get")?.operationId).toBe("Subscription_Get");
    expect(findTool("does-not-exist")).toBeUndefined();
  });

  test("input schemas reject malformed payloads", () => {
    const getTool = findTool("apim_subscription_get");
    expect(getTool?.inputSchema.safeParse({ sid: "" }).success).toBe(false);
    expect(getTool?.inputSchema.safeParse({ sid: "sub-1" }).success).toBe(true);
    const deleteTool = findTool("apim_subscription_delete");
    expect(deleteTool?.inputSchema.safeParse({ sid: "sub-1" }).success).toBe(false);
    const createTool = findTool("apim_subscription_create_or_update");
    expect(createTool?.inputSchema.safeParse({ sid: "sub-1", body: { userId: "/users/u" } }).success).toBe(false);
    expect(createTool?.inputSchema.safeParse({ sid: "sub-1", body: { userId: "/users/u", productId: "/products/p" } }).success).toBe(true);
  });

  test("get handler executes the SDK call against a mock HTTP server", async () => {
    const { fetch, captured } = mockFetch([{ body: JSON.stringify(contract) }]);
    const tools = createTools({ baseUrl: "https://apim.example.com", fetch });
    const getTool = tools.find((t) => t.name === "apim_subscription_get")!;

    const result = await getTool.handler({ sid: "sub-9" });

    expect((result as { name?: string }).name).toBe("starter");
    expect(captured[0]?.method).toBe("GET");
    expect(new URL(captured[0]!.url).pathname).toBe("/subscriptions/sub-9");
  });

  test("list, create and regenerate handlers hit the expected endpoints", async () => {
    const { fetch, captured } = mockFetch([
      { body: JSON.stringify({ value: [contract], count: 1 }) },
      { status: 201, body: JSON.stringify(contract) },
      { status: 204, body: "" },
    ]);
    const tools = createTools({ baseUrl: "https://apim.example.com", fetch });
    const listTool = tools.find((t) => t.name === "apim_subscription_list")!;
    const createTool = tools.find((t) => t.name === "apim_subscription_create_or_update")!;
    const regenTool = tools.find((t) => t.name === "apim_subscription_regenerate_secondary_key")!;

    const listed = await listTool.handler({ top: 1 });
    expect((listed as { count?: number }).count).toBe(1);
    await createTool.handler({ sid: "sub-1", body: { userId: "/users/u-1", productId: "/products/p-1" } });
    const regenerated = await regenTool.handler({ sid: "sub-1" });

    expect(regenerated).toEqual({ regenerated: "secondary", sid: "sub-1" });
    expect(captured.map((c) => c.method)).toEqual(["GET", "PUT", "POST"]);
    expect(new URL(captured[2]!.url).pathname).toBe("/subscriptions/sub-1/regenerateSecondaryKey");
  });

  test("handler surfaces schema validation errors before any request", async () => {
    const { fetch, captured } = mockFetch([{ body: "{}" }]);
    const tools = createTools({ baseUrl: "https://apim.example.com", fetch });
    const deleteTool = tools.find((t) => t.name === "apim_subscription_delete")!;

    await expect(deleteTool.handler({ sid: "sub-1" })).rejects.toThrow();
    expect(captured.length).toBe(0);
  });
});
