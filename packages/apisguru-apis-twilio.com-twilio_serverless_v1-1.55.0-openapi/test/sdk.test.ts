import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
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
    expect(keys).toHaveLength(39);
    expect(new Set(keys).size).toBe(39);
    expect(keys).toContain("GET /v1/Services");
    expect(keys).toContain("POST /v1/Services/{Sid}");
    expect(keys).toContain(
      "GET /v1/Services/{ServiceSid}/Functions/{FunctionSid}/Versions/{Sid}/Content"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listService hits /v1/Services with pagination query params", async () => {
    const payload = {
      services: [{ sid: "ZS1", friendly_name: "demo" }],
      meta: { page: 0, page_size: 20, key: "services" },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listService({ PageSize: 20, Page: 0 });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://serverless.twilio.com");
    expect(url.pathname).toBe("/v1/Services");
    expect(url.searchParams.get("PageSize")).toBe("20");
    expect(url.searchParams.get("Page")).toBe("0");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createService posts a form-urlencoded body and authenticates with basic auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ sid: "ZS2", unique_name: "acme" }, 201));
    const client = createClient({ fetch, accountSid: "AC0123456789", authToken: "secret-token" });
    const created = await client.createService({ UniqueName: "acme", FriendlyName: "Acme" });
    expect(created.sid).toBe("ZS2");
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(call?.headers.get("Authorization")).toBe(`Basic ${btoa("AC0123456789:secret-token")}`);
    const body = new URLSearchParams(call?.body ?? "");
    expect(body.get("UniqueName")).toBe("acme");
    expect(body.get("FriendlyName")).toBe("Acme");
  });

  test("path parameters are URL-encoded and substituted", async () => {
    const { fetch, calls } = mockFetch(() => json({ sid: "ZN1" }));
    const client = new OrchidClient({ fetch });
    await client.fetchAssetVersion("ZS 1", "ZH2", "ZN3");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/Services/ZS%201/Assets/ZH2/Versions/ZN3");
  });

  test("delete endpoints return undefined for a 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteVariable("ZS1", "ZE2", "ZV3");
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v1/Services/ZS1/Environments/ZE2/Variables/ZV3"
    );
  });

  test("listLog forwards filter parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ logs: [], meta: { page: 0 } }));
    const client = new OrchidClient({ fetch });
    await client.listLog("ZS1", "ZE2", { FunctionSid: "ZH3", PageSize: 5 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/Services/ZS1/Environments/ZE2/Logs");
    expect(url.searchParams.get("FunctionSid")).toBe("ZH3");
    expect(url.searchParams.get("PageSize")).toBe("5");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ sid: "ZS1" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.fetchService("ZS1")).resolves.toEqual({ sid: "ZS1" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.fetchBuild("ZS1", "ZB2").catch((err: unknown) => err);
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
    await expect(client.fetchFunction("ZS1", "ZH2")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listService()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listService({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/Services")).toThrow("Unsupported protocol");
  });

  test("missing path parameter is reported", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.fetchService("")).rejects.toThrow("Missing required path parameter: Sid");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(39);
    expect(new Set(keys).size).toBe(39);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("fetch_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ sid: "ZS1", friendly_name: "demo" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "fetch_service");
    if (!tool) {
      throw new Error("fetch_service tool missing");
    }
    const result = await tool.handler({ Sid: "ZS1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      sid: "ZS1",
      friendly_name: "demo",
    });
  });

  test("create_variable validates input and posts the form body", async () => {
    const { fetch, calls } = mockFetch(() => json({ sid: "ZV1", key: "API_KEY" }, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_variable", {
      ServiceSid: "ZS1",
      EnvironmentSid: "ZE2",
    });
    expect(invalid.isError).toBe(true);

    const ok = await server.callTool("create_variable", {
      ServiceSid: "ZS1",
      EnvironmentSid: "ZE2",
      Key: "API_KEY",
      Value: "v",
    });
    expect(ok.isError).toBeUndefined();
    expect(new URLSearchParams(calls[0]?.body ?? "").get("Key")).toBe("API_KEY");
  });

  test("HTTP failures are reported as tool errors with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("fetch_build_status", { ServiceSid: "ZS1", Sid: "ZB2" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools reports every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(39);
    expect(server.name).toBe("apisguru-apis-twilio.com-twilio_serverless_v1-1.55.0-openapi");
  });

  test("delete_service handler returns a 204 marker for empty responses", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("delete_service", { Sid: "ZS1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("204 No Content");
  });
});
