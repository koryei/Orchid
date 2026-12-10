import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MCP_TOOLS,
  OrchidClient,
  SDK_ENDPOINTS,
  createMcpServer,
  pathParamNames,
  type FetchLike,
} from "../src/index";

interface CapturedRequest {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

function jsonResponse(payload: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function captureFetch(
  responder: (request: CapturedRequest, attempt: number) => Response
): { fetch: FetchLike; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const request: CapturedRequest = {
      url: input instanceof URL ? input : new URL(String(input)),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(request);
    return responder(request, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

const baseOptions = { baseUrl: "https://rest.clicksend.com/v3", maxRetries: 1, baseDelayMs: 1 };

describe("SDK_ENDPOINTS manifest", () => {
  test("exposes unique method/path pairs for every operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys.length).toBeGreaterThan(200);
    expect(new Set(keys).size).toBe(keys.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]).toContain(endpoint.method);
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("contains representative endpoints from the OpenAPI document", () => {
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.has("GET /account")).toBe(true);
    expect(keys.has("POST /sms/send")).toBe(true);
    expect(keys.has("PUT /lists/{list_id}/contacts/{contact_id}")).toBe(true);
    expect(keys.has("GET /pricing/{country}?currency={currency}")).toBe(true);
  });
});

describe("OrchidClient transport", () => {
  test("GET /account sends auth headers and parses JSON", async () => {
    const payload = { http_code: 200, response_code: "SUCCESS", data: { balance: "1.00" } };
    const { fetch, calls } = captureFetch(() => jsonResponse(payload));
    const client = new OrchidClient({ ...baseOptions, username: "user", apiKey: "key", fetch });

    const result = await client.call("GET", "/account");

    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const request = calls[0];
    expect(request?.method).toBe("GET");
    expect(request?.url.toString()).toBe("https://rest.clicksend.com/v3/account");
    expect(request?.headers.get("Accept")).toBe("application/json");
    expect(request?.headers.get("Authorization")).toBe(`Basic ${btoa("user:key")}`);
    expect(request?.body).toBeUndefined();
  });

  test("path placeholders are encoded and query values are serialized", async () => {
    const { fetch, calls } = captureFetch(() => jsonResponse({ ok: true }));
    const client = new OrchidClient({ ...baseOptions, fetch });

    await client.call("GET", "/lists/{list_id}", { pathParams: { list_id: 437 } });
    await client.call("GET", "/pricing/{country}?currency={currency}", {
      pathParams: { country: "AU", currency: "AUD" },
    });

    expect(calls[0]?.url.pathname).toBe("/v3/lists/437");
    expect(calls[1]?.url.pathname).toBe("/v3/pricing/AU");
    expect(calls[1]?.url.searchParams.get("currency")).toBe("AUD");
  });

  test("POST bodies are JSON encoded with a content type header", async () => {
    const { fetch, calls } = captureFetch(() => jsonResponse({ message_id: "abc" }));
    const client = new OrchidClient({ ...baseOptions, fetch });
    const body = { messages: [{ to: "+61411111111", body: "hello" }] };

    await client.call("POST", "/sms/send", { body });

    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("retries 429 responses honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = captureFetch((_request, attempt) =>
      attempt === 1
        ? jsonResponse({ response_code: "THROTTLED" }, 429, { "Retry-After": "0" })
        : jsonResponse({ response_code: "SUCCESS" })
    );
    const client = new OrchidClient({ ...baseOptions, fetch, maxRetries: 1 });

    const result = await client.call("GET", "/sms/receipts");

    expect(result).toEqual({ response_code: "SUCCESS" });
    expect(calls).toHaveLength(2);
  });

  test("non-retryable failures surface as ApiError with the status", async () => {
    const { fetch } = captureFetch(() => jsonResponse({ response_code: "INVALID_CREDENTIALS" }, 401));
    const client = new OrchidClient({ ...baseOptions, fetch });

    const error = await client.call("GET", "/account").catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(401);
    expect((error as ApiError).body).toEqual({ response_code: "INVALID_CREDENTIALS" });
  });

  test("keeps every request on the configured origin and rejects odd protocols", () => {
    const client = new OrchidClient(baseOptions);
    expect(client.buildUrl("//evil.example.com/account").origin).toBe("https://rest.clicksend.com");
    expect(client.buildUrl("/../../etc/passwd").pathname).toBe("/etc/passwd");
    const insecure = new OrchidClient({ baseUrl: "ftp://files.example.com" });
    expect(() => insecure.buildUrl("/account")).toThrow(/Unsupported protocol/);
  });

  test("rejects CRLF injection in custom headers", async () => {
    const { fetch } = captureFetch(() => jsonResponse({}));
    const client = new OrchidClient({
      ...baseOptions,
      headers: { "X-Test": "value\r\nInjected: 1" },
      fetch,
    });

    const error = await client.call("GET", "/account").catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toMatch(/CRLF/);
  });

  test("missing path parameters throw a descriptive error", () => {
    expect(() => OrchidClient.expandPath("/lists/{list_id}/contacts/{contact_id}", { list_id: 1 })).toThrow(
      /contact_id/
    );
  });
});

describe("MCP server", () => {
  test("every tool declares a strict schema and an executable handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({}).success || pathParamNames(tool.path).length > 0).toBe(true);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("path parameter names are derived from templates", () => {
    expect(pathParamNames("/lists/{list_id}/contacts/{contact_id}")).toEqual(["list_id", "contact_id"]);
    expect(pathParamNames("/numbers/search/{country}?{search}=1&{search_type}=2")).toEqual([
      "country",
      "search",
      "search_type",
    ]);
    expect(pathParamNames("/account")).toEqual([]);
  });

  test("handler dispatches the operation through the SDK", async () => {
    const { fetch, calls } = captureFetch(() => jsonResponse({ data: [{ list_id: 428 }] }));
    const server = createMcpServer(new OrchidClient({ ...baseOptions, fetch }));
    const tool = server.tools.find(
      (entry) => entry.method === "GET" && entry.path === "/lists/{list_id}"
    );
    expect(tool).toBeDefined();

    const result = await server.callTool(tool?.name ?? "", { pathParams: { list_id: 428 } });

    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ data: [{ list_id: 428 }] });
    expect(calls[0]?.url.pathname).toBe("/v3/lists/428");
  });

  test("handler reports invalid input and transport failures as tool errors", async () => {
    const { fetch } = captureFetch(() => jsonResponse({ response_code: "BAD_REQUEST" }, 400));
    const server = createMcpServer(new OrchidClient({ ...baseOptions, fetch }));
    const tool = server.tools.find(
      (entry) => entry.method === "DELETE" && entry.path === "/lists/{list_id}"
    );
    expect(tool).toBeDefined();

    const invalid = await server.callTool(tool?.name ?? "", { pathParams: {} });
    const failed = await server.callTool(tool?.name ?? "", { pathParams: { list_id: 1 } });
    const unknown = await server.callTool("missing_tool", {});

    expect(invalid.isError).toBe(true);
    expect(failed.isError).toBe(true);
    expect(failed.content[0]?.text.startsWith("400")).toBe(true);
    expect(unknown.isError).toBe(true);
  });
});
