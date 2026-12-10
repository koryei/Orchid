import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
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

const issue = {
  IssueTitle: "Leaking tap",
  IssueNotes: "Kitchen tap drips constantly",
  IssuePriority: "High" as const,
  PropertyPostcode: "SW1A 1AA",
  TenantForename: "Ada",
  TenantSurname: "Lovelace",
  TenantPresenceRequested: true,
  Documents: [{ MimeType: "image/png", URL: "https://cdn.example.test/photo.png" }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /v3/maintenance/{shortName}/maintenance/{branchID}/createmaintenancejob",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("createMaintenanceJob posts JSON to the templated path", async () => {
    const { fetch, calls } = mockFetch(() => json({ JobID: 42 }));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const result = await client.createMaintenanceJob({
      shortName: "acme",
      branchID: "12",
      issue,
    });

    expect(result).toEqual({ JobID: 42 });
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(
      "https://live-api.letmc.com/v3/maintenance/acme/maintenance/12/createmaintenancejob"
    );
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.headers.get("ApiKey")).toBe("secret-key");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(issue);
  });

  test("createMaintenanceJob defaults an empty response body to an object", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const client = createClient({ fetch });
    await expect(
      client.createMaintenanceJob({ shortName: "acme", branchID: "7", issue: {} })
    ).resolves.toEqual({});
  });

  test("path parameters are URL-encoded and validated", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.createMaintenanceJob({ shortName: "a b/c", branchID: "1", issue: {} });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v3/maintenance/a%20b%2Fc/maintenance/1/createmaintenancejob");
    expect(() =>
      client.buildUrl("/v3/maintenance/{shortName}/maintenance/{branchID}/createmaintenancejob", {
        shortName: "acme",
      })
    ).toThrow("Missing path parameter: branchID");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ JobID: 1 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.createMaintenanceJob({ shortName: "acme", branchID: "3", issue })
    ).resolves.toEqual({ JobID: 1 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .createMaintenanceJob({ shortName: "acme", branchID: "3", issue })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.createMaintenanceJob({ shortName: "acme", branchID: "3", issue })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.createMaintenanceJob({ shortName: "acme", branchID: "3", issue })
    ).rejects.toThrow("Malformed JSON response");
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
      client.createMaintenanceJob(
        { shortName: "acme", branchID: "3", issue },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v3/maintenance")
    ).toThrow("Unsupported protocol");
  });

  test("blocks CRLF header injection", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({
      fetch,
      headers: { "X-Trace": "abc\r\nX-Injected: 1" },
      maxRetries: 0,
    });
    await expect(
      client.createMaintenanceJob({ shortName: "acme", branchID: "3", issue })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
  });

  test("blocks path traversal in path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(
      client.createMaintenanceJob({ shortName: "../../etc", branchID: "1", issue: {} })
    ).rejects.toThrow("Invalid path parameter (traversal blocked): shortName");
    await expect(
      client.createMaintenanceJob({ shortName: "acme", branchID: "..", issue: {} })
    ).rejects.toThrow("Invalid path parameter (traversal blocked): branchID");
    await expect(
      client.createMaintenanceJob({ shortName: "", branchID: "1", issue: {} })
    ).rejects.toThrow("Empty path parameter: shortName");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "POST /v3/maintenance/{shortName}/maintenance/{branchID}/createmaintenancejob",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("create_maintenance_job handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ JobID: 99 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "create_maintenance_job");
    if (!tool) {
      throw new Error("create_maintenance_job tool missing");
    }
    const result = await tool.handler({ shortName: "acme", branchID: "5", issue });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"JobID":99}');
    expect(calls).toHaveLength(1);
  });

  test("create_maintenance_job validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));

    const invalid = await server.callTool("create_maintenance_job", {
      shortName: "",
      branchID: "1",
      issue,
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);

    const badPriority = await server.callTool("create_maintenance_job", {
      shortName: "acme",
      branchID: "1",
      issue: { IssuePriority: "Urgent" },
    });
    expect(badPriority.isError).toBe(true);
    expect(calls).toHaveLength(0);

    const failure = await server.callTool("create_maintenance_job", {
      shortName: "acme",
      branchID: "1",
      issue,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.listTools()[0]?.name).toBe("create_maintenance_job");
  });
});
