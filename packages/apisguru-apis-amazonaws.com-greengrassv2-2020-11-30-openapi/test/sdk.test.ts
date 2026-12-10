import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  GreengrassV2ApiError,
  GreengrassV2Client,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, pathSegment, resolveSameOrigin } from "../src/url";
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

const BASE = "https://greengrass.us-east-1.amazonaws.com";

describe("GreengrassV2Client", () => {
  test("defaults to the us-east-1 endpoint and honours region and baseUrl overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/greengrass/v2/components")).toBe(
      `${BASE}/greengrass/v2/components`
    );
    expect(new GreengrassV2Client({ region: "eu-west-1" }).buildUrl("/greengrass/servicerole")).toBe(
      "https://greengrass.eu-west-1.amazonaws.com/greengrass/servicerole"
    );
    expect(
      new GreengrassV2Client({ baseUrl: "https://example.test/" }).buildUrl("/greengrass/servicerole")
    ).toBe("https://example.test/greengrass/servicerole");
  });

  test("associateServiceRoleToAccount sends a signed PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ associatedAt: "2024-05-01T00:00:00Z" }));
    const client = new GreengrassV2Client({ fetch, headers: { Authorization: "AWS4-HMAC" } });

    const res = await client.associateServiceRoleToAccount({
      RoleArn: "arn:aws:iam::123456789012:role/GreengrassServiceRole",
    });

    expect(res.associatedAt).toBe("2024-05-01T00:00:00Z");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/greengrass/servicerole`);
    expect(call.method).toBe("PUT");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.RoleArn).toBe("arn:aws:iam::123456789012:role/GreengrassServiceRole");
  });

  test("listDeployments serialises optional query parameters and drops empty ones", async () => {
    const { fetch, calls } = mockFetch(() => json({ deployments: [], nextToken: "n2" }));
    const client = new GreengrassV2Client({ fetch });

    const res = await client.listDeployments({
      targetArn: "arn:aws:iot:us-east-1:123456789012:thinggroup/g",
      historyFilter: "ALL",
      maxResults: 10,
    });

    expect(res.nextToken).toBe("n2");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(
      `${BASE}/greengrass/v2/deployments?targetArn=arn%3Aaws%3Aiot%3Aus-east-1%3A123456789012%3Athinggroup%2Fg&historyFilter=ALL&maxResults=10`
    );
    expect(call.body).toBeUndefined();
  });

  test("createDeployment POSTs the deployment body to the deployments collection", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ deploymentId: "dep-1", iotJobId: "job-1", iotJobArn: "arn:aws:iot:us-east-1:1:job/job-1" })
    );
    const client = new GreengrassV2Client({ fetch });

    const res = await client.createDeployment({
      targetArn: "arn:aws:iot:us-east-1:123456789012:thing/core",
      deploymentName: "rollout",
      components: { "com.example.A": { componentVersion: "1.0.0" } },
      tags: { env: "test" },
    });

    expect(res.deploymentId).toBe("dep-1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/greengrass/v2/deployments`);
    expect(call.method).toBe("POST");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.targetArn).toBe("arn:aws:iot:us-east-1:123456789012:thing/core");
    expect(sent.deploymentName).toBe("rollout");
  });

  test("untagResource repeats array query keys and ignores the doc-only fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new GreengrassV2Client({ fetch });

    await client.untagResource({
      resourceArn: "arn:aws:greengrass:us-east-1:123456789012:components:com.example.A",
      tagKeys: ["env", "owner"],
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(
      `${BASE}/tags/arn%3Aaws%3Agreengrass%3Aus-east-1%3A123456789012%3Acomponents%3Acom.example.A?tagKeys=env&tagKeys=owner`
    );
    expect(call.url.includes("#")).toBe(false);
  });

  test("path parameters are percent-encoded so they cannot add segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ coreDeviceThingName: "a b/c" }));
    const client = new GreengrassV2Client({ fetch });

    await client.getCoreDevice({ coreDeviceThingName: "a b/c" });

    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/greengrass/v2/coreDevices/a%20b%2Fc`);
    expect(new URL(call.url).pathname).toBe("/greengrass/v2/coreDevices/a%20b%2Fc");
  });

  test("deleteComponent resolves to a 204 empty body without throwing", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new GreengrassV2Client({ fetch });

    const res = await client.deleteComponent({
      arn: "arn:aws:greengrass:us-east-1:123456789012:components:com.example.A:versions:1.0.0",
    });

    expect(res).toEqual({});
    expect(callAt(calls, 0).method).toBe("DELETE");
  });

  test("retries a 429 honouring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ associatedAt: "now" });
    });
    const client = new GreengrassV2Client({ fetch, maxRetries: 2 });

    const res = await client.getServiceRoleForAccount();

    expect(res.associatedAt).toBe("now");
    expect(calls).toHaveLength(2);
  });

  test("stops retrying a 503 after maxRetries and throws GreengrassV2ApiError", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new GreengrassV2Client({ fetch, maxRetries: 1 });

    await expect(client.getCoreDevice({ coreDeviceThingName: "core" })).rejects.toBeInstanceOf(
      GreengrassV2ApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("throws GreengrassV2ApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "denied", __type: "AccessDeniedException" }, 403)
    );
    const client = new GreengrassV2Client({ fetch });

    let caught: unknown;
    try {
      await client.getConnectivityInfo({ thingName: "core" });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(GreengrassV2ApiError);
    const apiError = caught as GreengrassV2ApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("aborts when the configured timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new GreengrassV2Client({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listComponents()).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/greengrass/v2/components")).toBe(
      `${BASE}/greengrass/v2/components`
    );
  });

  test("every declared endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const template = endpoint.path.split("#")[0] ?? endpoint.path;
      const concrete = template.replace(/\{[^}]+\}/g, "value");
      const url = new URL(client.buildUrl(concrete));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe(concrete);
    }
  });
});

describe("url helpers", () => {
  test("appendQuery preserves fragments and skips empty values", () => {
    expect(appendQuery("/p", { a: undefined })).toBe("/p");
    expect(appendQuery("/p", { a: "1" })).toBe("/p?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
    expect(appendQuery("/p", { a: ["1", "2"] })).toBe("/p?a=1&a=2");
    expect(appendQuery("/p", { n: 3, b: true })).toBe("/p?n=3&b=true");
  });

  test("pathSegment encodes separators", () => {
    expect(pathSegment("a/b c")).toBe("a%2Fb%20c");
    expect(pathSegment("plain")).toBe("plain");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 29 unique operations covering every OpenAPI path", () => {
    expect(SDK_ENDPOINTS).toHaveLength(29);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(29);
    const methods = new Set(SDK_ENDPOINTS.map((e) => e.method));
    expect([...methods].sort()).toEqual(["DELETE", "GET", "POST", "PUT"]);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(3);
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
    expect(findTool("GetCoreDevice")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("GetCoreDevice")?.inputSchema.safeParse({ coreDeviceThingName: "core" }).success
    ).toBe(true);
    expect(findTool("ListComponents")?.inputSchema.safeParse({ maxResults: 500 }).success).toBe(
      false
    );
    expect(findTool("ListComponents")?.inputSchema.safeParse({ scope: "SHARED" }).success).toBe(
      false
    );
    expect(
      findTool("UntagResource")?.inputSchema.safeParse({ resourceArn: "arn:x", tagKeys: [] }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ coreDeviceThingName: "core-1", status: "HEALTHY", coreVersion: "2.11.0" })
    );
    const client = new GreengrassV2Client({ fetch });

    const res = await callTool("GetCoreDevice", { coreDeviceThingName: "core-1" }, client);

    expect((res as { status?: string }).status).toBe("HEALTHY");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/greengrass/v2/coreDevices/core-1`);
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new GreengrassV2Client({ fetch });

    await expect(callTool("CancelDeployment", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
