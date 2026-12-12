import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { PROJECT, PROJECT_RESOURCE, RESOURCE_GROUP, SUB_ID } from "./fixtures";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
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

const PROJECT_PARAMS = { resourceGroupName: RESOURCE_GROUP, projectName: PROJECT } as const;

describe("generic dispatch", () => {
  test("call(operationId) reaches the same endpoint as the generated method", async () => {
    const { fetch, calls } = mockFetch(() => json(PROJECT_RESOURCE));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const viaCall = await client.call("Projects_Get", PROJECT_PARAMS);
    const viaMethod = await client.getProject(PROJECT_PARAMS);
    expect(viaCall).toEqual(PROJECT_RESOURCE);
    expect(viaMethod).toEqual(PROJECT_RESOURCE);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${calls[0]?.url.pathname}`,
      `GET ${calls[0]?.url.pathname}`,
    ]);
  });

  test("call rejects an unknown operationId without issuing a request", async () => {
    const { fetch, calls } = mockFetch(() => json(PROJECT_RESOURCE));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await expect(client.call("Projects_DoesNotExist")).rejects.toThrow("Unknown operation");
    expect(calls).toHaveLength(0);
  });

  test("createClient returns a working client with default options", () => {
    const client = createClient();
    expect(client.baseUrl).toBe("https://management.azure.com");
    expect(client.subscriptionId).toBe("");
    expect(typeof client.listMachines).toBe("function");
  });
});

describe("request options", () => {
  test("per-call apiVersion overrides the client default", async () => {
    const { fetch, calls } = mockFetch(() => json(PROJECT_RESOURCE));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.getProject(PROJECT_PARAMS, { apiVersion: "2020-05-01-preview" });
    await client.getProject(PROJECT_PARAMS);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2020-05-01-preview");
    expect(calls[1]?.url.searchParams.get("api-version")).toBe("2019-10-01");
  });

  test("custom headers are merged and empty query values are skipped", async () => {
    const { fetch, calls } = mockFetch(() => json(PROJECT_RESOURCE));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      headers: { "X-Trace": "abc" },
      accessToken: "token-1",
    });
    const url = client.buildUrl("/operations", {}, { "api-version": "2019-10-01", skipped: "", empty: undefined });
    expect(url.searchParams.get("api-version")).toBe("2019-10-01");
    expect(url.searchParams.has("skipped")).toBe(false);
    expect(url.searchParams.has("empty")).toBe(false);
    await client.getProject(PROJECT_PARAMS);
    expect(calls[0]?.headers.get("X-Trace")).toBe("abc");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
  });

  test("a hanging request is aborted by the per-attempt timeout", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timed out")));
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, timeoutMs: 5, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("timed out");
  });

  test("a pre-aborted signal short-circuits before the first attempt", async () => {
    const { fetch, calls } = mockFetch(() => json(PROJECT_RESOURCE));
    const controller = new AbortController();
    controller.abort();
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await expect(client.listOperations({ signal: controller.signal })).rejects.toThrow("Request aborted");
    expect(calls).toHaveLength(0);
  });
});

describe("error handling", () => {
  test("a non-JSON error body is kept as redacted text on the ApiError", async () => {
    const { fetch } = mockFetch(() => new Response("Bearer leaked-token-value", { status: 401 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
      expect(error.body).toBe("[REDACTED]");
      expect(error.message).toContain("HTTP 401");
    }
  });

  test("an empty 200 body resolves to undefined", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await expect(client.deleteProject(PROJECT_PARAMS)).resolves.toBeUndefined();
  });

  test("retries a network failure and then succeeds", async () => {
    let attempt = 0;
    const fetchImpl: FetchLike = async () => {
      attempt += 1;
      if (attempt === 1) {
        throw new Error("socket hang up");
      }
      return json(PROJECT_RESOURCE);
    };
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.getProject(PROJECT_PARAMS)).resolves.toEqual(PROJECT_RESOURCE);
    expect(attempt).toBe(2);
  });
});

describe("MCP tool catalogue", () => {
  test("every tool name is unique and every schema is strict", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const tool of MCP_TOOLS) {
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      if (tool.path.includes("{")) {
        expect(tool.inputSchema.safeParse({}).success).toBe(false);
      }
    }
  });

  test("body tools require their body field and reject unknown fields", () => {
    const createProject = MCP_TOOLS.find((tool) => tool.name === "projects_create");
    if (!createProject) {
      throw new Error("projects_create tool missing");
    }
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, projectName: PROJECT };
    expect(createProject.inputSchema.safeParse(base).success).toBe(false);
    expect(createProject.inputSchema.safeParse({ ...base, project: { location: "westeurope" } }).success).toBe(true);
    expect(createProject.inputSchema.safeParse({ ...base, project: { unknownField: 1 } }).success).toBe(false);
  });

  test("a handler failure is reported as an error result, not a thrown error", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Conflict" } }, 409));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const result = await server.callTool("projects_delete", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      projectName: PROJECT,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("409:")).toBe(true);
  });
});
