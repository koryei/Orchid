import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const SPEC_PATH = join(
  import.meta.dir,
  "..",
  "..",
  "..",
  "specs",
  "valid",
  "apisguru-apis-googleapis.com-osconfig-v1-openapi.json"
);

function specEndpoints(): string[] {
  const doc = JSON.parse(readFileSync(SPEC_PATH, "utf8")) as {
    paths: Record<string, Record<string, unknown>>;
  };
  const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
  const out: string[] = [];
  for (const [path, ops] of Object.entries(doc.paths)) {
    for (const method of methods) {
      if (ops[method] && typeof ops[method] === "object") {
        out.push(`${method.toUpperCase()} ${path}`);
      }
    }
  }
  return out;
}

describe("SDK endpoint manifest", () => {
  test("covers 100% of the OpenAPI operations", () => {
    const expected = specEndpoints();
    const actual = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(actual).toEqual(expected);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("patchJobsGet hits GET /v1/{name} with the view query and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p/patchJobs/j" }));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.patchJobsGet({
      name: "projects/p/patchJobs/j",
      view: "FULL",
      prettyPrint: true,
    });
    expect(result).toEqual({ name: "projects/p/patchJobs/j" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://osconfig.googleapis.com");
    expect(url.pathname).toBe("/v1/projects/p/patchJobs/j");
    expect(url.searchParams.get("view")).toBe("FULL");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("patchDeploymentsCreate posts a JSON body with the deployment id", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p/patchDeployments/d" }));
    const client = createClient({ fetch, apiKey: "key-1" });
    await client.patchDeploymentsCreate({
      parent: "projects/p",
      patchDeploymentId: "d",
      body: { name: "projects/p/patchDeployments/d" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/p/patchDeployments");
    expect(url.searchParams.get("patchDeploymentId")).toBe("d");
    expect(url.searchParams.get("key")).toBe("key-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "projects/p/patchDeployments/d" });
  });

  test("patchDeploymentsDelete uses DELETE with no body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.patchDeploymentsDelete({ name: "projects/p/patchDeployments/d" });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/p/patchDeployments/d");
  });

  test("inventoriesList forwards filter, view and pagination", async () => {
    const { fetch, calls } = mockFetch(() => json({ inventories: [] }));
    const client = new OrchidClient({ fetch });
    await client.inventoriesList({
      parent: "projects/p/locations/us-central1-a/instances/-",
      filter: "osInfo.hostname=vm",
      view: "BASIC",
      pageSize: 10,
      pageToken: "next",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/p/locations/us-central1-a/instances/-/inventories");
    expect(url.searchParams.get("filter")).toBe("osInfo.hostname=vm");
    expect(url.searchParams.get("view")).toBe("BASIC");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("next");
  });

  test("patchJobsExecute posts to the custom :execute verb", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p/patchJobs/j" }));
    const client = new OrchidClient({ fetch });
    await client.patchJobsExecute({
      parent: "projects/p",
      body: { instanceFilter: { all: true } },
    });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/p/patchJobs:execute");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ instanceFilter: { all: true } });
  });

  test("encodes path parameters and keeps resource slashes", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/" });
    await client.patchJobsCancel({ name: "projects/my project/patchJobs/a b" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v1/projects/my%20project/patchJobs/a%20b:cancel");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.patchJobsList({ parent: "projects/p" })).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.patchJobsList({ parent: "projects/p" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "denied" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.vulnerabilityReportsList({ parent: "projects/p" })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.patchJobsList({ parent: "projects/p" })).rejects.toThrow(
      "Malformed JSON response"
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
      client.patchJobsList({ parent: "projects/p" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/{parent}/patchJobs", { parent: "projects/p" })).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection and path traversal", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.patchJobsList({ parent: "projects/p" })).rejects.toThrow("CRLF");
    const clean = new OrchidClient({ fetch });
    expect(() => clean.buildUrl("/v1/{name}", { name: "../../etc/passwd" })).toThrow(
      "Illegal path parameter value"
    );
  });

  test("requires every path parameter", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/v1/{name}:pause", {})).toThrow("Missing required path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const expected = specEndpoints();
    const actual = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(actual).toEqual(expected);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("patch_jobs_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p/patchJobs/j" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "patch_jobs_get");
    if (!tool) {
      throw new Error("patch_jobs_get tool missing");
    }
    const result = await tool.handler({ name: "projects/p/patchJobs/j" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"name":"projects/p/patchJobs/j"}');
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/p/patchJobs/j");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "denied" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("patch_deployments_list", { parent: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("patch_deployments_list", { parent: "projects/p" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools matches the catalogue", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
    expect(server.tools).toHaveLength(specEndpoints().length);
  });
});
