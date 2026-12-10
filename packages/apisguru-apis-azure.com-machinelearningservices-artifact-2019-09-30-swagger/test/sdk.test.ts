import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Artifact,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

const scope = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "rg-orchid",
  workspaceName: "ws-orchid",
};

const containerScope = { ...scope, origin: "ExperimentRun", container: "model" };

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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
    expect(SDK_ENDPOINTS).toHaveLength(18);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(18);
    expect(keys).toContain(
      "POST /artifact/v2.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/artifacts/metadata"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("get builds the metadata URL with path params and a query path", async () => {
    const artifact: Artifact = { origin: "ExperimentRun", container: "model", path: "a/b.bin" };
    const { fetch, calls } = mockFetch(() => json(artifact));
    const client = new OrchidClient({ fetch });
    const result = await client.get({ ...containerScope, path: "a/b.bin" });
    expect(result).toEqual(artifact);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://azure.local");
    expect(url.pathname).toBe(
      `/artifact/v2.0/subscriptions/${scope.subscriptionId}/resourceGroups/${scope.resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/${scope.workspaceName}/artifacts/ExperimentRun/model/metadata`
    );
    expect(url.searchParams.get("path")).toBe("a/b.bin");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("create posts the artifact JSON body", async () => {
    const artifact: Artifact = { origin: "LocalUpload", container: "c1", path: "p1" };
    const { fetch, calls } = mockFetch(() => json(artifact));
    const client = createClient({ fetch });
    await client.create({ ...scope, artifact });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(artifact));
  });

  test("listInContainer forwards continuation token and is pageable", async () => {
    const page = { value: [], nextLink: "https://azure.local/next", continuationToken: "tok-2" };
    const { fetch, calls } = mockFetch(() => json(page));
    const client = new OrchidClient({ fetch });
    const result = await client.listInContainer({ ...containerScope, path: "models", continuationToken: "tok-1" });
    expect(result.nextLink).toBe("https://azure.local/next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("continuationToken")).toBe("tok-1");
    expect(url.searchParams.get("path")).toBe("models");
  });

  test("deleteMetaDataInContainer sends DELETE with hardDelete query", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.deleteMetaDataInContainer({ ...containerScope, hardDelete: true });
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("hardDelete")).toBe("true");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/batch")).toBe(true);
  });

  test("upload sends octet-stream content and query flags", async () => {
    const artifact: Artifact = { origin: "WebUpload", container: "c", path: "p" };
    const { fetch, calls } = mockFetch(() => json(artifact));
    const client = new OrchidClient({ fetch });
    await client.upload({
      ...containerScope,
      content: new TextEncoder().encode("hello"),
      path: "p",
      index: 3,
      append: true,
      allowOverwrite: false,
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/octet-stream");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("index")).toBe("3");
    expect(url.searchParams.get("append")).toBe("true");
    expect(url.searchParams.get("allowOverwrite")).toBe("false");
  });

  test("download returns raw bytes from a binary response", async () => {
    const { fetch, calls } = mockFetch(
      () =>
        new Response(new Uint8Array([1, 2, 3, 4]), {
          status: 200,
          headers: { "Content-Type": "application/octet-stream" },
        })
    );
    const client = new OrchidClient({ fetch });
    const buffer = await client.download({ ...containerScope, path: "x.bin" });
    expect(buffer.byteLength).toBe(4);
    expect(calls[0]?.headers.get("Accept")).toBe("application/octet-stream");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ container: "c" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getSas({ ...containerScope });
    expect(result).toEqual({ container: "c" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "TransientError" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.get({ ...containerScope, path: "p" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "TransientError" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "UserError" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.batchGetById({ ...scope, artifactIds: ["a"] })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getContentInformation({ ...containerScope })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listSasByPrefix({ ...containerScope }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsafe path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/artifacts/{origin}", { origin: "x" })).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    expect(() => safe.buildUrl("/artifacts/{origin}", { origin: "../escape" })).toThrow("Unsafe path parameter");
    expect(() => safe.buildUrl("/artifacts/{origin}", {})).toThrow("Missing required path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const expected = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual(expected);
    expect(MCP_TOOLS).toHaveLength(18);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_in_container handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ path: "p" }], continuationToken: "next" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "artifacts_list_in_container");
    if (!tool) {
      throw new Error("artifacts_list_in_container tool missing");
    }
    const result = await tool.handler({ ...containerScope, path: "models" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      value: [{ path: "p" }],
      continuationToken: "next",
    });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("path")).toBe("models");
  });

  test("download handler returns base64 content", async () => {
    const { fetch } = mockFetch(() => new Response(new TextEncoder().encode("hi"), { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "artifacts_download");
    if (!tool) {
      throw new Error("artifacts_download tool missing");
    }
    const result = await tool.handler({ ...containerScope, path: "a.txt" });
    expect(result.isError).toBeUndefined();
    const payload = JSON.parse(result.content[0]?.text ?? "{}");
    expect(payload.byteLength).toBe(2);
    expect(payload.base64).toBe("aGk=");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "UserError" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("artifacts_get", { ...containerScope });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("artifacts_get", { ...containerScope, path: "p" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(18);
    expect(server.name).toBe("apisguru-apis-azure.com-machinelearningservices-artifact-2019-09-30-swagger");
  });
});
