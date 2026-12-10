import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  MigrationHubStrategyApiError,
  MigrationHubStrategyClient,
  OPERATION_PATHS,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, fillPath, resolveSameOrigin } from "../src/url";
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

const BASE = "https://migrationhub-strategy.us-east-1.amazonaws.com";

describe("MigrationHubStrategyClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/ping")).toBe(`${BASE}/ping`);
    expect(new MigrationHubStrategyClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://migrationhub-strategy.eu-west-1.amazonaws.com/"
    );
  });

  test("path-parameter GET operations fill and encode the template", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ applicationComponentDetail: { id: "cmp-1", name: "orders" } })
    );
    const client = new MigrationHubStrategyClient({ fetch, headers: { "X-Test": "yes" } });

    const res = await client.getApplicationComponentDetails({ applicationComponentId: "cmp 1/x" });

    expect(res.applicationComponentDetail?.name).toBe("orders");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/get-applicationcomponent-details/cmp%201%2Fx`);
    expect(call.headers.get("X-Test")).toBe("yes");
    expect(call.body).toBeUndefined();
  });

  test("list operations POST JSON bodies and keep pagination in the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ serverInfos: [], nextToken: "n1" }));
    const client = new MigrationHubStrategyClient({ fetch });

    const res = await client.listServers(
      { serverCriteria: "OS_NAME", filterValue: "WindowsServer" },
      { maxResults: 5, nextToken: "t1" }
    );

    expect(res.nextToken).toBe("n1");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/list-servers?maxResults=5&nextToken=t1`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.serverCriteria).toBe("OS_NAME");
    expect(sent.filterValue).toBe("WindowsServer");
  });

  test("trailing-slash mutation paths are preserved exactly", async () => {
    const { fetch, calls } = mockFetch(() => json({}, 200));
    const client = new MigrationHubStrategyClient({ fetch });

    await client.updateServerConfig({
      serverId: "srv-1",
      strategyOption: { strategy: "Rehost", isPreferred: true },
    });
    await client.stopAssessment({ assessmentId: "asm-1" });

    expect(callAt(calls, 0).url).toBe(`${BASE}/update-server-config/`);
    expect(callAt(calls, 1).url).toBe(`${BASE}/stop-assessment`);
    expect(callAt(calls, 1).headers.get("Accept")).toBe("application/json");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ id: "latest-1" });
    });
    const client = new MigrationHubStrategyClient({ fetch, maxRetries: 2 });

    const res = await client.getLatestAssessmentId();

    expect(res.id).toBe("latest-1");
    expect(calls).toHaveLength(2);
  });

  test("retries a 503 and gives up after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new MigrationHubStrategyClient({ fetch, maxRetries: 1 });

    await expect(client.getPortfolioSummary()).rejects.toBeInstanceOf(
      MigrationHubStrategyApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("throws MigrationHubStrategyApiError carrying the AWS error code and parsed body", async () => {
    const { fetch } = mockFetch(() =>
      json({ __type: "ResourceNotFoundException", message: "no such component" }, 404)
    );
    const client = new MigrationHubStrategyClient({ fetch });

    let caught: unknown;
    try {
      await client.getAssessment({ id: "asm-1" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(MigrationHubStrategyApiError);
    const apiError = caught as MigrationHubStrategyApiError;
    expect(apiError.status).toBe(404);
    expect(apiError.code).toBe("ResourceNotFoundException");
    expect((apiError.body as JsonObject).message).toBe("no such component");
  });

  test("aborts when the request timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new MigrationHubStrategyClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getImportFileTask({ id: "task-1" })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/x")).toBe(`${BASE}/x`);
  });

  test("url helpers fill templates and drop empty query values", () => {
    expect(fillPath("/a/{id}/b/{other}", { id: "x y", other: "z" })).toBe("/a/x%20y/b/z");
    expect(() => fillPath("/a/{id}", {})).toThrow(/Missing required path parameter/);
    expect(appendQuery("/p", { a: undefined })).toBe("/p");
    expect(appendQuery("/p", { a: 1, b: "two" })).toBe("/p?a=1&b=two");
    expect(appendQuery("/p?x=0#f", { a: true })).toBe("/p?x=0&a=true#f");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 21 unique operations matching the OpenAPI paths", () => {
    expect(SDK_ENDPOINTS).toHaveLength(21);
    expect(Object.keys(OPERATION_PATHS)).toHaveLength(21);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(21);
    const byId = new Map(SDK_ENDPOINTS.map((e) => [e.operationId, e]));
    expect(byId.get("GetServerDetails")?.method).toBe("GET");
    expect(byId.get("GetServerDetails")?.path).toBe("/get-server-details/{serverId}");
    expect(byId.get("ListApplicationComponents")?.method).toBe("POST");
    expect(byId.get("UpdateApplicationComponentConfig")?.path).toBe(
      "/update-applicationcomponent-config/"
    );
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
    expect(findTool("GetAssessment")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetAssessment")?.inputSchema.safeParse({ id: "asm-1" }).success).toBe(true);
    expect(findTool("GetServerDetails")?.inputSchema.safeParse({ serverId: "" }).success).toBe(
      false
    );
    expect(
      findTool("ListServers")?.inputSchema.safeParse({ serverCriteria: "BOGUS" }).success
    ).toBe(false);
    expect(
      findTool("StartImportFileTask")?.inputSchema.safeParse({ name: "import-1" }).success
    ).toBe(false);
    expect(
      findTool("StartImportFileTask")?.inputSchema.safeParse({
        S3Bucket: "migrationhub-strategy-bucket",
        name: "import-1",
        s3key: "input/servers.csv",
      }).success
    ).toBe(true);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ Collectors: [], nextToken: "next" }));
    const client = new MigrationHubStrategyClient({ fetch });

    const res = await callTool("ListCollectors", { maxResults: 2 }, client);

    expect((res as { nextToken?: string }).nextToken).toBe("next");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/list-collectors?maxResults=2`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MigrationHubStrategyClient({ fetch });

    await expect(callTool("GetServerStrategies", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
