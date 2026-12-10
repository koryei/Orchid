import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ContainerThreatDetectionSettings,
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

function firstText(result: { content: readonly { text: string }[] }): string {
  return result.content[0]?.text ?? "";
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v1beta2/{name}",
      "PATCH /v1beta2/{name}",
      "GET /v1beta2/{name}:calculate",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getContainerThreatDetectionSettings encodes the resource name and sends auth", async () => {
    const payload: ContainerThreatDetectionSettings = {
      name: "projects/1/containerThreatDetectionSettings",
      serviceEnablementState: "ENABLED",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, token: "oauth-token" });
    const result = await client.getContainerThreatDetectionSettings({
      name: "projects/1/containerThreatDetectionSettings",
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://securitycenter.googleapis.com/v1beta2/projects/1/containerThreatDetectionSettings"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer oauth-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("updateContainerThreatDetectionSettings sends a PATCH body and updateMask", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/1/containerThreatDetectionSettings" }));
    const client = createClient({ fetch, apiKey: "client-key" });
    await client.updateContainerThreatDetectionSettings({
      name: "projects/1/containerThreatDetectionSettings",
      updateMask: "serviceEnablementState",
      body: { serviceEnablementState: "DISABLED" },
    });
    expect(calls[0]?.method).toBe("PATCH");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta2/projects/1/containerThreatDetectionSettings");
    expect(url.searchParams.get("updateMask")).toBe("serviceEnablementState");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ serviceEnablementState: "DISABLED" });
  });

  test("calculateWebSecurityScannerSettings targets the :calculate verb suffix", async () => {
    const { fetch, calls } = mockFetch(() => json({ serviceEnablementState: "INHERITED" }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const result = await client.calculateWebSecurityScannerSettings({
      name: "organizations/42/webSecurityScannerSettings",
      prettyPrint: true,
      alt: "json",
    });
    expect(result.serviceEnablementState).toBe("INHERITED");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1beta2/organizations/42/webSecurityScannerSettings:calculate");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("alt")).toBe("json");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ name: "ok" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getContainerThreatDetectionSettings({ name: "projects/1/x" })).resolves.toEqual({
      name: "ok",
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .calculateWebSecurityScannerSettings({ name: "projects/1/webSecurityScannerSettings" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad key" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getContainerThreatDetectionSettings({ name: "projects/1/x" })).rejects.toThrow(
      "HTTP 401"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getContainerThreatDetectionSettings({ name: "projects/1/x" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1beta2/x")).toThrow("Unsupported protocol");
  });

  test("rejects header values containing CRLF", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    await expect(client.getContainerThreatDetectionSettings({ name: "projects/1/x" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getContainerThreatDetectionSettings({ name: "projects/1/x" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /v1beta2/{name}",
      "PATCH /v1beta2/{name}",
      "GET /v1beta2/{name}:calculate",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_container_threat_detection_settings handler executes the SDK call", async () => {
    const payload = { name: "projects/1/x", serviceEnablementState: "ENABLED" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_container_threat_detection_settings");
    if (!tool) {
      throw new Error("get_container_threat_detection_settings tool missing");
    }
    const result = await tool.handler({ name: "projects/1/x" });
    expect(result.isError).toBeUndefined();
    expect(firstText(result)).toBe(JSON.stringify(payload));
    expect(calls).toHaveLength(1);
  });

  test("update handler validates input and forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/1/x" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("update_container_threat_detection_settings", { name: "" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("update_container_threat_detection_settings", {
      name: "projects/1/x",
      updateMask: "serviceEnablementState",
      body: { serviceEnablementState: "DISABLED" },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ serviceEnablementState: "DISABLED" });
  });

  test("handlers report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "forbidden" } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("calculate_web_security_scanner_settings", {
      name: "projects/1/webSecurityScannerSettings",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});

describe("Path hardening", () => {
  test("rejects traversal segments in resource names", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.getContainerThreatDetectionSettings({ name: "projects/../../secrets" })
    ).rejects.toThrow("Invalid path segment");
    expect(calls).toHaveLength(0);
  });

  test("percent-encodes characters that could break out of the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "ok" }));
    const client = new OrchidClient({ fetch });
    await client.getContainerThreatDetectionSettings({ name: "projects/1/a b?c#d" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta2/projects/1/a%20b%3Fc%23d");
    expect(url.search).toBe("");
    expect(url.hash).toBe("");
  });
});
