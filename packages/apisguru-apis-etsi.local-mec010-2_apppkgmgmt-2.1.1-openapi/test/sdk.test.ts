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

const samplePkg = {
  id: "pkg-1",
  appDId: "appd-1",
  appName: "example",
  appSoftwareVersion: "1.0.0",
  appDVersion: "1.0.0",
  checksum: { algorithm: "SHA-256", hash: "abc" },
  onboardingState: "ONBOARDED" as const,
  operationalState: "ENABLED" as const,
  usageState: "NOT_IN_USE" as const,
  _links: {
    self: { href: "http://etsi.local/app_packages/pkg-1" },
    appD: { href: "http://etsi.local/app_packages/pkg-1/appd" },
    appPkgContent: { href: "http://etsi.local/app_packages/pkg-1/package_content" },
  },
};

describe("SDK endpoint manifest", () => {
  test("covers all 16 OpenAPI operations exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(16);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(16);
    expect(keys).toContain("POST /user_defined_notification");
    expect(keys).toContain("PUT /onboarded_app_packages/{appDId}/package_content");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAppPackages forwards filter query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([samplePkg]));
    const client = new OrchidClient({ fetch });
    const result = await client.listAppPackages({ filter: "appName=example", fields: "appDId" });
    expect(result).toEqual([samplePkg]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/app_packages");
    expect(url.searchParams.get("filter")).toBe("appName=example");
    expect(url.searchParams.get("fields")).toBe("appDId");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createAppPackage posts the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json([samplePkg], 201));
    const client = createClient({ fetch });
    await client.createAppPackage({
      appPkgName: "example",
      appPkgVersion: "1.0.0",
      appPkgPath: "http://etsi.local/pkgs/example.zip",
      checksum: { algorithm: "SHA-256", hash: "abc" },
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    const body = JSON.parse(calls[0]?.body ?? "{}");
    expect(body.appPkgName).toBe("example");
  });

  test("getAppPackage interpolates the path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePkg));
    const client = new OrchidClient({ fetch });
    const pkg = await client.getAppPackage("pkg-1");
    expect(pkg.id).toBe("pkg-1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/app_packages/pkg-1");
  });

  test("updateAppPackage sends a PATCH with the operational state", async () => {
    const { fetch, calls } = mockFetch(() => json({ operationState: "DISABLED" }));
    const client = new OrchidClient({ fetch });
    const out = await client.updateAppPackage("pkg-1", { operationState: "DISABLED" });
    expect(out.operationState).toBe("DISABLED");
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ operationState: "DISABLED" });
  });

  test("deleteAppPackage resolves on 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteAppPackage("pkg-1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/app_packages/pkg-1");
  });

  test("uploadPackageContent sends zip bytes to package_content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await expect(client.uploadPackageContent("pkg-1", "zip-bytes")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/zip");
    expect(calls[0]?.body).toBe("zip-bytes");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/app_packages/pkg-1/package_content");
  });

  test("getPackageContentByAppD returns raw non-JSON payloads", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response("PK-archive", { status: 200, headers: { "Content-Type": "application/zip" } })
    );
    const client = new OrchidClient({ fetch });
    const content = await client.getPackageContentByAppD("appd-1");
    expect(content).toBe("PK-archive");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/onboarded_app_packages/appd-1/package_content");
  });

  test("getAppDescriptor merges filter params into the query string", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response("appd-body", { status: 200, headers: { "Content-Type": "text/plain" } })
    );
    const client = new OrchidClient({ fetch });
    const body = await client.getAppDescriptor("pkg-1", { all_fields: "true" });
    expect(body).toBe("appd-body");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/app_packages/pkg-1/appd");
    expect(url.searchParams.get("all_fields")).toBe("true");
  });

  test("createSubscription posts to /subscriptions", async () => {
    const info = {
      id: "sub-1",
      subscriptionType: "AppPackageOnBoarding" as const,
      callbackUri: "http://consumer.local/cb",
      _links: { self: { href: "http://etsi.local/subscriptions/sub-1" } },
    };
    const { fetch, calls } = mockFetch(() => json(info, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createSubscription({
      callbackUri: "http://consumer.local/cb",
      subsctiptionType: "AppPackageOnBoarding",
    });
    expect(created.id).toBe("sub-1");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/subscriptions");
  });

  test("deleteSubscription hits the individual subscription path", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.deleteSubscription("sub-1");
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/subscriptions/sub-1");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ title: "slow down" }, 429, { "Retry-After": "0" }) : json([samplePkg])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAppPackages()).resolves.toEqual([samplePkg]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ title: "unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAppPackages().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ title: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ title: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listAppPackages()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(
      () => new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listAppPackages()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listAppPackages({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/app_packages")).toThrow("Unsupported protocol");
    const safe = new OrchidClient({ baseUrl: "http://etsi.local" });
    expect(() => safe.buildUrl("/app_packages/{appPkgId}")).toThrow("Missing path parameter");
    expect(() => safe.buildUrl("/app_packages/{appPkgId}", { appPkgId: "../etc" })).toThrow(
      "Invalid path parameter"
    );
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.listAppPackages()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(16);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(16);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_app_packages handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json([samplePkg]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_app_packages");
    if (!tool) {
      throw new Error("list_app_packages tool missing");
    }
    const result = await tool.handler({ filter: "appName=example" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "[]")).toEqual([samplePkg]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("filter")).toBe("appName=example");
  });

  test("delete_app_package handler reports success text for 204", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("delete_app_package", { appPkgId: "pkg-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ title: "bad request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_app_package", { appPkgId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_app_package", { appPkgId: "pkg-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(16);
  });
});
