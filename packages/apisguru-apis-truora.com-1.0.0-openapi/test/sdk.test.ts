import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import checksFixture from "./probe_out.json";
import checkFixture from "./probe_params.json";
import configFixture from "./probe_schemas.json";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: unknown;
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
      body: init?.body,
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

function plain(value: unknown): unknown {
  return JSON.parse(JSON.stringify(value));
}

describe("SDK endpoint manifest", () => {
  test("covers all 25 OpenAPI operations with unique keys", () => {
    expect(SDK_ENDPOINTS).toHaveLength(25);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(25);
    expect(keys).toContain("POST /v1/behavior");
    expect(keys).toContain("GET /v1/continuous-checks/{continuous_check_id}/history");
    expect(keys).toContain("POST /v1/reports/{report_id}/upload");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listChecks sends query parameters and the API key header", async () => {
    const { fetch, calls } = mockFetch(() => json(checksFixture));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const result = await client.listChecks({ report_id: "REP1", start_key: "abc" });
    expect(plain(result)).toEqual(checksFixture);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe("/v1/checks");
    expect(url.searchParams.get("report_id")).toBe("REP1");
    expect(url.searchParams.get("start_key")).toBe("abc");
    expect(calls[0]?.headers.get("Truora-API-Key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createCheck posts a form-urlencoded body with the priority header", async () => {
    const { fetch, calls } = mockFetch(() => json({ check: { check_id: "CHK1" } }, 201));
    const client = createClient({ fetch });
    const result = await client.createCheck(
      { country: "CO", type: "person", national_id: "1151953477", force_creation: true },
      { priority: "high" }
    );
    expect(plain(result)).toEqual({ check: { check_id: "CHK1" } });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(calls[0]?.headers.get("Truora-Priority")).toBe("high");
    const form = new URLSearchParams(String(calls[0]?.body));
    expect(form.get("country")).toBe("CO");
    expect(form.get("type")).toBe("person");
    expect(form.get("national_id")).toBe("1151953477");
    expect(form.get("force_creation")).toBe("true");
  });

  test("getCheck interpolates and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(checkFixture));
    const client = new OrchidClient({ fetch });
    await client.getCheck("CHK/1 2");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/checks/CHK%2F1%202");
    expect(calls[0]?.method).toBe("GET");
  });

  test("getPdf returns a blob and forwards the lang query parameter", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response("%PDF-1.4", { status: 200, headers: { "Content-Type": "application/pdf" } })
    );
    const client = new OrchidClient({ fetch });
    const pdf = await client.getPdf("CHK1", { lang: "en" });
    expect(await pdf.text()).toBe("%PDF-1.4");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("lang")).toBe("en");
  });

  test("batchUpload sends multipart form data", async () => {
    const { fetch, calls } = mockFetch(() => json({ report_id: "REP1" }));
    const client = new OrchidClient({ fetch });
    const data = new FormData();
    data.append("file", new Blob(["a,b\n1,2"]), "checks.csv");
    await client.batchUpload("REP1", data);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/reports/REP1/upload");
    expect(calls[0]?.body instanceof FormData).toBe(true);
  });

  test("deleteCustomType forwards required and optional query parameters", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.deleteCustomType({ type: "demo", country: "CO" });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.searchParams.get("type")).toBe("demo");
    expect(url.searchParams.get("country")).toBe("CO");
  });

  test("listScoreConfigs decodes the JSON payload", async () => {
    const { fetch } = mockFetch(() => json(configFixture));
    const client = new OrchidClient({ fetch });
    expect(plain(await client.listScoreConfigs())).toEqual(configFixture);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    expect(plain(await client.listHooks())).toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with the parsed error body after exhausting retries", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ code: 10404, http_code: 503, message: "unavailable" }, 503)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listReports().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 10404, http_code: 503, message: "unavailable" });
      expect(error.message).toContain("HTTP 503");
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 10400, message: "bad" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.createReport({ name: "r" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listHooks()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listHooks({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols for base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/checks")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(25);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected_field: true }).success).toBe(false);
    }
  });

  test("get_check handler executes the SDK call and serialises the result", async () => {
    const { fetch, calls } = mockFetch(() => json(checkFixture));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_check");
    if (!tool) {
      throw new Error("get_check tool missing");
    }
    const result = await tool.handler({ check_id: "CHK1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(checkFixture));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/checks/CHK1");
  });

  test("create_check handler validates input and forwards the priority", async () => {
    const { fetch, calls } = mockFetch(() => json({ check: {} }, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_check", { country: "CO" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("create_check", {
      country: "CO",
      type: "person",
      national_id: "123",
      priority: "low",
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.headers.get("Truora-Priority")).toBe("low");
  });

  test("HTTP failures are reported as tool errors with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ code: 10404, message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("get_report", { report_id: "REP1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("batch_upload builds multipart content from text files", async () => {
    const { fetch, calls } = mockFetch(() => json({ uploaded: 1 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("batch_upload", {
      report_id: "REP1",
      files: [{ name: "checks.csv", content: "country,type\nCO,person" }],
    });
    expect(result.isError).toBeUndefined();
    const body = calls[0]?.body;
    expect(body instanceof FormData).toBe(true);
    if (body instanceof FormData) {
      expect(body.get("file") instanceof Blob).toBe(true);
    }
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(25);
    expect(server.name).toBe("apisguru-apis-truora.com-1.0.0-openapi");
  });
});
