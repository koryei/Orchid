import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  FinSpaceApiError,
  FinSpaceClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, encodePathParam, fillPath, resolveSameOrigin, splitTemplate } from "../src/url";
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

const BASE = "https://finspace.us-east-1.amazonaws.com";

describe("URL helpers", () => {
  test("splitTemplate separates the documented fragment into query keys", () => {
    expect(splitTemplate("/tags/{resourceArn}#tagKeys")).toEqual({
      path: "/tags/{resourceArn}",
      fragmentKeys: ["tagKeys"],
    });
    expect(
      splitTemplate("/kx/environments/{id}/connectionString#userArn&clusterName").fragmentKeys
    ).toEqual(["userArn", "clusterName"]);
    expect(splitTemplate("/environment")).toEqual({ path: "/environment", fragmentKeys: [] });
  });

  test("fillPath substitutes and encodes path parameters", () => {
    expect(fillPath("/environment/{environmentId}", { environmentId: "env1" })).toBe(
      "/environment/env1"
    );
    expect(fillPath("/kx/users/{userName}", { userName: "a b" })).toBe("/kx/users/a%20b");
    expect(() => fillPath("/environment/{environmentId}", {})).toThrow(/Missing required path/);
  });

  test("encodePathParam rejects traversal and control-character payloads", () => {
    expect(encodePathParam("ok-name")).toBe("ok-name");
    expect(() => encodePathParam("../etc/passwd")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\r\nInjected: 1")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\\b")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("")).toThrow(/Empty path parameter/);
  });

  test("appendQuery drops empty values and expands arrays", () => {
    expect(appendQuery("/environment", { nextToken: undefined, maxResults: undefined })).toBe(
      "/environment"
    );
    expect(appendQuery("/tags/x", { tagKeys: ["a", "b"] })).toBe("/tags/x?tagKeys=a&tagKeys=b");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/environment")).toBe(`${BASE}/environment`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });
});

describe("FinSpaceClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/environment")).toBe(`${BASE}/environment`);
    expect(new FinSpaceClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://finspace.eu-west-1.amazonaws.com/"
    );
  });

  test("getEnvironment GETs the templated path and forwards default headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ environment: { environmentId: "env1" } }));
    const client = new FinSpaceClient({ fetch, headers: { "X-Amz-Security-Token": "s" } });

    const res = await client.getEnvironment({ environmentId: "env1" });

    expect(res.environment?.environmentId).toBe("env1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/environment/env1`);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
  });

  test("createKxDatabase POSTs the JSON body and paths the environment", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ databaseName: "mydb", environmentId: "env1" })
    );
    const client = new FinSpaceClient({ fetch });

    const res = await client.createKxDatabase({
      environmentId: "env1",
      databaseName: "mydb",
      clientToken: "tok-1",
    });

    expect(res.databaseName).toBe("mydb");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/kx/environments/env1/databases`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.databaseName).toBe("mydb");
    expect(sent.clientToken).toBe("tok-1");
    expect(sent.environmentId).toBeUndefined();
  });

  test("deleteKxDatabase requires the fragment query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new FinSpaceClient({ fetch });

    await client.deleteKxDatabase({
      environmentId: "env1",
      databaseName: "mydb",
      clientToken: "tok-2",
    });

    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(url.pathname).toBe("/kx/environments/env1/databases/mydb");
    expect(url.searchParams.get("clientToken")).toBe("tok-2");
    expect(call.method).toBe("DELETE");
  });

  test("getKxConnectionString puts userArn and clusterName in the query", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ signedConnectionString: ":qdb.west:5000:user:pw" })
    );
    const client = new FinSpaceClient({ fetch });

    const res = await client.getKxConnectionString({
      environmentId: "env1",
      userArn: "arn:aws:finspace:us-east-1:123456789012:kxEnvironment/env1/kxUser/u1",
      clusterName: "cl1",
    });

    expect(res.signedConnectionString).toContain(":5000:");
    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(url.pathname).toBe("/kx/environments/env1/connectionString");
    expect(url.searchParams.get("clusterName")).toBe("cl1");
    expect(url.searchParams.get("userArn")).toContain("kxUser/u1");
  });

  test("untagResource expands tagKeys as repeated query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new FinSpaceClient({ fetch });

    await client.untagResource({
      resourceArn: "arn:aws:finspace:us-east-1:1:environment/e",
      tagKeys: ["a", "b"],
    });

    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(decodeURIComponent(url.pathname)).toBe(
      "/tags/arn:aws:finspace:us-east-1:1:environment/e"
    );
    expect(url.searchParams.getAll("tagKeys")).toEqual(["a", "b"]);
  });

  test("tagResource POSTs the tags body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new FinSpaceClient({ fetch });

    await client.tagResource({
      resourceArn: "arn:aws:finspace:us-east-1:1:environment/e",
      tags: { team: "data" },
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ tags: { team: "data" } });
  });

  test("listEnvironments forwards pagination as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ environments: [], nextToken: "t2" }));
    const client = new FinSpaceClient({ fetch });

    const res = await client.listEnvironments({ maxResults: 10, nextToken: "t1" });

    expect(res.nextToken).toBe("t2");
    expect(callAt(calls, 0).url).toBe(`${BASE}/environment?maxResults=10&nextToken=t1`);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ environments: [] });
    });
    const client = new FinSpaceClient({ fetch, maxRetries: 2 });

    const res = await client.listEnvironments();

    expect(res.environments).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws FinSpaceApiError with the parsed body on a 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "denied", __type: "AccessDeniedException" }, 403)
    );
    const client = new FinSpaceClient({ fetch });

    let caught: unknown;
    try {
      await client.getEnvironment({ environmentId: "env1" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(FinSpaceApiError);
    const apiError = caught as FinSpaceApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new FinSpaceClient({ fetch, maxRetries: 1 });

    await expect(client.listKxEnvironments()).rejects.toBeInstanceOf(FinSpaceApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new FinSpaceClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listEnvironments()).rejects.toThrow();
  });

  test("every endpoint path resolves onto the service origin", () => {
    const client = createClient();
    const params = {
      environmentId: "env1",
      databaseName: "mydb",
      clusterName: "cl1",
      userName: "u1",
      changesetId: "cs1",
      resourceArn: "arn:aws:finspace:us-east-1:1:environment/e",
    };
    for (const endpoint of SDK_ENDPOINTS) {
      const parts = splitTemplate(endpoint.path);
      const concrete = fillPath(parts.path, params);
      const url = new URL(client.buildUrl(concrete));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 34 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(34);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(34);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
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
    expect(findTool("GetEnvironment")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetEnvironment")?.inputSchema.safeParse({ environmentId: "env1" }).success).toBe(
      true
    );
    expect(findTool("ListEnvironments")?.inputSchema.safeParse({ maxResults: 500 }).success).toBe(
      false
    );
    expect(
      findTool("CreateKxChangeset")?.inputSchema.safeParse({
        environmentId: "env1",
        databaseName: "mydb",
        clientToken: "tok",
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "kx-env" }));
    const client = new FinSpaceClient({ fetch });

    const res = await callTool("GetKxEnvironment", { environmentId: "env1" }, client);

    expect((res as { name?: string }).name).toBe("kx-env");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/kx/environments/env1`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new FinSpaceClient({ fetch });

    await expect(callTool("GetEnvironment", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
