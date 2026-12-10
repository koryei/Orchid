import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  SearchAds360ApiError,
  SearchAds360Client,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const BASE = "https://searchads360.googleapis.com";

describe("SearchAds360Client", () => {
  test("defaults to the documented base URL and builds query parameters", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    const client = createClient({ query: { key: "api-key" } });
    const url = new URL(client.buildUrl("/v0/customers:listAccessibleCustomers", { prettyPrint: true }));
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/v0/customers:listAccessibleCustomers");
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
  });

  test("listAccessibleCustomers GETs the documented path", async () => {
    const { fetch, calls } = mockFetch(() => json({ resourceNames: ["customers/123"] }));
    const client = new SearchAds360Client({ fetch, headers: { "X-Test": "1" } });

    const res = await client.listAccessibleCustomers();

    expect(res.resourceNames).toEqual(["customers/123"]);
    expect(calls).toHaveLength(1);
    const call = calls[0] as RecordedCall;
    expect(call.url).toBe(`${BASE}/v0/customers:listAccessibleCustomers`);
    expect(call.method).toBe("GET");
    expect(call.headers.get("X-Test")).toBe("1");
    expect(call.body).toBeUndefined();
  });

  test("listCustomColumns interpolates the customer id", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ customColumns: [{ id: "1", name: "col", resourceName: "customers/9/customColumns/1" }] })
    );
    const client = new SearchAds360Client({ fetch });

    const res = await client.listCustomColumns("9");

    expect(res.customColumns?.[0]?.name).toBe("col");
    expect((calls[0] as RecordedCall).url).toBe(`${BASE}/v0/customers/9/customColumns`);
  });

  test("search POSTs the JSON body and parses results", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ results: [{ metrics: { clicks: "5" } }], totalResultsCount: "1" })
    );
    const client = new SearchAds360Client({ fetch });

    const res = await client.search("42", { query: "SELECT campaign.id FROM campaign", pageSize: 10 });

    expect(res.totalResultsCount).toBe("1");
    expect(res.results).toHaveLength(1);
    const call = calls[0] as RecordedCall;
    expect(call.url).toBe(`${BASE}/v0/customers/42/searchAds360:search`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.query).toBe("SELECT campaign.id FROM campaign");
    expect(sent.pageSize).toBe(10);
  });

  test("searchFields POSTs to the field catalog endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [{ name: "campaign.id" }] }));
    const client = new SearchAds360Client({ fetch });

    const res = await client.searchFields({ query: "campaign.id" });

    expect(res.results?.[0]?.name).toBe("campaign.id");
    expect((calls[0] as RecordedCall).url).toBe(`${BASE}/v0/searchAds360Fields:search`);
  });

  test("getField keeps resource name separators and encodes segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "campaign.id", category: "ATTRIBUTE" }));
    const client = new SearchAds360Client({ fetch });

    const res = await client.getField("campaign.id");

    expect(res.category).toBe("ATTRIBUTE");
    expect((calls[0] as RecordedCall).url).toBe(`${BASE}/v0/campaign.id`);
  });

  test("retries a 429 then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("quota exceeded", {
          status: 429,
          headers: { "Retry-After": "0" },
        });
      }
      return json({ resourceNames: ["customers/1"] });
    });
    const client = new SearchAds360Client({ fetch, maxRetries: 2 });

    const res = await client.listAccessibleCustomers();

    expect(res.resourceNames).toEqual(["customers/1"]);
    expect(calls).toHaveLength(2);
  });

  test("throws SearchAds360ApiError with body on non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: { code: 400, message: "bad request" } }, 400)
    );
    const client = new SearchAds360Client({ fetch });

    let caught: unknown;
    try {
      await client.getField("nope");
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(SearchAds360ApiError);
    const apiError = caught as SearchAds360ApiError;
    expect(apiError.status).toBe(400);
    expect(((apiError.body as JsonObject).error as JsonObject).message).toBe("bad request");
    expect(calls).toHaveLength(1);
  });

  test("does not retry a 403 beyond maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("forbidden", { status: 403 }));
    const client = new SearchAds360Client({ fetch, maxRetries: 1 });

    await expect(client.listAccessibleCustomers()).rejects.toBeInstanceOf(SearchAds360ApiError);
    expect(calls).toHaveLength(1);
  });

  test("aborts the request when the timeout elapses", async () => {
    const never = (): Promise<Response> =>
      new Promise<Response>((_resolve, reject) => {
        setTimeout(() => reject(new Error("aborted")), 5);
      });
    const { fetch } = mockFetch(never);
    const client = new SearchAds360Client({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listCustomColumns("1")).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new SearchAds360Client({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.listAccessibleCustomers()).rejects.toThrow();
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares the 5 documented operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(5);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(5);
    expect(keys.has("GET /v0/customers/{customerId}/customColumns")).toBe(true);
    expect(keys.has("POST /v0/customers/{customerId}/searchAds360:search")).toBe(true);
    expect(keys.has("GET /v0/customers:listAccessibleCustomers")).toBe(true);
    expect(keys.has("POST /v0/searchAds360Fields:search")).toBe(true);
    expect(keys.has("GET /v0/{resourceName}")).toBe(true);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("listTools exposes name, description and input schema", () => {
    const listed = listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    expect(findTool("searchAds360Search")?.inputSchema.safeParse({ customerId: "1" }).success).toBe(
      false
    );
    expect(
      findTool("searchAds360Search")?.inputSchema.safeParse({
        customerId: "1",
        body: { query: "SELECT campaign.id FROM campaign" },
      }).success
    ).toBe(true);
    expect(findTool("getSearchAds360Field")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("listAccessibleCustomers")?.inputSchema.safeParse({}).success).toBe(true);
    expect(findTool("missingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [{ name: "campaign.id" }] }));
    const client = new SearchAds360Client({ fetch });

    const res = await callTool("searchAds360FieldsSearch", { body: { query: "campaign.id" } }, client);

    expect(((res as JsonObject).results as unknown[]).length).toBe(1);
    expect((calls[0] as RecordedCall).url).toBe(`${BASE}/v0/searchAds360Fields:search`);
    expect((calls[0] as RecordedCall).method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SearchAds360Client({ fetch });

    await expect(callTool("searchAds360Search", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
