import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

const HASH = "af88b1aaac0b222df8539f3ae1479b5c8eaeae41f1776b5dd2fa805cb33a1175";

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
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual([
      "POST /device/detect",
      "GET /firmware/{firmware_hash}/accounts",
      "GET /firmware/{firmware_hash}/config-issues",
      "GET /firmware/{firmware_hash}/expired-certs",
      "GET /firmware/{firmware_hash}/private-keys",
      "GET /firmware/{firmware_hash}/risk",
      "GET /firmware/{firmware_hash}/weak-certs",
      "GET /firmware/{firmware_hash}/weak-keys",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("detectDevice posts the feature payload as JSON with the API key header", async () => {
    const info = { manufacturer: "AXIS", model_name: "P3346", device_type: "IP camera" };
    const { fetch, calls } = mockFetch(() => json(info));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const result = await client.detectDevice({ ftp_banner: "AXIS P3346 ready." });
    expect(result).toEqual(info);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    if (!call) {
      throw new Error("no request recorded");
    }
    expect(call.method).toBe("POST");
    expect(call.url).toBe("https://iotvas-api.firmalyzer.com/api/v1/device/detect");
    expect(call.headers.get("x-api-key")).toBe("secret-key");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ ftp_banner: "AXIS P3346 ready." });
  });

  test("getRisk interpolates and encodes the firmware hash path parameter", async () => {
    const risk = {
      risk_summary: {
        client_tools_risk: "High",
        crypto_risk: "Medium",
        kernel_risk: "Low",
        net_services_risk: "Critical",
      },
      vulnerable_components: [
        {
          category: "Web Server",
          cvss_max: 9.8,
          name: "busybox",
          version: "1.2.3",
          vulnerabilities: [{ cve_id: "CVE-2021-0001", cvss: 9.8 }],
        },
      ],
    };
    const { fetch, calls } = mockFetch(() => json(risk));
    const client = createClient({ fetch });
    const result = await client.getRisk(HASH);
    expect(result).toEqual(risk);
    expect(calls[0]?.url).toBe(
      `https://iotvas-api.firmalyzer.com/api/v1/firmware/${HASH}/risk`
    );
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("every firmware accessor hits its own path", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.getAccounts(HASH);
    await client.getConfigIssues(HASH);
    await client.getExpiredCerts(HASH);
    await client.getPrivateKeys(HASH);
    await client.getWeakCerts(HASH);
    await client.getWeakKeys(HASH);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `/api/v1/firmware/${HASH}/accounts`,
      `/api/v1/firmware/${HASH}/config-issues`,
      `/api/v1/firmware/${HASH}/expired-certs`,
      `/api/v1/firmware/${HASH}/private-keys`,
      `/api/v1/firmware/${HASH}/weak-certs`,
      `/api/v1/firmware/${HASH}/weak-keys`,
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ detail: "slow down" }, 429, { "Retry-After": "0" }) : json([])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getAccounts(HASH)).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getWeakKeys(HASH).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ detail: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 422 validation errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: [{ msg: "bad" }] }, 422));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getPrivateKeys("not-a-hash")).rejects.toThrow("HTTP 422");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getExpiredCerts(HASH)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getAccounts(HASH, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects missing path params and non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/firmware/{firmware_hash}/risk")).toThrow(
      "Missing path parameter: firmware_hash"
    );
    expect(() => client.buildUrl("/firmware/{firmware_hash}/risk", { firmware_hash: HASH })).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const detect = MCP_TOOLS.find((tool) => tool.name === "detect_device");
    expect(detect?.inputSchema.safeParse({}).success).toBe(true);
  });

  test("detect_device handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ manufacturer: "Firmalyzer" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "detect_device");
    if (!tool) {
      throw new Error("detect_device tool missing");
    }
    const result = await tool.handler({ hostname: "camera.local" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"manufacturer":"Firmalyzer"}');
    expect(calls[0]?.method).toBe("POST");
  });

  test("get_risk handler validates the firmware hash and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ detail: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_risk", { firmware_hash: "zzzz" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_risk", { firmware_hash: HASH });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
