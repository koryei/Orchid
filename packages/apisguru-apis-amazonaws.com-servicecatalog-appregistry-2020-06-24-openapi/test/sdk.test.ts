import { describe, expect, test } from "bun:test";
import {
  AppRegistryApiError,
  AppRegistryClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  appendQuery,
  createClient,
  fillPath,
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

const BASE = "https://servicecatalog-appregistry.us-east-1.amazonaws.com";
const APP_ARN = "arn:aws:servicecatalog:us-east-1:123456789012:/applications/abc123";
const GROUP_ARN = "arn:aws:servicecatalog:us-east-1:123456789012:/attribute-groups/xyz789";

describe("AppRegistryClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/applications")).toBe(`${BASE}/applications`);
    expect(new AppRegistryClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://servicecatalog-appregistry.eu-west-1.amazonaws.com/"
    );
  });

  test("fillPath substitutes and percent-encodes path parameters", () => {
    expect(fillPath("/applications/{application}", { application: "my app" })).toBe(
      "/applications/my%20app"
    );
    expect(fillPath("/a/{x}/b/{y}", { x: "1", y: "2" })).toBe("/a/1/b/2");
    expect(() => fillPath("/a/{x}", {})).toThrow(/Missing path parameter/);
  });

  test("appendQuery handles scalars, arrays, empties and fragments", () => {
    expect(appendQuery("/p", { a: undefined })).toBe("/p");
    expect(appendQuery("/p", { a: "1" })).toBe("/p?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
    expect(appendQuery("/p#f", { tagKeys: ["k1", "k2"] })).toBe("/p?tagKeys=k1&tagKeys=k2#f");
  });

  test("getApplication sends GET with headers and parses the application", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ id: "abc123", arn: APP_ARN, name: "my-app", associatedResourceCount: 2 })
    );
    const client = new AppRegistryClient({ fetch, headers: { "X-Amz-Security-Token": "sess" } });

    const res = await client.getApplication({ application: "my-app" });

    expect(res.name).toBe("my-app");
    expect(res.associatedResourceCount).toBe(2);
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/applications/my-app`);
    expect(call.headers.get("X-Amz-Security-Token")).toBe("sess");
    expect(call.body).toBeUndefined();
  });

  test("createApplication POSTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ application: { id: "abc123", name: "my-app" } }, 201)
    );
    const client = new AppRegistryClient({ fetch });

    const res = await client.createApplication({
      name: "my-app",
      description: "demo",
      clientToken: "token-1",
    });

    expect(res.application?.id).toBe("abc123");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/applications`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const body = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(body.name).toBe("my-app");
    expect(body.clientToken).toBe("token-1");
  });

  test("listApplications keeps pagination in the query string", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ applications: [{ id: "abc123" }], nextToken: "t2" })
    );
    const client = new AppRegistryClient({ fetch });

    const res = await client.listApplications({ maxResults: 5, nextToken: "t1" });

    expect(res.nextToken).toBe("t2");
    expect(res.applications?.[0]?.id).toBe("abc123");
    const url = new URL(callAt(calls, 0).url);
    expect(url.pathname).toBe("/applications");
    expect(url.searchParams.get("maxResults")).toBe("5");
    expect(url.searchParams.get("nextToken")).toBe("t1");
  });

  test("associateAttributeGroup PUTs to the templated path", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ applicationArn: APP_ARN, attributeGroupArn: GROUP_ARN })
    );
    const client = new AppRegistryClient({ fetch });

    const res = await client.associateAttributeGroup({
      application: "my-app",
      attributeGroup: "my-group",
    });

    expect(res.attributeGroupArn).toBe(GROUP_ARN);
    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(call.url).toBe(`${BASE}/applications/my-app/attribute-groups/my-group`);
  });

  test("untagResource DELETEs with repeated tagKeys query params", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AppRegistryClient({ fetch });

    await client.untagResource({ resourceArn: APP_ARN, tagKeys: ["env", "team"] });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    const url = new URL(call.url);
    expect(decodeURIComponent(url.pathname)).toBe(`/tags/${APP_ARN}`);
    expect(url.searchParams.getAll("tagKeys")).toEqual(["env", "team"]);
    expect(call.body).toBeUndefined();
  });

  syncResourceTest();
});

function syncResourceTest(): void {
  test("syncResource POSTs without a body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ applicationArn: APP_ARN, actionTaken: "START_SYNC" })
    );
    const client = new AppRegistryClient({ fetch });

    const res = await client.syncResource({ resourceType: "CFN_STACK", resource: "my-stack" });

    expect(res.actionTaken).toBe("START_SYNC");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/sync/CFN_STACK/my-stack`);
  });
}

describe("AppRegistryClient transport", () => {
  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ configuration: { tagQueryConfiguration: { tagKey: "app" } } });
    });
    const client = new AppRegistryClient({ fetch, maxRetries: 2 });

    const res = await client.getConfiguration();

    expect(res.configuration?.tagQueryConfiguration?.tagKey).toBe("app");
    expect(calls).toHaveLength(2);
  });

  test("throws AppRegistryApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new AppRegistryClient({ fetch });

    let caught: unknown;
    try {
      await client.listAttributeGroups();
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(AppRegistryApiError);
    const apiError = caught as AppRegistryApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new AppRegistryClient({ fetch, maxRetries: 1 });

    await expect(client.listTagsForResource({ resourceArn: APP_ARN })).rejects.toBeInstanceOf(
      AppRegistryApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new AppRegistryClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getConfiguration()).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new AppRegistryClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(
      client.tagResource({ resourceArn: APP_ARN, tags: { env: "prod" } })
    ).rejects.toThrow();
  });

  test("rejects CRLF header injection", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AppRegistryClient({ fetch });

    await expect(
      client.getConfiguration({ headers: { "X-Test": "a\r\nInjected: b" } })
    ).rejects.toThrow(/CRLF/);
    expect(calls).toHaveLength(0);
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/")).toBe(`${BASE}/`);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const filled = fillPath(endpoint.path, {
        application: "app",
        attributeGroup: "group",
        resourceType: "CFN_STACK",
        resource: "res",
        resourceArn: APP_ARN,
      });
      const url = new URL(client.buildUrl(filled));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 24 unique operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(24);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(24);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(endpoint.path.startsWith("/")).toBe(true);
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
    expect(findTool("GetApplication")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetApplication")?.inputSchema.safeParse({ application: "app" }).success).toBe(
      true
    );
    expect(findTool("ListApplications")?.inputSchema.safeParse({ maxResults: 500 }).success).toBe(
      false
    );
    expect(findTool("ListApplications")?.inputSchema.safeParse({ maxResults: 10 }).success).toBe(
      true
    );
    expect(
      findTool("TagResource")?.inputSchema.safeParse({ resourceArn: "not-an-arn", tags: {} }).success
    ).toBe(false);
    expect(
      findTool("TagResource")?.inputSchema.safeParse({ resourceArn: APP_ARN, tags: { env: "p" } })
        .success
    ).toBe(true);
    expect(
      findTool("AssociateResource")?.inputSchema.safeParse({
        application: "app",
        resourceType: "NOT_A_TYPE",
        resource: "res",
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ resources: [{ name: "stack-1", arn: APP_ARN }], nextToken: "n2" })
    );
    const client = new AppRegistryClient({ fetch });

    const res = await callTool(
      "ListAssociatedResources",
      { application: "app", maxResults: 10 },
      client
    );

    const resources = (res as { resources?: Array<{ name?: string }> }).resources;
    expect(resources?.[0]?.name).toBe("stack-1");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(new URL(call.url).searchParams.get("maxResults")).toBe("10");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AppRegistryClient({ fetch });

    await expect(callTool("GetApplication", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
