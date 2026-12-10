import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  RamApiError,
  RamClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, resolveSameOrigin, stripFragment } from "../src/url";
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

const BASE = "https://ram.us-east-1.amazonaws.com";

describe("RamClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/listpermissions")).toBe(`${BASE}/listpermissions`);
    expect(new RamClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://ram.eu-west-1.amazonaws.com/"
    );
  });

  test("getResourceShares POSTs JSON and returns the parsed shares", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ resourceShares: [{ name: "team-share", status: "ACTIVE" }], nextToken: "n2" })
    );
    const client = new RamClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.getResourceShares({
      resourceOwner: "SELF",
      maxResults: 10,
      nextToken: "n1",
    });

    expect(res.resourceShares?.[0]?.name).toBe("team-share");
    expect(res.nextToken).toBe("n2");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/getresourceshares?maxResults=10&nextToken=n1`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.resourceOwner).toBe("SELF");
  });

  test("deleteResourceShare sends the ARN as a query parameter on a DELETE request", async () => {
    const { fetch, calls } = mockFetch(() => json({ returnValue: true }));

    const res = await new RamClient({ fetch }).deleteResourceShare({
      resourceShareArn: "arn:aws:ram:us-east-1:123456789012:resource-share/abc",
      clientToken: "tok",
    });

    expect(res.returnValue).toBe(true);
    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(
      `${BASE}/deleteresourceshare?resourceShareArn=arn%3Aaws%3Aram%3Aus-east-1%3A123456789012%3Aresource-share%2Fabc&clientToken=tok`
    );
    expect(call.body).toBeUndefined();
  });

  test("deletePermissionVersion puts both required query parameters in the URL", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ returnValue: true, permissionStatus: "DELETING" })
    );

    const res = await new RamClient({ fetch }).deletePermissionVersion({
      permissionArn: "arn:aws:ram::123456789012:permission/p1",
      permissionVersion: 3,
    });

    expect(res.permissionStatus).toBe("DELETING");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/deletepermissionversion?permissionArn=arn%3Aaws%3Aram%3A%3A123456789012%3Apermission%2Fp1&permissionVersion=3`
    );
    expect(call.method).toBe("DELETE");
  });

  test("promoteResourceShareCreatedFromPolicy targets the fragment-free path", async () => {
    const { fetch, calls } = mockFetch(() => json({ returnValue: true }));

    const res = await new RamClient({ fetch }).promoteResourceShareCreatedFromPolicy({
      resourceShareArn: "arn:aws:ram:us-east-1:123456789012:resource-share/xyz",
    });

    expect(res.returnValue).toBe(true);
    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(url.pathname).toBe("/promoteresourcesharecreatedfrompolicy");
    expect(url.searchParams.get("resourceShareArn")).toBe(
      "arn:aws:ram:us-east-1:123456789012:resource-share/xyz"
    );
    expect(call.method).toBe("POST");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ returnValue: true });
    });
    const client = new RamClient({ fetch, maxRetries: 2 });

    const res = await client.enableSharingWithAwsOrganization();

    expect(res.returnValue).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("throws RamApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );

    let caught: unknown;
    try {
      await new RamClient({ fetch }).tagResource({ tags: [{ key: "team", value: "core" }] });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(RamApiError);
    const apiError = caught as RamApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new RamClient({ fetch, maxRetries: 1 });

    await expect(client.listResourceTypes()).rejects.toBeInstanceOf(RamApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new RamClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.getPermission({ permissionArn: "arn:aws:ram::1:permission/p" })
    ).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new RamClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.createResourceShare({ name: "aborted-share" })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/listpermissions")).toBe(`${BASE}/listpermissions`);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe(stripFragment(endpoint.path));
    }
  });

  test("appendQuery drops empty values and preserves fragments", () => {
    expect(appendQuery("/x", { a: undefined })).toBe("/x");
    expect(appendQuery("/x", { a: "1", b: 2 })).toBe("/x?a=1&b=2");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 34 unique operations across POST and DELETE", () => {
    expect(SDK_ENDPOINTS).toHaveLength(34);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(34);
    const methods = new Set(SDK_ENDPOINTS.map((e) => e.method));
    expect([...methods].sort()).toEqual(["DELETE", "POST"]);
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
    expect(findTool("GetResourceShares")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetResourceShares")?.inputSchema.safeParse({ resourceOwner: "SELF" }).success).toBe(
      true
    );
    expect(
      findTool("GetResourceShares")?.inputSchema.safeParse({ resourceOwner: "EVERYONE" }).success
    ).toBe(false);
    expect(findTool("ListPermissions")?.inputSchema.safeParse({ maxResults: 5000 }).success).toBe(
      false
    );
    expect(findTool("TagResource")?.inputSchema.safeParse({ tags: [{ key: "" }] }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ principals: [{ id: "123456789012", external: false }], nextToken: "p2" })
    );
    const client = new RamClient({ fetch });

    const res = await callTool("ListPrincipals", { resourceOwner: "SELF", maxResults: 5 }, client);

    const principals = (res as { principals?: Array<{ id?: string }> }).principals;
    expect(principals?.[0]?.id).toBe("123456789012");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/listprincipals?maxResults=5`);
    expect(call.method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new RamClient({ fetch });

    await expect(callTool("GetPermission", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
