import { describe, expect, test } from "bun:test";
import { ApiError, SDK_ENDPOINTS, SolarVpsClient, createClient } from "../src/client.js";
import { MCP_TOOLS, createMcpTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/plain" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({ url: String(input), method: init?.method ?? "GET" });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const SPEC_ENDPOINTS: ReadonlyArray<{ method: string; path: string }> = [
  { method: "GET", path: "/contacts" },
  { method: "GET", path: "/dns/{domain}" },
  { method: "POST", path: "/dns/{domain}/add" },
  { method: "POST", path: "/dns/{domain}/delete" },
  { method: "POST", path: "/dns/{domain}/update" },
  { method: "GET", path: "/domains" },
  { method: "POST", path: "/domains/add" },
  { method: "POST", path: "/domains/delete" },
  { method: "GET", path: "/key/generate" },
  { method: "GET", path: "/key/get" },
  { method: "GET", path: "/pods" },
  { method: "GET", path: "/pods/{podId}" },
  { method: "GET", path: "/pods/{podId}/ping" },
  { method: "GET", path: "/pods/{podId}/{action}" },
  { method: "GET", path: "/solarray" },
  { method: "GET", path: "/solarray/critical" },
  { method: "GET", path: "/tickets" },
  { method: "POST", path: "/tickets/{department}/add" },
  { method: "GET", path: "/tickets/{ticketId}" },
  { method: "POST", path: "/tickets/{ticketid}/update" },
];

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(SPEC_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const endpoint of SPEC_ENDPOINTS) {
      expect(sdkKeys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS covers every OpenAPI operation with a strict schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SPEC_ENDPOINTS.length);
    for (const endpoint of SPEC_ENDPOINTS) {
      const tool = MCP_TOOLS.find(
        (entry) => entry.method === endpoint.method && entry.path === endpoint.path
      );
      expect(tool).toBeDefined();
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("list_pods")?.path).toBe("/pods");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("SolarVpsClient", () => {
  test("GET /contacts uses the documented base URL and default method", async () => {
    const mock = makeFetch([jsonResponse([{ id: 1, email: "ops@example.com" }])]);
    const client = createClient({ fetch: mock.fetch, apiKey: "secret-key" });
    const result = await client.listContacts();

    expect(Array.isArray(result)).toBe(true);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("http://api.ss.solarvps.com");
    expect(url.pathname).toBe("/contacts");
    expect(url.searchParams.get("api_key")).toBe("secret-key");
  });

  test("path parameters are encoded and query parameters are forwarded", async () => {
    const mock = makeFetch([jsonResponse({ ok: true })]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test/api" });
    await client.addDnsRecord("example.com", {
      name: "www.example.com",
      type: "A",
      content: "10.0.0.1",
      ttl: "3600",
      prio: "10",
    });

    expect(mock.calls[0]?.method).toBe("POST");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/dns/example.com/add");
    expect(url.searchParams.get("name")).toBe("www.example.com");
    expect(url.searchParams.get("type")).toBe("A");
    expect(url.searchParams.get("content")).toBe("10.0.0.1");
    expect(url.searchParams.get("ttl")).toBe("3600");
    expect(url.searchParams.get("prio")).toBe("10");
    expect(url.searchParams.get("api_key")).toBeNull();
  });

  test("numeric path parameters are stringified for pods and tickets", async () => {
    const mock = makeFetch([
      jsonResponse({ id: 1 }),
      jsonResponse({ id: 7 }),
      jsonResponse({ ok: 1 }),
    ]);
    const client = new SolarVpsClient({ fetch: mock.fetch });
    await client.getPod(1);
    await client.getTicket(7);
    await client.updateTicket(7, "thanks for the update");

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/pods/1");
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toBe("/tickets/7");
    const third = new URL(mock.calls[2]?.url ?? "");
    expect(third.pathname).toBe("/tickets/7/update");
    expect(third.searchParams.get("contents")).toBe("thanks for the update");
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ ok: true }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listDomains();

    expect(result).toEqual({ ok: true });
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses up to maxRetries then fails", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listPods()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getPod(99)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("returns raw text bodies that are not JSON", async () => {
    const mock = makeFetch([rawResponse("OK")]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.pingPod(1);

    expect(result).toBe("OK");
  });

  test("rejects a missing path parameter before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({ ok: true })]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listDnsRecords("")).rejects.toThrow("Missing path parameter: domain");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects header values containing CRLF sequences", async () => {
    const mock = makeFetch([jsonResponse({ ok: true })]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nb" } });

    await expect(client.listTickets()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("list_domains handler validates empty input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse([{ domain: "example.com" }])]);
    const tool = createMcpTools({ fetch: mock.fetch }).find((entry) => entry.name === "list_domains");
    expect(tool).toBeDefined();
    if (!tool) return;
    expect(tool.inputSchema.safeParse({}).success).toBe(true);

    const result = await tool.handler({});
    expect(result).toEqual([{ domain: "example.com" }]);
    expect(mock.calls.length).toBe(1);
  });

  test("pod_action handler forwards pod id and action", async () => {
    const mock = makeFetch([jsonResponse({ status: "rebooted" })]);
    const scoped = createMcpTools({ fetch: mock.fetch }).find((e) => e.name === "pod_action");
    expect(scoped).toBeDefined();
    if (!scoped) return;

    const result = await scoped.handler({ podId: 3, action: "reboot" });
    expect(result).toEqual({ status: "rebooted" });
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/pods/3/reboot");
  });

  test("add_dns_record schema rejects unknown properties and empty values", () => {
    const tool = findTool("add_dns_record");
    expect(tool).toBeDefined();
    if (!tool) return;
    expect(
      tool.inputSchema.safeParse({
        domain: "example.com",
        name: "www.example.com",
        type: "A",
        content: "10.0.0.1",
        ttl: "300",
        prio: "0",
        unexpected: true,
      }).success
    ).toBe(false);
    expect(
      tool.inputSchema.safeParse({ domain: "", name: "", type: "", content: "", ttl: "", prio: "" }).success
    ).toBe(false);
  });

  test("open_ticket handler posts department, subject and contents", async () => {
    const mock = makeFetch([jsonResponse({ ticketId: 42 })]);
    const scoped = createMcpTools({ fetch: mock.fetch }).find((e) => e.name === "open_ticket");
    expect(scoped).toBeDefined();
    if (!scoped) return;

    const result = await scoped.handler({
      department: "billing",
      subject: "Invoice question",
      contents: "Please resend the invoice.",
    });
    expect(result).toEqual({ ticketId: 42 });
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(mock.calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe("/tickets/billing/add");
    expect(url.searchParams.get("subject")).toBe("Invoice question");
    expect(url.searchParams.get("contents")).toBe("Please resend the invoice.");
  });
});
