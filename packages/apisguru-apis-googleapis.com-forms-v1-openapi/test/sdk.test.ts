import { describe, expect, test } from "bun:test";
import {
  ApiError,
  FormsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const target = typeof input === "string" || input instanceof URL ? input : input.url;
    const url = new URL(target);
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const FORM = { formId: "form-1", info: { title: "Survey" }, revisionId: "rev-1" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /v1/forms",
      "GET /v1/forms/{formId}",
      "POST /v1/forms/{formId}:batchUpdate",
      "GET /v1/forms/{formId}/responses",
      "GET /v1/forms/{formId}/responses/{responseId}",
      "GET /v1/forms/{formId}/watches",
      "POST /v1/forms/{formId}/watches",
      "DELETE /v1/forms/{formId}/watches/{watchId}",
      "POST /v1/forms/{formId}/watches/{watchId}:renew",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("FormsClient", () => {
  test("createForm posts the JSON body to /v1/forms", async () => {
    const { fetch, calls } = mockFetch(() => json(FORM));
    const client = new FormsClient({ fetch });
    const created = await client.createForm({ info: { title: "Survey" } });
    expect(created).toEqual(FORM as never);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://forms.googleapis.com/v1/forms");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ info: { title: "Survey" } });
  });

  test("getForm encodes the form id and forwards common query params", async () => {
    const { fetch, calls } = mockFetch(() => json(FORM));
    const client = createClient({ fetch, accessToken: "token-abc" });
    const form = await client.getForm("abc def", { fields: "info", prettyPrint: true });
    expect(form.formId).toBe("form-1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/forms/abc%20def");
    expect(url.searchParams.get("fields")).toBe("info");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("batchUpdate posts to the :batchUpdate suffix", async () => {
    const reply = { form: FORM, replies: [{ createItem: { itemId: "item-1" } }] };
    const { fetch, calls } = mockFetch(() => json(reply));
    const client = new FormsClient({ fetch });
    const result = await client.batchUpdate("form-1", {
      requests: [{ createItem: { location: { index: 0 } } }],
      includeFormInResponse: true,
    });
    expect(result.replies?.[0]?.createItem?.itemId).toBe("item-1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/forms/form-1:batchUpdate");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      requests: [{ createItem: { location: { index: 0 } } }],
      includeFormInResponse: true,
    });
  });

  test("listResponses forwards filter, pageSize and pageToken", async () => {
    const payload = { responses: [{ responseId: "r1" }], nextPageToken: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new FormsClient({ fetch });
    const listed = await client.listResponses("form-1", {
      filter: "timestamp > 2020-01-01T00:00:00Z",
      pageSize: 10,
      pageToken: "tok",
    });
    expect(listed.nextPageToken).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/forms/form-1/responses");
    expect(url.searchParams.get("filter")).toBe("timestamp > 2020-01-01T00:00:00Z");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("tok");
  });

  test("getResponse resolves both path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ responseId: "r1", formId: "form-1" }));
    const client = new FormsClient({ fetch });
    const response = await client.getResponse("form-1", "r1");
    expect(response.responseId).toBe("r1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/forms/form-1/responses/r1");
  });

  test("listWatches, createWatch, deleteWatch and renewWatch hit their paths", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (url.pathname.endsWith(":renew")) {
        return json({ id: "w1", state: "ACTIVE" });
      }
      if (init?.method === "GET" && url.pathname.endsWith("/watches")) {
        return json({ watches: [] });
      }
      if (init?.method === "POST" && url.pathname.endsWith("/watches")) {
        return json({ id: "w1", eventType: "RESPONSES" });
      }
      return json({});
    });
    const client = new FormsClient({ fetch });
    const watches = await client.listWatches("form-1");
    const created = await client.createWatch("form-1", {
      watch: { eventType: "RESPONSES", target: { topic: { topicName: "projects/p/topics/t" } } },
      watchId: "w1",
    });
    await client.deleteWatch("form-1", "w1");
    const renewed = await client.renewWatch("form-1", "w1");

    expect(watches.watches).toEqual([]);
    expect(created.id).toBe("w1");
    expect(renewed.state).toBe("ACTIVE");
    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
      "GET /v1/forms/form-1/watches",
      "POST /v1/forms/form-1/watches",
      "DELETE /v1/forms/form-1/watches/w1",
      "POST /v1/forms/form-1/watches/w1:renew",
    ]);
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(FORM));
    const client = new FormsClient({ fetch });
    await client.getForm("form-1", { fields: "", prettyPrint: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(FORM)
    );
    const client = new FormsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getForm("form-1")).resolves.toEqual(FORM as never);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 503, message: "down" } }, 503));
    const client = new FormsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getForm("form-1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503, message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 400 } }, 400));
    const client = new FormsClient({ fetch, maxRetries: 3 });
    await expect(client.getForm("form-1")).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new FormsClient({ fetch, maxRetries: 0 });
    await expect(client.getForm("form-1")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new FormsClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getForm("form-1", {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported base URL protocols and path traversal", async () => {
    const client = new FormsClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/forms")).toThrow("Unsupported protocol");
    const safe = new FormsClient();
    await expect(safe.getForm("..")).rejects.toThrow("Invalid path parameter formId");
    await expect(safe.getForm("a/b")).rejects.toThrow("Invalid path parameter formId");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(FORM));
    const client = new FormsClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getForm("form-1")).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "POST /v1/forms",
      "GET /v1/forms/{formId}",
      "POST /v1/forms/{formId}:batchUpdate",
      "GET /v1/forms/{formId}/responses",
      "GET /v1/forms/{formId}/responses/{responseId}",
      "GET /v1/forms/{formId}/watches",
      "POST /v1/forms/{formId}/watches",
      "DELETE /v1/forms/{formId}/watches/{watchId}",
      "POST /v1/forms/{formId}/watches/{watchId}:renew",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("forms_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(FORM));
    const tools = createMcpTools(new FormsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "forms_get");
    if (!tool) {
      throw new Error("forms_get tool missing");
    }
    const result = await tool.handler({ formId: "form-1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(FORM);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/forms/form-1");
  });

  test("forms_responses_list validates input and forwards pagination", async () => {
    const { fetch, calls } = mockFetch(() => json({ responses: [] }));
    const server = createMcpServer(new FormsClient({ fetch }));
    const invalid = await server.callTool("forms_responses_list", {
      formId: "form-1",
      pageSize: "x",
    });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("forms_responses_list", { formId: "form-1", pageSize: 5 });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("pageSize")).toBe("5");
  });

  test("forms_create and forms_batch_update handlers send JSON bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(FORM));
    const server = createMcpServer(new FormsClient({ fetch }));
    const created = await server.callTool("forms_create", { body: { info: { title: "T" } } });
    expect(created.isError).toBeUndefined();
    const updated = await server.callTool("forms_batch_update", {
      formId: "form-1",
      body: { requests: [{ updateSettings: { updateMask: "*" } }] },
    });
    expect(updated.isError).toBeUndefined();
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      "/v1/forms",
      "/v1/forms/form-1:batchUpdate",
    ]);
  });

  test("forms_watches_delete and forms_watches_renew build the right paths", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new FormsClient({ fetch }));
    const deleted = await server.callTool("forms_watches_delete", {
      formId: "form-1",
      watchId: "w1",
    });
    expect(deleted.isError).toBeUndefined();
    const renewed = await server.callTool("forms_watches_renew", {
      formId: "form-1",
      watchId: "w1",
    });
    expect(renewed.isError).toBeUndefined();
    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
      "DELETE /v1/forms/form-1/watches/w1",
      "POST /v1/forms/form-1/watches/w1:renew",
    ]);
  });

  test("forms_watches_list and forms_watches_create use the watch collection", async () => {
    const { fetch, calls } = mockFetch(() => json({ watches: [] }));
    const server = createMcpServer(new FormsClient({ fetch }));
    const listed = await server.callTool("forms_watches_list", { formId: "form-1" });
    expect(listed.isError).toBeUndefined();
    const created = await server.callTool("forms_watches_create", {
      formId: "form-1",
      body: { watch: { eventType: "SCHEMA" } },
    });
    expect(created.isError).toBeUndefined();
    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
      "GET /v1/forms/form-1/watches",
      "POST /v1/forms/form-1/watches",
    ]);
  });

  test("forms_responses_get handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 500 } }, 500));
    const server = createMcpServer(new FormsClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("forms_responses_get", {
      formId: "form-1",
      responseId: "r1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new FormsClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });
});
