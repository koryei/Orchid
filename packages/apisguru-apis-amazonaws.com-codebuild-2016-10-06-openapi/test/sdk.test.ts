import { describe, expect, test } from "bun:test";
import {
  CodeBuildApiError,
  CodeBuildClient,
  DEFAULT_BASE_URL,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  TARGET_PREFIX,
  createClient,
  targetPath,
  type JsonObject,
} from "../src/client";
import { appendQuery, resolveSameOrigin } from "../src/url";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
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
    headers: { "Content-Type": "application/json" },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://codebuild.us-east-1.amazonaws.com";

/** URL of a paginated operation: query string precedes the target fragment. */
function pagedUrl(operationId: string, query: string): string {
  return `${BASE}/?${query}#X-Amz-Target=${TARGET_PREFIX}${operationId}`;
}

describe("CodeBuildClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/listProjects")).toBe(`${BASE}/listProjects`);
    expect(new CodeBuildClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://codebuild.eu-west-1.amazonaws.com/"
    );
  });

  test("startBuild POSTs JSON to the target path with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ build: { id: "demo:abc", buildStatus: "IN_PROGRESS" } })
    );
    const client = new CodeBuildClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.startBuild({ projectName: "demo", sourceVersion: "main" });

    expect(res.build?.id).toBe("demo:abc");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}${targetPath("StartBuild")}`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe(`${TARGET_PREFIX}StartBuild`);
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.projectName).toBe("demo");
    expect(sent.sourceVersion).toBe("main");
  });

  test("listBuilds keeps pagination params in the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ ids: ["b1"], nextToken: "t2" }));
    const client = new CodeBuildClient({ fetch });

    const res = await client.listBuilds({ nextToken: "t1" });

    expect(res.nextToken).toBe("t2");
    expect(res.ids).toEqual(["b1"]);
    expect(callAt(calls, 0).url).toBe(pagedUrl("ListBuilds", "nextToken=t1"));
  });

  test("describeCodeCoverages forwards maxResults and nextToken as query params", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ codeCoverages: [{ filePath: "src/a.ts", linesCovered: 3 }] })
    );
    const client = new CodeBuildClient({ fetch });

    const res = await client.describeCodeCoverages({
      reportArn: "arn:aws:codebuild:us-east-1:123456789012:report/demo",
      maxResults: 10,
      nextToken: "page-2",
    });

    expect(res.codeCoverages?.[0]?.filePath).toBe("src/a.ts");
    expect(callAt(calls, 0).url).toBe(
      pagedUrl("DescribeCodeCoverages", "maxResults=10&nextToken=page-2")
    );
  });

  test("deleteProject sends the JSON body and the matching target header", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CodeBuildClient({ fetch });

    await client.deleteProject({ name: "demo" });

    const call = callAt(calls, 0);
    expect(call.body).toBe(JSON.stringify({ name: "demo" }));
    expect(call.headers.get("X-Amz-Target")).toBe(`${TARGET_PREFIX}DeleteProject`);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ projects: ["demo"] });
    });
    const client = new CodeBuildClient({ fetch, maxRetries: 2 });

    const res = await client.listProjects();

    expect(res.projects).toEqual(["demo"]);
    expect(calls).toHaveLength(2);
  });

  test("throws CodeBuildApiError with the parsed body on a 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "InvalidInputException", message: "bad project name" }, 400)
    );
    const client = new CodeBuildClient({ fetch });

    let caught: unknown;
    try {
      await client.batchGetBuilds({ ids: ["nope"] });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(CodeBuildApiError);
    const apiError = caught as CodeBuildApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.operationId).toBe("BatchGetBuilds");
    expect((apiError.body as JsonObject).message).toBe("bad project name");
    expect(calls).toHaveLength(1);
  });

  test("returns plain text bodies unchanged when the response is not JSON", async () => {
    const { fetch } = mockFetch(() => new Response("ok", { status: 200 }));
    const client = new CodeBuildClient({ fetch });

    const res = await client.call<string>("InvalidateProjectCache", { projectName: "demo" });

    expect(res).toBe("ok");
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new CodeBuildClient({ fetch, maxRetries: 1 });

    await expect(client.stopBuild({ id: "demo:abc" })).rejects.toBeInstanceOf(CodeBuildApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new CodeBuildClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.deleteWebhook({ projectName: "demo" })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new CodeBuildClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.retryBuild({ id: "demo:abc" })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/listProjects")).toBe(`${BASE}/listProjects`);
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/listBuilds", { a: undefined })).toBe("/listBuilds");
    expect(appendQuery("/listBuilds", { a: "1" })).toBe("/listBuilds?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 45 unique POST operations", () => {
    expect(OPERATION_IDS).toHaveLength(45);
    expect(SDK_ENDPOINTS).toHaveLength(45);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(45);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path).toBe(`/#X-Amz-Target=${TARGET_PREFIX}${endpoint.operationId}`);
    }
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe("/");
      expect(url.hash).toBe(`#X-Amz-Target=${TARGET_PREFIX}${endpoint.operationId}`);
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
    expect(findTool("BatchGetBuilds")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("BatchGetBuilds")?.inputSchema.safeParse({ ids: ["a"] }).success).toBe(true);
    expect(findTool("BatchGetBuilds")?.inputSchema.safeParse({ ids: [] }).success).toBe(false);
    expect(findTool("DeleteProject")?.inputSchema.safeParse({ name: "x" }).success).toBe(false);
    expect(findTool("DeleteProject")?.inputSchema.safeParse({ name: "demo" }).success).toBe(true);
    expect(findTool("ListProjects")?.inputSchema.safeParse({ sortBy: "BOGUS" }).success).toBe(false);
    expect(findTool("ListReportGroups")?.inputSchema.safeParse({ maxResults: 500 }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ projects: [{ name: "demo", arn: "arn:aws:codebuild:us-east-1:1:project/demo" }] })
    );
    const client = new CodeBuildClient({ fetch });

    const res = await callTool("BatchGetProjects", { names: ["demo"] }, client);

    const projects = (res as { projects?: Array<{ name?: string }> }).projects;
    expect(projects?.[0]?.name).toBe("demo");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}${targetPath("BatchGetProjects")}`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe(`${TARGET_PREFIX}BatchGetProjects`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CodeBuildClient({ fetch });

    await expect(callTool("StopBuild", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
