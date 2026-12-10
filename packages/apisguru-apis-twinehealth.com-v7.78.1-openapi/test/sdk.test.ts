import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  TwineHealthClient,
  buildUrl,
  createClient,
  toQueryParams,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext, listTools } from "../src/mcp.js";

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(responses: MockResponse[]): { fetch: FetchLike; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(next.body ?? "", {
      status: next.status ?? 200,
      headers: next.headers ?? { "content-type": "application/vnd.api+json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const BASE = "https://sandbox.twine.test/pub";

describe("SDK endpoint manifest", () => {
  test("declares 62 unique operations with operation ids", () => {
    expect(SDK_ENDPOINTS.length).toBe(62);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(62);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });

  test("covers every method verb present in the OpenAPI document", () => {
    const verbs = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.method));
    expect([...verbs].sort()).toEqual(["DELETE", "GET", "PATCH", "POST", "PUT"]);
  });
});

describe("TwineHealthClient", () => {
  test("lists patients with paging and filter query parameters", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ data: [{ type: "patient" }], meta: { count: 1 } }) }]);
    const client = createClient({ baseUrl: BASE, fetch });
    const result = await client.fetchPatients({
      "page[number]": 2,
      "page[size]": 3,
      filters: { groups: "g1", organization: "o1" },
    });
    expect(result.meta?.count).toBe(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/pub/patient");
    expect(url.searchParams.get("page[number]")).toBe("2");
    expect(url.searchParams.get("page[size]")).toBe("3");
    expect(url.searchParams.get("filter[groups]")).toBe("g1");
    expect(url.searchParams.get("filter[organization]")).toBe("o1");
    expect(calls[0]?.method).toBe("GET");
  });

  test("creates a patient with a JSON:API body and content type", async () => {
    const { fetch, calls } = mockFetch([{ status: 201, body: JSON.stringify({ data: { id: "p1", type: "patient" } }) }]);
    const client = new TwineHealthClient({ baseUrl: BASE, fetch });
    const body = { data: { type: "patient", attributes: { first_name: "Jack" } } };
    const created = await client.createPatient(body);
    expect(created.data.id).toBe("p1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("content-type")).toBe("application/vnd.api+json");
    expect(calls[0]?.headers.get("accept")).toBe("application/vnd.api+json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("encodes path parameters and rejects traversal attempts", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ data: { id: "a b", type: "patient" } }) }]);
    const client = createClient({ baseUrl: BASE, fetch });
    await client.fetchPatient("a b");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/pub/patient/a%20b");
    expect(() => buildUrl(BASE, "/patient/{id}", { id: "../admin" })).toThrow();
    expect(() => buildUrl(BASE, "/patient/{id}", { id: "a/b" })).toThrow();
    expect(() => buildUrl(BASE, "/patient/{id}", {})).toThrow("Missing path parameter");
  });

  test("retries 503 responses and then succeeds", async () => {
    const { fetch, calls } = mockFetch([{ status: 503, body: "unavailable" }, { body: JSON.stringify({ data: [] }) }]);
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });
    const result = await client.fetchHealthQuestionDefinitions();
    expect(result.data).toEqual([]);
    expect(calls.length).toBe(2);
  });

  test("honours Retry-After on 429 responses", async () => {
    const { fetch, calls } = mockFetch([
      { status: 429, headers: { "retry-after": "0" }, body: "slow down" },
      { body: JSON.stringify({ data: { id: "g1", type: "group" } }) },
    ]);
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });
    const group = await client.fetchGroup("g1");
    expect(group.data.id).toBe("g1");
    expect(calls.length).toBe(2);
  });

  test("throws ApiError with status and parsed body for a non-retryable failure", async () => {
    const failureBody = { errors: [{ code: "Unauthorized", detail: "token required", status: "401" }] };
    const { fetch } = mockFetch([{ status: 401, body: JSON.stringify(failureBody) }]);
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });
    const failure = client.fetchPatient("p1");
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      expect((error as ApiError).status).toBe(401);
      expect((error as ApiError).body).toEqual(failureBody);
    }
  });

  test("sends bearer auth and custom headers", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ data: { id: "o1", type: "organization" } }) }]);
    const client = createClient({ baseUrl: BASE, fetch, token: "secret-token", headers: { "X-Trace": "abc" } });
    await client.fetchOrganization("o1");
    expect(calls[0]?.headers.get("authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("x-trace")).toBe("abc");
  });

  test("rejects CRLF header injection", () => {
    expect(() => createClient({ token: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
  });

  test("creates an oauth token with the include parameter", async () => {
    const { fetch, calls } = mockFetch([
      {
        status: 201,
        body: JSON.stringify({ data: { id: "t1", type: "oauth/token", attributes: { access_token: "tok" } } }),
      },
    ]);
    const client = createClient({ baseUrl: BASE, fetch });
    const token = await client.createToken({ data: { type: "oauth/token" } }, { include: "groups" });
    expect(token.data.attributes?.access_token).toBe("tok");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/pub/oauth/token");
    expect(url.searchParams.get("include")).toBe("groups");
    expect(calls[0]?.method).toBe("POST");
  });

  test("handles delete verbs with no response body", async () => {
    const { fetch, calls } = mockFetch([{ status: 200, body: "" }]);
    const client = createClient({ baseUrl: BASE, fetch });
    const result = await client.deleteCalendarEvent("ce1");
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.endsWith("/calendar_event/ce1")).toBe(true);
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({ baseUrl: BASE, fetch: hanging, timeoutMs: 5, maxRetries: 0 });
    await expect(client.fetchReward("r1")).rejects.toThrow();
  });

  test("flattens list queries into literal OpenAPI parameter names", () => {
    expect(
      toQueryParams({
        "page[limit]": 5,
        "page[after]": "cur",
        include: "patient",
        sort: "-send_time",
        filters: { patient: "p1", archived: false },
      })
    ).toEqual({
      "page[limit]": 5,
      "page[after]": "cur",
      include: "patient",
      sort: "-send_time",
      "filter[patient]": "p1",
      "filter[archived]": false,
    });
    expect(toQueryParams()).toEqual({});
  });

  test("rejects non-http base urls", () => {
    expect(() => buildUrl("ftp://example.test", "/patient")).toThrow("Unsupported protocol");
  });
});

describe("MCP server tools", () => {
  test("exposes one tool per endpoint with strict schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    expect(listTools().length).toBe(MCP_TOOLS.length);
  });

  test("tool names are unique", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
  });

  test("invokes the SDK client through a tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ data: { id: "p1", type: "patient" } }) }]);
    const context = createToolContext({ baseUrl: BASE, fetch });
    const result = await callTool("twine_fetchPatient", { id: "p1" }, context);
    expect(result).toEqual({ data: { id: "p1", type: "patient" } });
    expect(calls[0]?.url.endsWith("/patient/p1")).toBe(true);
  });

  test("passes list query parameters through a tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ data: [] }) }]);
    const context = createToolContext({ baseUrl: BASE, fetch });
    await callTool(
      "twine_fetchCalendarEvents",
      { "page[limit]": 10, filters: { patient: "p1" }, include: "owner" },
      context
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("page[limit]")).toBe("10");
    expect(url.searchParams.get("filter[patient]")).toBe("p1");
    expect(url.searchParams.get("include")).toBe("owner");
  });

  test("sends a JSON:API body through a write tool", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ data: { id: "g1", type: "group" } }) }]);
    const context = createToolContext({ baseUrl: BASE, fetch });
    await callTool("twine_createGroup", { body: { data: { type: "group", attributes: { name: "New Group" } } } }, context);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.endsWith("/group")).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}").data.attributes.name).toBe("New Group");
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({
      baseUrl: BASE,
      fetch: mockFetch([{ body: "{}" }]).fetch,
    });
    await expect(callTool("twine_missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(callTool("twine_fetchPatient", { id: "" }, context)).rejects.toThrow();
    await expect(callTool("twine_fetchHealthQuestionDefinitions", { extra: 1 }, context)).rejects.toThrow();
    await expect(callTool("twine_createAction", { body: { data: "not-an-object" } }, context)).rejects.toThrow();
  });
});
