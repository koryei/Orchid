import { describe, expect, test } from "bun:test";
import {
  AmplifyUiBuilderApiError,
  AmplifyUiBuilderClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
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

const BASE = "https://amplifyuibuilder.us-east-1.amazonaws.com";
const APP = { appId: "d1234567890", environmentName: "dev" };

describe("AmplifyUiBuilderClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/metadata")).toBe(`${BASE}/metadata`);
    expect(new AmplifyUiBuilderClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://amplifyuibuilder.eu-west-1.amazonaws.com/"
    );
  });

  test("listComponents GETs the app-scoped path with pagination in the query string", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ entities: [{ name: "Card" }], nextToken: "t2" })
    );
    const client = new AmplifyUiBuilderClient({ fetch, headers: { "X-Amz-Security-Token": "s" } });

    const res = await client.listComponents({ ...APP, maxResults: 5, nextToken: "t1" });

    expect((res.entities as JsonObject[])[0]?.name).toBe("Card");
    expect(res.nextToken).toBe("t2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/app/d1234567890/environment/dev/components?nextToken=t1&maxResults=5`);
    expect(call.method).toBe("GET");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
    expect(call.body).toBeUndefined();
  });

  test("createComponent POSTs the JSON body and passes clientToken", async () => {
    const { fetch, calls } = mockFetch(() => json({ entity: { id: "c1" } }));
    const client = new AmplifyUiBuilderClient({ fetch });

    const res = await client.createComponent({ ...APP, clientToken: "tok" }, {
      componentToCreate: { name: "Card" },
    });

    expect(res.entity).toEqual({ id: "c1" });
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/app/d1234567890/environment/dev/components?clientToken=tok`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ componentToCreate: { name: "Card" } });
  });

  test("resource paths are encoded and use the spec verbs", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AmplifyUiBuilderClient({ fetch });

    await client.getForm({ ...APP, id: "a/b" });
    await client.deleteTheme({ ...APP, id: "t1" });
    await client.updateComponent({ ...APP, id: "c1" }, { updatedComponent: {} });

    expect(callAt(calls, 0).url).toBe(`${BASE}/app/d1234567890/environment/dev/forms/a%2Fb`);
    expect(callAt(calls, 0).method).toBe("GET");
    expect(callAt(calls, 1).method).toBe("DELETE");
    expect(callAt(calls, 2).method).toBe("PATCH");
  });

  test("token exchange and metadata flag use their documented routes", async () => {
    const { fetch, calls } = mockFetch(() => json({ accessToken: "abc", expiresIn: 3600 }));
    const client = new AmplifyUiBuilderClient({ fetch });

    await client.exchangeCodeForToken({ provider: "figma" }, { request: { code: "c" } });
    await client.putMetadataFlag({ ...APP, featureName: "auto" }, { newValue: "on" });

    expect(callAt(calls, 0).url).toBe(`${BASE}/tokens/figma`);
    expect(callAt(calls, 0).method).toBe("POST");
    expect(callAt(calls, 1).url).toBe(`${BASE}/app/d1234567890/environment/dev/metadata/features/auto`);
    expect(callAt(calls, 1).method).toBe("PUT");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ theme: { id: "t1" } });
    });
    const client = new AmplifyUiBuilderClient({ fetch, maxRetries: 2 });

    const res = await client.getTheme({ ...APP, id: "t1" });

    expect(res.theme).toEqual({ id: "t1" });
    expect(calls).toHaveLength(2);
  });

  test("throws AmplifyUiBuilderApiError with the parsed body on a 400", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad parameter" }, 400));
    const client = new AmplifyUiBuilderClient({ fetch });

    let caught: unknown;
    try {
      await client.getMetadata(APP);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(AmplifyUiBuilderApiError);
    const apiError = caught as AmplifyUiBuilderApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).message).toBe("bad parameter");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new AmplifyUiBuilderClient({ fetch, maxRetries: 1 });

    await expect(client.listForms(APP)).rejects.toBeInstanceOf(AmplifyUiBuilderApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new AmplifyUiBuilderClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.exportForms(APP)).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/tokens/figma")).toBe(`${BASE}/tokens/figma`);
  });

  test("fillPath rejects missing parameters and appendQuery drops empty values", () => {
    expect(fillPath("/a/{id}", { id: "x y" })).toBe("/a/x%20y");
    expect(() => fillPath("/a/{id}", {})).toThrow(/Missing required path parameter/);
    expect(appendQuery("/list", { a: undefined, b: "" })).toBe("/list");
    expect(appendQuery("/list?x=0#f", { a: 1 })).toBe("/list?x=0&a=1#f");
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const filled = fillPath(endpoint.path, {
        appId: "d1",
        environmentName: "dev",
        id: "x",
        provider: "figma",
        featureName: "f",
      });
      const url = new URL(client.buildUrl(filled));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 25 unique operations covering every spec verb", () => {
    expect(SDK_ENDPOINTS).toHaveLength(25);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(25);
    const methods = new Set(SDK_ENDPOINTS.map((e) => e.method));
    expect(methods).toEqual(new Set(["GET", "POST", "PUT", "PATCH", "DELETE"]));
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
    expect(findTool("GetForm")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetForm")?.inputSchema.safeParse({ ...APP, id: "f1" }).success).toBe(true);
    expect(findTool("ListComponents")?.inputSchema.safeParse({ ...APP, maxResults: 500 }).success).toBe(false);
    expect(findTool("ListComponents")?.inputSchema.safeParse({ ...APP, maxResults: 10 }).success).toBe(true);
    expect(
      findTool("GetCodegenJob")?.inputSchema.safeParse({
        appId: "not-an-app-id",
        environmentName: "dev",
        id: "j1",
      }).success
    ).toBe(false);
    expect(findTool("GetCodegenJob")?.inputSchema.safeParse({ ...APP, id: "j1" }).success).toBe(true);
    expect(findTool("ExchangeCodeForToken")?.inputSchema.safeParse({ provider: "other" }).success).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ entities: [{ id: "t1" }], nextToken: "n" }));
    const client = new AmplifyUiBuilderClient({ fetch });

    const res = await callTool("ListThemes", { ...APP, maxResults: 2 }, client);

    expect((res as JsonObject).nextToken).toBe("n");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/app/d1234567890/environment/dev/themes?maxResults=2`);
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AmplifyUiBuilderClient({ fetch });

    await expect(callTool("CreateForm", { ...APP }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
