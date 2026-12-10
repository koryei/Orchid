import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  SsoOidcApiError,
  SsoOidcClient,
  appendQuery,
  createClient,
  encodePathParam,
  endpointPath,
  fillPath,
  resolveSameOrigin,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "../src/mcp";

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

const BASE = "https://oidc.us-east-1.amazonaws.com";
const CLIENT_ID = "client-abc123";
const CLIENT_SECRET = "secret-xyz789";
const DEVICE_GRANT = "urn:ietf:params:oauth:grant-type:device_code";

describe("URL helpers", () => {
  test("fillPath substitutes and encodes path parameters", () => {
    expect(fillPath("/client/{id}", { id: "c1" })).toBe("/client/c1");
    expect(() => fillPath("/client/{id}", {})).toThrow(/Missing required path/);
  });

  test("encodePathParam rejects traversal and control-character payloads", () => {
    expect(encodePathParam("token")).toBe("token");
    expect(() => encodePathParam("..")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("../etc/passwd")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\r\nInjected: 1")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\\b")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("")).toThrow(/Empty path parameter/);
  });

  test("appendQuery drops empty values and expands arrays", () => {
    expect(appendQuery("/token", { scope: undefined })).toBe("/token");
    expect(appendQuery("/token", { expiresIn: 5 })).toBe("/token?expiresIn=5");
    expect(appendQuery("/token", { scope: ["a", "b"] })).toBe("/token?scope=a&scope=b");
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/token")).toBe(`${BASE}/token`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });
});

describe("SsoOidcClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/token")).toBe(`${BASE}/token`);
    expect(new SsoOidcClient({ region: "eu-west-1" }).buildUrl("/token")).toBe(
      "https://oidc.eu-west-1.amazonaws.com/token"
    );
  });

  test("createToken POSTs the JSON body to /token", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ accessToken: "at-1", tokenType: "BearerToken", expiresIn: 3600 })
    );
    const client = new SsoOidcClient({ fetch, headers: { "X-Amz-Security-Token": "s" } });

    const res = await client.createToken({
      clientId: CLIENT_ID,
      clientSecret: CLIENT_SECRET,
      grantType: DEVICE_GRANT,
      deviceCode: "dc-1",
      scope: ["sso:account:access"],
    });

    expect(res.accessToken).toBe("at-1");
    expect(res.expiresIn).toBe(3600);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/token`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.clientId).toBe(CLIENT_ID);
    expect(sent.deviceCode).toBe("dc-1");
    expect((sent.scope as string[])[0]).toBe("sso:account:access");
  });

  test("registerClient posts the client metadata to /client/register", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        clientId: CLIENT_ID,
        clientSecret: CLIENT_SECRET,
        clientIdIssuedAt: 1700000000,
        clientSecretExpiresAt: 1700086400,
        authorizationEndpoint: "https://portal.example.com/authorize",
        tokenEndpoint: "https://oidc.us-east-1.amazonaws.com/token",
      })
    );

    const res = await createClient({ fetch }).registerClient({
      clientName: "orchid-cli",
      clientType: "public",
      scopes: ["sso:account:access"],
    });

    expect(res.clientId).toBe(CLIENT_ID);
    expect(res.tokenEndpoint).toBe(`${BASE}/token`);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/client/register`);
    expect(call.method).toBe("POST");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.clientName).toBe("orchid-cli");
    expect(sent.clientType).toBe("public");
  });

  test("startDeviceAuthorization posts to /device_authorization and returns the codes", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        deviceCode: "dc-9",
        userCode: "ABCD-EFGH",
        verificationUri: "https://device.example.com/verify",
        verificationUriComplete: "https://device.example.com/verify?user_code=ABCD-EFGH",
        expiresIn: 600,
        interval: 5,
      })
    );

    const res = await createClient({ fetch }).startDeviceAuthorization({
      clientId: CLIENT_ID,
      clientSecret: CLIENT_SECRET,
      startUrl: "https://example.awsapps.com/start",
    });

    expect(res.userCode).toBe("ABCD-EFGH");
    expect(res.interval).toBe(5);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/device_authorization`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.startUrl).toBe("https://example.awsapps.com/start");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ deviceCode: "dc-2" });
    });
    const client = new SsoOidcClient({ fetch, maxRetries: 2 });

    const res = await client.startDeviceAuthorization({
      clientId: CLIENT_ID,
      clientSecret: CLIENT_SECRET,
      startUrl: "https://example.awsapps.com/start",
    });

    expect(res.deviceCode).toBe("dc-2");
    expect(calls).toHaveLength(2);
  });

  test("throws SsoOidcApiError with the parsed body on a 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: "authorization_pending", error_description: "pending" }, 400)
    );

    let caught: unknown;
    try {
      await createClient({ fetch }).createToken({
        clientId: CLIENT_ID,
        clientSecret: CLIENT_SECRET,
        grantType: DEVICE_GRANT,
      });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(SsoOidcApiError);
    const apiError = caught as SsoOidcApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).error).toBe("authorization_pending");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new SsoOidcClient({ fetch, maxRetries: 1 });

    await expect(
      client.registerClient({ clientName: "n", clientType: "public" })
    ).rejects.toBeInstanceOf(SsoOidcApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new SsoOidcClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.startDeviceAuthorization({
        clientId: CLIENT_ID,
        clientSecret: CLIENT_SECRET,
        startUrl: "https://example.awsapps.com/start",
      })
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
    const client = new SsoOidcClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(
      client.createToken({
        clientId: CLIENT_ID,
        clientSecret: CLIENT_SECRET,
        grantType: DEVICE_GRANT,
      })
    ).rejects.toThrow();
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares the three operations of the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(3);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /token",
      "POST /client/register",
      "POST /device_authorization",
    ]);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
    expect(endpointPath("CreateToken")).toBe("/token");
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
    expect(findTool("CreateToken")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("CreateToken")?.inputSchema.safeParse({ clientId: CLIENT_ID, clientSecret: CLIENT_SECRET })
        .success
    ).toBe(false);
    expect(
      findTool("CreateToken")?.inputSchema.safeParse({
        clientId: CLIENT_ID,
        clientSecret: CLIENT_SECRET,
        grantType: DEVICE_GRANT,
      }).success
    ).toBe(true);
    expect(
      findTool("RegisterClient")?.inputSchema.safeParse({ clientName: "n" }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ clientId: CLIENT_ID, clientSecret: CLIENT_SECRET })
    );
    const client = new SsoOidcClient({ fetch });

    const res = await callTool(
      "RegisterClient",
      { clientName: "orchid-cli", clientType: "public" },
      client
    );

    expect((res as { clientId?: string }).clientId).toBe(CLIENT_ID);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/client/register`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.clientName).toBe("orchid-cli");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SsoOidcClient({ fetch });

    await expect(callTool("StartDeviceAuthorization", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });

  test("getSharedClient memoizes the default client", () => {
    expect(getSharedClient()).toBe(getSharedClient());
  });
});
