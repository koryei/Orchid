import { describe, expect, test } from "bun:test";
import {
  CodeCommitApiError,
  CodeCommitClient,
  DEFAULT_BASE_URL,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/x-amz-json-1.1" },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://codecommit.us-east-1.amazonaws.com";
const REPO = {
  repositoryName: "orchid",
  repositoryId: "5d1e1a2b-0000-0000-0000-000000000001",
  repositoryDescription: "Orchid monorepo",
  defaultBranch: "main",
  cloneUrlHttp: "https://git-codecommit.us-east-1.amazonaws.com/v1/repos/orchid",
};

describe("CodeCommitClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/#X-Amz-Target=CodeCommit_20150413.GetRepository")).toBe(
      `${BASE}/#X-Amz-Target=CodeCommit_20150413.GetRepository`
    );
    expect(new CodeCommitClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://codecommit.eu-west-1.amazonaws.com/"
    );
  });

  test("getRepository POSTs JSON with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() => json({ repositoryMetadata: REPO }));
    const client = new CodeCommitClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.getRepository({ repositoryName: "orchid" });

    expect((res.repositoryMetadata as JsonObject).repositoryName).toBe("orchid");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=CodeCommit_20150413.GetRepository`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("CodeCommit_20150413.GetRepository");
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ repositoryName: "orchid" });
  });

  test("pagination parameters stay in the query string before the fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({ branches: ["main"], nextToken: "tok-2" }));
    const client = new CodeCommitClient({ fetch });

    const res = await client.listBranches({ repositoryName: "orchid" }, undefined, {
      nextToken: "tok-1",
    });

    expect(res.branches).toEqual(["main"]);
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?nextToken=tok-1#X-Amz-Target=CodeCommit_20150413.ListBranches`
    );
    expect(call.headers.get("X-Amz-Target")).toBe("CodeCommit_20150413.ListBranches");
  });

  test("throws CodeCommitApiError with the parsed body on a 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "RepositoryDoesNotExistException", message: "missing" }, 400)
    );
    const client = new CodeCommitClient({ fetch });

    let caught: unknown;
    try {
      await client.getRepository({ repositoryName: "nope" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(CodeCommitApiError);
    const apiError = caught as CodeCommitApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("RepositoryDoesNotExistException");
    expect((apiError.body as JsonObject).message).toBe("missing");
    expect(calls).toHaveLength(1);
  });

  test("retries on a 503 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ repositories: [REPO] });
    });
    const client = new CodeCommitClient({ fetch, maxRetries: 2 });

    const res = await client.listRepositories();

    expect(Array.isArray(res.repositories)).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new CodeCommitClient({ fetch, maxRetries: 1 });

    await expect(client.getRepository({ repositoryName: "orchid" })).rejects.toBeInstanceOf(
      CodeCommitApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("aborts when an external signal is already aborted", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new CodeCommitClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.deleteRepository({ repositoryName: "orchid" })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.hash).toBe(`#X-Amz-Target=CodeCommit_20150413.${endpoint.operationId}`);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 77 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(77);
    expect(OPERATION_IDS).toHaveLength(77);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(77);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=CodeCommit_20150413.")).toBe(true);
      expect(endpoint.path.endsWith(endpoint.operationId)).toBe(true);
    }
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("listTools exposes name, description and input schema", () => {
    const listed = listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    const getRepository = findTool("GetRepository");
    expect(getRepository).toBeDefined();
    expect(getRepository?.inputSchema.safeParse({}).success).toBe(false);
    expect(getRepository?.inputSchema.safeParse({ repositoryName: "" }).success).toBe(false);
    expect(getRepository?.inputSchema.safeParse({ repositoryName: "orchid" }).success).toBe(true);
    expect(findTool("ListBranches")?.inputSchema.safeParse({ repositoryName: "a b" }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ repositoryMetadata: REPO }));
    const client = new CodeCommitClient({ fetch });

    const res = await callTool("GetRepository", { repositoryName: "orchid" }, client);

    expect((res as JsonObject).repositoryMetadata).toEqual(REPO);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=CodeCommit_20150413.GetRepository`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ repositoryName: "orchid" });
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CodeCommitClient({ fetch });

    await expect(callTool("GetRepository", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
