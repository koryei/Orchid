import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /forms",
      "POST /me",
      "POST /serviceV3",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getForms hits /forms with the country filter and decodes the bank list", async () => {
    const forms = [
      { service: "bbva", fullname: "BBVA", country_code: "ES", user: "Usuario" },
      { service: "santander", fullname: "Santander", country_code: "ES" },
    ];
    const { fetch, calls } = mockFetch(() => json(forms));
    const client = new OrchidClient({ fetch });
    const result = await client.getForms({ countryCode: "ES" });
    expect(result).toEqual(forms);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://www.afterbanks.com");
    expect(url.pathname).toBe("/forms");
    expect(url.searchParams.get("country_code")).toBe("ES");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getForms omits the country filter when not provided", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = createClient({ fetch });
    await client.getForms();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.search).toBe("");
  });

  test("postMe sends the licence key as a query parameter", async () => {
    const info = { date_renewal: "01-02-2026", remaining_calls: 42 };
    const { fetch, calls } = mockFetch(() => json(info));
    const client = new OrchidClient({ fetch, servicekey: "client-licence" });
    const result = await client.postMe();
    expect(result).toEqual(info);
    expect(calls[0]?.method).toBe("POST");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/me");
    expect(url.searchParams.get("servicekey")).toBe("client-licence");
  });

  test("postMe honours a per-call licence key override", async () => {
    const { fetch, calls } = mockFetch(() => json({ remaining_calls: 1 }));
    const client = new OrchidClient({ fetch, servicekey: "client-licence" });
    await client.postMe({ servicekey: "call-licence" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("servicekey")).toBe("call-licence");
  });

  test("postServiceV3 forwards every documented query parameter", async () => {
    const products = [
      {
        product: "ES1234",
        description: "Cuenta corriente",
        type: "checking",
        balance: 100.5,
        currency: "EUR",
        transactions: [{ amount: -10, balance: 90.5, date: "01-01-2025", transactionId: "abc" }],
      },
    ];
    const { fetch, calls } = mockFetch(() => json(products));
    const client = new OrchidClient({ fetch, servicekey: "lic" });
    const result = await client.postServiceV3({
      service: "bbva",
      documentType: 2,
      user: "user1",
      pass: "secret",
      pass2: "secret2",
      products: "Cuenta corriente",
      startdate: "01-01-2025",
    });
    expect(result).toEqual(products);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe("/serviceV3");
    expect(url.searchParams.get("servicekey")).toBe("lic");
    expect(url.searchParams.get("service")).toBe("bbva");
    expect(url.searchParams.get("documentType")).toBe("2");
    expect(url.searchParams.get("user")).toBe("user1");
    expect(url.searchParams.get("pass")).toBe("secret");
    expect(url.searchParams.get("pass2")).toBe("secret2");
    expect(url.searchParams.get("products")).toBe("Cuenta corriente");
    expect(url.searchParams.get("startdate")).toBe("01-01-2025");
  });

  test("postServiceV3 skips optional parameters that are undefined", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.postServiceV3({
      servicekey: "lic",
      service: "bbva",
      user: "user1",
      pass: "secret",
      startdate: "01-01-2025",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.has("documentType")).toBe(false);
    expect(url.searchParams.has("pass2")).toBe(false);
    expect(url.searchParams.has("products")).toBe(false);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: 5, message: "busy" }, 429, { "Retry-After": "0" }) : json([])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getForms()).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 2, message: "bank down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.postMe().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 2, message: "bank down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 50, message: "bad param" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.postMe()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getForms()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.getForms()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getForms({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/forms")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /forms", "POST /me", "POST /serviceV3"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_bank_forms handler executes the SDK call", async () => {
    const forms = [{ service: "bbva", fullname: "BBVA" }];
    const { fetch, calls } = mockFetch(() => json(forms));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_bank_forms");
    if (!tool) {
      throw new Error("list_bank_forms tool missing");
    }
    const result = await tool.handler({ countryCode: "ES" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(forms));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("country_code")).toBe("ES");
  });

  test("get_license_usage validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 3, message: "bad licence" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_license_usage", { servicekey: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_license_usage", { servicekey: "lic" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("get_bank_position_and_movements validates the start date format", async () => {
    const { fetch, calls } = mockFetch(() => json([{ product: "ES1", balance: 1 }]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_bank_position_and_movements", {
      service: "bbva",
      user: "u",
      pass: "p",
      startdate: "2025-01-01",
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("get_bank_position_and_movements", {
      servicekey: "lic",
      service: "bbva",
      user: "u",
      pass: "p",
      startdate: "01-01-2025",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe('[{"product":"ES1","balance":1}]');
    expect(calls).toHaveLength(1);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
