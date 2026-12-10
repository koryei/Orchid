import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  expandPath,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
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

const ENTERPRISE = "enterprises/LC0123456";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys.length).toBe(17);
    expect(new Set(keys).size).toBe(17);
    expect(keys).toContain("GET /v1/enterprises");
    expect(keys).toContain("POST /v1/{name}:issueCommand");
    expect(keys).toContain("POST /v1/{parent}/webTokens");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("enterprisesList hits the enterprises collection with query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ enterprises: [{ name: ENTERPRISE }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.enterprisesList({ projectId: "proj-1", view: "BASIC", pageSize: 5 });
    expect(result.enterprises?.[0]?.name).toBe(ENTERPRISE);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://androidmanagement.googleapis.com");
    expect(url.pathname).toBe("/v1/enterprises");
    expect(url.searchParams.get("projectId")).toBe("proj-1");
    expect(url.searchParams.get("view")).toBe("BASIC");
    expect(url.searchParams.get("pageSize")).toBe("5");
  });

  test("enterprisesCreate sends a JSON body and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: ENTERPRISE, enterpriseDisplayName: "Acme" }));
    const client = createClient({ fetch, accessToken: "secret-token" });
    const created = await client.enterprisesCreate(
      { enterpriseDisplayName: "Acme" },
      { agreementAccepted: true, projectId: "proj-1" }
    );
    expect(created.enterpriseDisplayName).toBe("Acme");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ enterpriseDisplayName: "Acme" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("agreementAccepted")).toBe("true");
    expect(url.searchParams.get("projectId")).toBe("proj-1");
  });

  test("policiesList expands the parent path parameter and paginates", async () => {
    const { fetch, calls } = mockFetch(() => json({ policies: [{ name: `${ENTERPRISE}/policies/default` }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.policiesList(ENTERPRISE, { pageToken: "next" });
    expect(result.policies).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/enterprises/LC0123456/policies");
    expect(url.searchParams.get("pageToken")).toBe("next");
  });

  test("devicesIssueCommand posts a command and returns an operation", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/abc", done: false }));
    const client = new OrchidClient({ fetch });
    const operation = await client.devicesIssueCommand(`${ENTERPRISE}/devices/dev1`, { type: "LOCK" });
    expect(operation.name).toBe("operations/abc");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/enterprises/LC0123456/devices/dev1:issueCommand");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ type: "LOCK" });
  });

  test("webAppsDelete encodes array query params and uses the DELETE verb", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.webAppsDelete(`${ENTERPRISE}/webApps/com.example.app`, {
      wipeDataFlags: ["PRESERVE_RESET_PROTECTION_DATA", "WIPE_EXTERNAL_STORAGE"],
    });
    expect(calls[0]?.method).toBe("DELETE");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/enterprises/LC0123456/webApps/com.example.app");
    expect(url.searchParams.getAll("wipeDataFlags")).toEqual([
      "PRESERVE_RESET_PROTECTION_DATA",
      "WIPE_EXTERNAL_STORAGE",
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "quota" } }, 429, { "Retry-After": "0" }) : json({ devices: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.devicesList(ENTERPRISE)).resolves.toEqual({ devices: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.webAppsList(ENTERPRISE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad token" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.migrationTokensList(ENTERPRISE)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.enrollmentTokensList(ENTERPRISE)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.webAppsList(ENTERPRISE, {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin traversal", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/enterprises")).toThrow("Unsupported protocol");
    expect(() => expandPath("/v1/{name}", { name: "../../etc/passwd" })).toThrow("Unsafe path parameter");
    expect(() => expandPath("/v1/{name}", {})).toThrow("Missing required path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys.length).toBe(17);
    expect(new Set(keys).size).toBe(17);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
    }
  });

  test("policies_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ policies: [{ name: `${ENTERPRISE}/policies/default` }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policies_list");
    if (!tool) {
      throw new Error("policies_list tool missing");
    }
    const result = await tool.handler({ parent: ENTERPRISE });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      policies: [{ name: `${ENTERPRISE}/policies/default` }],
    });
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad token" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("web_apps_list", { parent: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("web_apps_list", { parent: ENTERPRISE });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(17);
  });
});
