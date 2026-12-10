import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SupersimClient,
  createClient,
  pageItems,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : "",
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

const SIM = { sid: "HS00000000000000000000000000000001", status: "active", unique_name: "sim-1" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(31);
    expect(new Set(keys).size).toBe(31);
    expect(keys).toContain("GET /v1/ESimProfiles");
    expect(keys).toContain("POST /v1/ESimProfiles");
    expect(keys).toContain(
      "DELETE /v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks/{Sid}"
    );
    expect(keys).toContain("GET /v1/UsageRecords");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("SupersimClient", () => {
  test("listSim unwraps the page envelope and forwards query filters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ sims: [SIM], meta: { page: 0, page_size: 1, key: "sims" } })
    );
    const client = new SupersimClient({ fetch });
    const page = await client.listSim({ PageSize: 25, Status: "active" });
    expect(pageItems(page, "sims")).toEqual([SIM]);
    expect(page.meta?.page_size).toBe(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://supersim.twilio.com");
    expect(url.pathname).toBe("/v1/Sims");
    expect(url.searchParams.get("PageSize")).toBe("25");
    expect(url.searchParams.get("Status")).toBe("active");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createIpCommand posts a form-encoded body with required fields", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ sid: "HG00000000000000000000000000000001" }, 201)
    );
    const client = createClient({ fetch });
    const command = await client.createIpCommand({ Sim: "HS1", Payload: "hello", DevicePort: 9000 });
    expect(command.sid).toBe("HG00000000000000000000000000000001");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    const body = new URLSearchParams(calls[0]?.body ?? "");
    expect(body.get("Sim")).toBe("HS1");
    expect(body.get("Payload")).toBe("hello");
    expect(body.get("DevicePort")).toBe("9000");
  });

  test("sends HTTP Basic credentials and resolves path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ sid: "HP00000000000000000000000000000001" }));
    const client = new SupersimClient({ fetch, accountSid: "AC123", authToken: "secret" });
    await client.fetchEsimProfile("HP00000000000000000000000000000001");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/ESimProfiles/HP00000000000000000000000000000001");
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("AC123:secret")}`);
  });

  test("deleteNetworkAccessProfileNetwork resolves 204 No Content to undefined", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new SupersimClient({ fetch });
    await expect(client.deleteNetworkAccessProfileNetwork("HA1", "HW1")).resolves.toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.pathname).toBe("/v1/NetworkAccessProfiles/HA1/Networks/HW1");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ fleets: [] })
    );
    const client = new SupersimClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listFleet()).resolves.toEqual({ fleets: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new SupersimClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listNetwork().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad credentials" }, 401));
    const client = new SupersimClient({ fetch, maxRetries: 3 });
    await expect(client.listUsageRecord()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new SupersimClient({ fetch, maxRetries: 0 });
    await expect(client.listSettingsUpdate()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal and cross-origin base URLs", () => {
    const client = new SupersimClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/Sims")).toThrow("Unsupported protocol");
    const https = new SupersimClient();
    expect(() => https.buildUrl("/v1/Sims/{Sid}", { Sid: "../admin" })).toThrow(
      "Invalid path parameter Sid"
    );
    expect(() => https.buildUrl("/v1/Sims/{Sid}")).toThrow("Missing path parameter: Sid");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new SupersimClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listSim({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_sim handler executes the SDK call and serializes the result", async () => {
    const { fetch } = mockFetch(() => json({ sims: [SIM] }));
    const tools = createMcpTools(new SupersimClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_sim");
    if (!tool) {
      throw new Error("list_sim tool missing");
    }
    const result = await tool.handler({ PageSize: 1 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "")).toEqual({ sims: [SIM] });
  });

  test("create_sim validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad iccid" }, 400));
    const server = createMcpServer(new SupersimClient({ fetch }));
    const invalid = await server.callTool("create_sim", { Iccid: "1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_sim", { Iccid: "1", RegistrationCode: "2" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result while listTools reports every tool", async () => {
    const server = createMcpServer(new SupersimClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
