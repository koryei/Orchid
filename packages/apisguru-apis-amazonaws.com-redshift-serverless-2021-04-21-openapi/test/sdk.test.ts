import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  RedshiftServerlessApiError,
  RedshiftServerlessClient,
  SDK_ENDPOINTS,
  appendQuery,
  createClient,
  endpointPath,
  resolveSameOrigin,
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

const BASE = "https://redshift-serverless.us-east-1.amazonaws.com";

describe("RedshiftServerlessClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/#X-Amz-Target=RedshiftServerless.ListWorkgroups")).toBe(
      `${BASE}/#X-Amz-Target=RedshiftServerless.ListWorkgroups`
    );
    expect(new RedshiftServerlessClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://redshift-serverless.eu-west-1.amazonaws.com/"
    );
  });

  test("getWorkgroup POSTs JSON with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ workgroup: { workgroupName: "default", status: "AVAILABLE" } })
    );
    const client = new RedshiftServerlessClient({ fetch, headers: { "X-Amz-Security-Token": "s" } });

    const res = await client.getWorkgroup({ workgroupName: "default" });

    expect(res.workgroup?.workgroupName).toBe("default");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("RedshiftServerless.GetWorkgroup");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ workgroupName: "default" });
  });

  test("listWorkgroups forwards pagination params in the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ workgroups: [], nextToken: "t2" }));

    const res = await new RedshiftServerlessClient({ fetch }).listWorkgroups({
      maxResults: 10,
      nextToken: "t1",
    });

    expect(res.nextToken).toBe("t2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?maxResults=10&nextToken=t1#X-Amz-Target=RedshiftServerless.ListWorkgroups`
    );
  });

  test("getCredentials returns the temporary credential payload", async () => {
    const { fetch } = mockFetch(() =>
      json({ dbUser: "admin", dbPassword: "secret", expiration: "2024-01-01T00:00:00Z" })
    );

    const res = await new RedshiftServerlessClient({ fetch }).getCredentials({
      workgroupName: "default",
      durationSeconds: 900,
    });

    expect(res.dbUser).toBe("admin");
    expect(res.expiration).toBe("2024-01-01T00:00:00Z");
  });

  test("retries a 429 using Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ namespace: { namespaceName: "ns1" } });
    });

    const res = await new RedshiftServerlessClient({ fetch, maxRetries: 2 }).getNamespace({
      namespaceName: "ns1",
    });

    expect(res.namespace?.namespaceName).toBe("ns1");
    expect(calls).toHaveLength(2);
  });

  test("throws RedshiftServerlessApiError with the parsed body on 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );

    let caught: unknown;
    try {
      await new RedshiftServerlessClient({ fetch }).deleteSnapshot({ snapshotName: "s1" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(RedshiftServerlessApiError);
    const apiError = caught as RedshiftServerlessApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));

    await expect(
      new RedshiftServerlessClient({ fetch, maxRetries: 1 }).listNamespaces({})
    ).rejects.toBeInstanceOf(RedshiftServerlessApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );

    await expect(
      new RedshiftServerlessClient({ fetch, timeoutMs: 1, maxRetries: 0 }).getUsageLimit({
        usageLimitId: "u1",
      })
    ).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/x")).toBe(`${BASE}/x`);
  });

  test("appendQuery keeps fragments and skips undefined values", () => {
    expect(appendQuery("/a#f", { x: undefined })).toBe("/a#f");
    expect(appendQuery("/a#f", { x: 1 })).toBe("/a?x=1#f");
    expect(appendQuery("/a?y=0#f", { x: 1 })).toBe("/a?y=0&x=1#f");
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(`${url.pathname}${url.hash}`).toBe(endpoint.path);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 40 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(40);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(40);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path).toBe(endpointPath(endpoint.operationId));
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

  test("input schemas accept valid payloads and reject invalid ones", () => {
    expect(findTool("GetWorkgroup")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("GetWorkgroup")?.inputSchema.safeParse({ workgroupName: "default" }).success
    ).toBe(true);
    expect(findTool("ListWorkgroups")?.inputSchema.safeParse({ maxResults: 500 }).success).toBe(
      false
    );
    expect(findTool("CreateUsageLimit")?.inputSchema.safeParse({ amount: -1 }).success).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ snapshot: { snapshotName: "snap-1", status: "AVAILABLE" } })
    );
    const client = new RedshiftServerlessClient({ fetch });

    const res = await callTool("GetSnapshot", { snapshotName: "snap-1" }, client);

    expect((res as { snapshot?: { snapshotName?: string } }).snapshot?.snapshotName).toBe("snap-1");
    const call = callAt(calls, 0);
    expect(call.headers.get("X-Amz-Target")).toBe("RedshiftServerless.GetSnapshot");
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=RedshiftServerless.GetSnapshot`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new RedshiftServerlessClient({ fetch });

    await expect(callTool("GetWorkgroup", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
