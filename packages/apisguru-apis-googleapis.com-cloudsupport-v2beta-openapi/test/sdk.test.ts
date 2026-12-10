import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(13);
    expect(new Set(keys).size).toBe(13);
    expect(keys).toContain("GET /v2beta/caseClassifications:search");
    expect(keys).toContain("POST /v2beta/{parent}/comments");
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.startsWith("cloudsupport."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("searchCaseClassifications forwards paging and product filters", async () => {
    const payload = { caseClassifications: [{ id: "abc", displayName: "Compute Engine" }], nextPageToken: "n1" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.searchCaseClassifications({
      pageSize: 5,
      "product.productLine": "GOOGLE_CLOUD",
      query: 'display_name:"*Compute Engine*"',
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2beta/caseClassifications:search");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("product.productLine")).toBe("GOOGLE_CLOUD");
    expect(url.searchParams.get("query")).toBe('display_name:"*Compute Engine*"');
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.method).toBe("GET");
  });

  test("searchCases and listCases hit distinct collection paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ cases: [], nextPageToken: "" }));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    await client.searchCases({ parent: "projects/demo", query: "state=OPEN" });
    await client.listCases({ parent: "projects/demo", pageToken: "p2" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2beta/cases:search");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v2beta/projects/demo/cases");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("pageToken")).toBe("p2");
  });

  test("getCase encodes the templated name and decodes the case body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/demo/cases/42", priority: "P2" }));
    const client = new OrchidClient({ fetch });
    const result = await client.getCase({ name: "projects/demo/cases/42" });
    expect(result.priority).toBe("P2");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2beta/projects/demo/cases/42");
  });

  test("patchCase sends the case as a JSON body with updateMask", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/demo/cases/42", priority: "P1" }));
    const client = new OrchidClient({ fetch });
    const result = await client.patchCase(
      { name: "projects/demo/cases/42", updateMask: "priority" },
      { priority: "P1" }
    );
    expect(result.priority).toBe("P1");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ priority: "P1" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("updateMask")).toBe("priority");
  });

  test("closeCase and escalateCase post to custom-method paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/demo/cases/7", state: "CLOSED" }));
    const client = new OrchidClient({ fetch });
    await client.closeCase({ name: "projects/demo/cases/7" }, {});
    await client.escalateCase(
      { name: "projects/demo/cases/7" },
      { escalation: { reason: "BUSINESS_IMPACT", justification: "Testing" } }
    );
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2beta/projects/demo/cases/7:close");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v2beta/projects/demo/cases/7:escalate");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({
      escalation: { reason: "BUSINESS_IMPACT", justification: "Testing" },
    });
  });

  test("downloadMedia and listAttachments target the media resources", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith(":download")
        ? json({ contentType: "text/plain", length: "12" })
        : json({ attachments: [{ name: "projects/demo/cases/1/attachments/2", filename: "a.txt" }] })
    );
    const client = new OrchidClient({ fetch });
    const media = await client.downloadMedia({ name: "projects/demo/cases/1/attachments/2" });
    const attachments = await client.listAttachments({ parent: "projects/demo/cases/1", pageSize: 10 });
    expect(media.contentType).toBe("text/plain");
    expect(attachments.attachments?.[0]?.filename).toBe("a.txt");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2beta/projects/demo/cases/1/attachments/2:download");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v2beta/projects/demo/cases/1/attachments");
  });

  test("createCase, createComment and uploadAttachment send JSON bodies", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/comments")
        ? json({ name: "projects/demo/cases/1/comments/9", body: "hi" })
        : url.pathname.endsWith("/attachments")
          ? json({ name: "projects/demo/cases/1/attachments/3", filename: "a.txt" })
          : json({ name: "projects/demo/cases/1", displayName: "Test" })
    );
    const client = new OrchidClient({ fetch });
    await client.createCase({ parent: "projects/demo" }, { displayName: "Test", priority: "P3" });
    await client.createComment({ parent: "projects/demo/cases/1" }, { body: "hi" });
    await client.uploadAttachment({ parent: "projects/demo/cases/1" }, { attachment: { filename: "a.txt" } });
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ displayName: "Test", priority: "P3" });
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ body: "hi" });
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ attachment: { filename: "a.txt" } });
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST"]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ cases: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listCases({ parent: "projects/demo" })).resolves.toEqual({ cases: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getCase({ name: "projects/demo/cases/1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 401 } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.searchCases({ parent: "projects/demo" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.searchCaseClassifications()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects a missing path parameter and cross-origin base URLs", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v2beta/cases:search")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const ok = new OrchidClient({ fetch });
    await expect(ok.getCase({ name: "" })).rejects.toThrow("Missing required path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_case handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ name: "projects/demo/cases/5", priority: "P4" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_case");
    if (!tool) {
      throw new Error("get_case tool missing");
    }
    const result = await tool.handler({ name: "projects/demo/cases/5" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ name: "projects/demo/cases/5", priority: "P4" });
  });

  test("create_comment validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 403 } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_comment", { parent: "projects/demo/cases/1", body: "" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("create_comment", { parent: "projects/demo/cases/1", body: "hello" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("escalate_case forwards the escalation body and lists all tools", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/demo/cases/8", escalated: true }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("escalate_case", {
      name: "projects/demo/cases/8",
      reason: "BUSINESS_IMPACT",
      justification: "Outage",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      escalation: { reason: "BUSINESS_IMPACT", justification: "Outage" },
    });
    expect(server.listTools()).toHaveLength(13);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
  });
});
