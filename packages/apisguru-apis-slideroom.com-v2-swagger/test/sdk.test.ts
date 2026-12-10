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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "DELETE /api/v2/applicant/attributes",
      "GET /api/v2/applicant/attributes",
      "POST /api/v2/applicant/attributes",
      "GET /api/v2/applicant/attributes/names",
      "GET /api/v2/application/attributes/names",
      "POST /api/v2/application/request-export",
      "DELETE /api/v2/application/{applicationId}/attributes",
      "GET /api/v2/application/{applicationId}/attributes",
      "POST /api/v2/application/{applicationId}/attributes",
      "POST /api/v2/application/{applicationId}/request-export",
      "GET /api/v2/export/{token}",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getApplicantAttributeNames hits the names endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json(["essay", "portfolio"]));
    const client = new OrchidClient({ fetch });
    await expect(client.getApplicantAttributeNames()).resolves.toEqual(["essay", "portfolio"]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.slideroom.com/api/v2/applicant/attributes/names");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getApplicationAttributeNames hits the application names endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json(["rating"]));
    const client = createClient({ fetch });
    await expect(client.getApplicationAttributeNames()).resolves.toEqual(["rating"]);
    expect(calls[0]?.url).toBe("https://api.slideroom.com/api/v2/application/attributes/names");
  });

  test("getApplicantAttributes forwards query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ name1: "Value1", name2: "Value2" }));
    const client = new OrchidClient({ fetch });
    const result = await client.getApplicantAttributes({
      email: "a@example.com",
      pool: "CommonAppSDS",
      commonAppYear: 2024,
    });
    expect(result).toEqual({ name1: "Value1", name2: "Value2" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v2/applicant/attributes");
    expect(url.searchParams.get("email")).toBe("a@example.com");
    expect(url.searchParams.get("pool")).toBe("CommonAppSDS");
    expect(url.searchParams.get("commonAppYear")).toBe("2024");
  });

  test("postApplicantAttributes sends a JSON body and drops unset query values", async () => {
    const { fetch, calls } = mockFetch(() => json("ok"));
    const client = new OrchidClient({ fetch, headers: { "X-Api-Key": "key" } });
    await client.postApplicantAttributes({ email: "a@example.com" }, { name1: "Value1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.has("pool")).toBe(false);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("X-Api-Key")).toBe("key");
    expect(calls[0]?.body).toBe("{\"name1\":\"Value1\"}");
  });

  test("deleteApplicantAttributes uses DELETE with the attribute name", async () => {
    const { fetch, calls } = mockFetch(() => json("deleted"));
    const client = new OrchidClient({ fetch });
    await expect(
      client.deleteApplicantAttributes({ email: "a@example.com", name: "essay" })
    ).resolves.toBe("deleted");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.searchParams.get("name")).toBe("essay");
  });

  test("application attribute methods substitute the path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ name1: "Value1" }));
    const client = new OrchidClient({ fetch });
    await client.getApplicationAttributes("app-1");
    await client.postApplicationAttributes("app-1", { name1: "Value1" });
    await client.deleteApplicationAttributes("app-1", "name1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v2/application/app-1/attributes");
    expect(calls.map((call) => call.method)).toEqual(["GET", "POST", "DELETE"]);
  });

  test("requestApplicationExport forwards export options", async () => {
    const payload = { message: "queued", submissions: 3, token: 42 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(
      client.requestApplicationExport({ format: "csv", status: "Submitted", "pdf.includeForms": true })
    ).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v2/application/request-export");
    expect(url.searchParams.get("format")).toBe("csv");
    expect(url.searchParams.get("status")).toBe("Submitted");
    expect(url.searchParams.get("pdf.includeForms")).toBe("true");
  });

  test("requestApplicationExportByApplicationId combines path and query", async () => {
    const { fetch, calls } = mockFetch(() => json({ token: 7 }, 202));
    const client = new OrchidClient({ fetch });
    await expect(
      client.requestApplicationExportByApplicationId("app-9", { format: "zip" })
    ).resolves.toEqual({ token: 7 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v2/application/app-9/request-export");
    expect(url.searchParams.get("format")).toBe("zip");
  });

  test("getExport reads the export status by token", async () => {
    const payload = { completed_files: 1, file_urls: ["https://files.test/a.zip"], status: "Done", total_files: 1 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(client.getExport(42)).resolves.toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v2/export/42");
  });

  test("rejects path traversal in path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getApplicationAttributes("../admin")).rejects.toThrow("Unsafe path parameter");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(["essay"])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getApplicantAttributeNames()).resolves.toEqual(["essay"]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getExport(1).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getApplicationAttributeNames()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getExport(1)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getExport(1, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection and unsupported protocols", async () => {
    const { fetch } = mockFetch(() => json({}));
    const injected = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nB: c" } });
    await expect(injected.getExport(1)).rejects.toThrow("Invalid CRLF sequence");
    const badProtocol = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => badProtocol.buildUrl("/api/v2/export/1")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("attribute names tool executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(["essay"]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "applicant_get_attribute_names");
    if (!tool) {
      throw new Error("applicant_get_attribute_names tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[\"essay\"]");
  });

  test("get export tool passes the token through", async () => {
    const payload = { completed_files: 2, file_urls: [], status: "Pending", total_files: 2 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("export_get", { token: 42 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v2/export/42");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("applicant_get_attributes", { email: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("applicant_get_attributes", { email: "a@example.com" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("post attributes tool rejects non-string attribute values", async () => {
    const { fetch } = mockFetch(() => json("ok"));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("application_post_attributes", {
      applicationId: "app-1",
      attributes: { nested: { deep: true } },
    });
    expect(result.isError).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
