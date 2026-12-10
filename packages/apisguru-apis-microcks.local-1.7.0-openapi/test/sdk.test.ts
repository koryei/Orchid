import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Service,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | undefined;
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
      body: init?.body ?? undefined,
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

const BASE = "http://microcks.local/api";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(44);
    expect(new Set(keys).size).toBe(44);
    expect(keys).toContain("POST /artifact/upload");
    expect(keys).toContain("GET /metrics/invocations/{serviceName}/{serviceVersion}");
    expect(keys).toContain("POST /tests/{id}/testCaseResult");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getImportJobs sends paging query params and decodes JSON", async () => {
    const jobs = [{ name: "github", repositoryUrl: "https://example.test/repo" }];
    const { fetch, calls } = mockFetch(() => json(jobs));
    const client = new OrchidClient({ fetch });
    await expect(client.getImportJobs({ page: 1, size: 10, name: "git" })).resolves.toEqual(jobs as never);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/jobs");
    expect(url.searchParams.get("page")).toBe("1");
    expect(url.searchParams.get("size")).toBe("10");
    expect(url.searchParams.get("name")).toBe("git");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createImportJob posts the JSON body with a JSON content type", async () => {
    const job = { name: "local", repositoryUrl: "https://example.test/repo" };
    const { fetch, calls } = mockFetch(() => json({ ...job, id: "abc" }, 201));
    const client = createClient({ fetch });
    const created = await client.createImportJob(job);
    expect(created.id).toBe("abc");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(job));
  });

  test("path parameters are interpolated and URL-encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "1" }));
    const client = new OrchidClient({ fetch });
    await client.getTestResult("result/1");
    expect(calls[0]?.url).toBe(`${BASE}/tests/result%2F1`);
    expect(calls[0]?.method).toBe("GET");
  });

  test("getService forwards the optional messages flag", async () => {
    const service: Service = { name: "Pastry API", version: "1.0.0", type: "REST" };
    const { fetch, calls } = mockFetch(() => json(service));
    const client = new OrchidClient({ fetch });
    await expect(client.getService("svc-1", true)).resolves.toEqual(service);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/services/svc-1");
    expect(url.searchParams.get("messages")).toBe("true");
  });

  test("exportSnapshot repeats the serviceIds query parameter", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response("snapshot", { status: 200, headers: { "Content-Type": "text/plain" } })
    );
    const client = new OrchidClient({ fetch });
    await expect(client.exportSnapshot(["a", "b"])).resolves.toBe("snapshot");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.getAll("serviceIds")).toEqual(["a", "b"]);
  });

  test("uploadArtifact sends multipart form data with mainArtifact", async () => {
    const { fetch, calls } = mockFetch(() => new Response("Imported", { status: 201 }));
    const client = new OrchidClient({ fetch });
    const file = new Blob([JSON.stringify({ openapi: "3.0.2" })], { type: "application/json" });
    await expect(client.uploadArtifact(file, true, "spec.json")).resolves.toBe("Imported");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("mainArtifact")).toBe("true");
    expect(calls[0]?.body instanceof FormData).toBe(true);
    const form = calls[0]?.body as FormData;
    expect(form.get("file") instanceof Blob).toBe(true);
  });

  test("204 responses resolve to undefined", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteService("svc-1")).resolves.toBeUndefined();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ counter: 2 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getServicesCounter()).resolves.toEqual({ counter: 2 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getServices().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getSecret("missing")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(
      () => new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getServicesLabels()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<globalThis.Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getKeycloakConfig({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs and CRLF header injection", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/services")).toThrow("Unsupported protocol");
    const injected = new OrchidClient({ fetch: mockFetch(() => json([])).fetch, headers: { "X-Test": "a\r\nb" } });
    return expect(injected.getSecrets()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(44);
    expect(new Set(keys).size).toBe(44);
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(typeof entry.handler).toBe("function");
      expect(entry.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_services handler executes the SDK call", async () => {
    const payload = { name: "Pastry API", version: "1.0.0", type: "REST" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const entry = tools.find((candidate) => candidate.name === "get_services");
    if (!entry) {
      throw new Error("get_services tool missing");
    }
    const result = await entry.handler({ page: 0, size: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("size")).toBe("5");
  });

  test("search_services handler forwards the query map", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("search_services", {
      queryMap: { name: "Pastry", "labels.domain": "bakery" },
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("name")).toBe("Pastry");
    expect(url.searchParams.get("labels.domain")).toBe("bakery");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad secret" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_secret", { id: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_secret", { id: "s-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result and listTools reports every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(44);
  });
});
