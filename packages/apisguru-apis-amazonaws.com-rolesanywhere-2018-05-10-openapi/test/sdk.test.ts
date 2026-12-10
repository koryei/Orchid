import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  RolesAnywhereApiError,
  RolesAnywhereClient,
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

const BASE = "https://rolesanywhere.us-east-1.amazonaws.com";
const PROFILE_ID = "11111111-2222-3333-4444-555555555555";
const TRUST_ANCHOR_ID = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
const CRL_ID = "99999999-8888-7777-6666-555555555555";
const PROFILE_ARN = "arn:aws:rolesanywhere:us-east-1:123456789012:profile/p1";

describe("URL helpers", () => {
  test("splitTemplate separates the documented fragment into query keys", () => {
    expect(splitTemplate("/ListTagsForResource#resourceArn")).toEqual({
      path: "/ListTagsForResource",
      fragmentKeys: ["resourceArn"],
    });
    expect(splitTemplate("/profiles")).toEqual({ path: "/profiles", fragmentKeys: [] });
  });

  test("fillPath substitutes and encodes path parameters", () => {
    expect(fillPath("/crl/{crlId}", { crlId: CRL_ID })).toBe(`/crl/${CRL_ID}`);
    expect(fillPath("/tags/{resourceArn}", { resourceArn: "arn:aws:s3:::b" })).toBe(
      "/tags/arn%3Aaws%3As3%3A%3A%3Ab"
    );
    expect(() => fillPath("/crl/{crlId}", {})).toThrow(/Missing required path/);
  });

  test("encodePathParam rejects traversal and control-character payloads", () => {
    expect(encodePathParam("ok-name")).toBe("ok-name");
    expect(() => encodePathParam("..")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("../etc/passwd")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\r\nInjected: 1")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\\b")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("")).toThrow(/Empty path parameter/);
  });

  test("appendQuery drops empty values and expands arrays", () => {
    expect(appendQuery("/profiles", { nextToken: undefined, pageSize: undefined })).toBe(
      "/profiles"
    );
    expect(appendQuery("/profiles", { pageSize: 5 })).toBe("/profiles?pageSize=5");
    expect(appendQuery("/tags/x", { tagKeys: ["a", "b"] })).toBe("/tags/x?tagKeys=a&tagKeys=b");
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/profiles")).toBe(`${BASE}/profiles`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });
});

describe("RolesAnywhereClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/profiles")).toBe(`${BASE}/profiles`);
    expect(new RolesAnywhereClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://rolesanywhere.eu-west-1.amazonaws.com/"
    );
  });

  test("getProfile GETs the templated path and returns the profile", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ profile: { profileId: PROFILE_ID, name: "p1", enabled: true } })
    );
    const client = new RolesAnywhereClient({ fetch, headers: { "X-Amz-Security-Token": "s" } });

    const res = await client.getProfile({ profileId: PROFILE_ID });

    expect(res.profile?.name).toBe("p1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/profile/${PROFILE_ID}`);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
  });

  test("createProfile POSTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ profile: { profileId: PROFILE_ID } }, 201));
    const client = new RolesAnywhereClient({ fetch });
    const roleArn = "arn:aws:iam::123456789012:role/r1";

    await client.createProfile({ name: "p1", roleArns: [roleArn], durationSeconds: 900 });

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/profiles`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.name).toBe("p1");
    expect(sent.durationSeconds).toBe(900);
    expect(sent.roleArns).toEqual([roleArn]);
  });

  test("listProfiles forwards pagination as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ profiles: [{ name: "p1" }], nextToken: "t2" }));
    const client = new RolesAnywhereClient({ fetch });

    const res = await client.listProfiles({ nextToken: "t1", pageSize: 10 });

    expect(res.nextToken).toBe("t2");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/profiles?nextToken=t1&pageSize=10`);
    expect(call.body).toBeUndefined();
  });

  test("listProfiles with no input sends no query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ profiles: [] }));
    const client = new RolesAnywhereClient({ fetch });

    await client.listProfiles();

    expect(callAt(calls, 0).url).toBe(`${BASE}/profiles`);
  });

  test("updateCrl PATCHes the path id and body", async () => {
    const { fetch, calls } = mockFetch(() => json({ crl: { crlId: CRL_ID } }));
    const client = new RolesAnywhereClient({ fetch });

    await client.updateCrl({ crlId: CRL_ID, name: "revoked" });

    const call = callAt(calls, 0);
    expect(call.method).toBe("PATCH");
    expect(call.url).toBe(`${BASE}/crl/${CRL_ID}`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.name).toBe("revoked");
    expect(sent.crlId).toBeUndefined();
  });

  test("disableTrustAnchor POSTs to the nested action path with no body", async () => {
    const { fetch, calls } = mockFetch(() => json({ trustAnchor: { trustAnchorId: TRUST_ANCHOR_ID } }));
    const client = new RolesAnywhereClient({ fetch });

    await client.disableTrustAnchor({ trustAnchorId: TRUST_ANCHOR_ID });

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/trustanchor/${TRUST_ANCHOR_ID}/disable`);
    expect(call.body).toBeUndefined();
  });

  test("listTagsForResource passes the fragment parameter as query", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: [{ key: "env", value: "prod" }] }));
    const client = new RolesAnywhereClient({ fetch });

    const res = await client.listTagsForResource({ resourceArn: PROFILE_ARN });

    expect(res.tags?.[0]?.value).toBe("prod");
    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(url.pathname).toBe("/ListTagsForResource");
    expect(url.searchParams.get("resourceArn")).toBe(PROFILE_ARN);
  });

  test("listTagsForResource refuses to omit the required fragment parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new RolesAnywhereClient({ fetch });

    await expect(
      client.listTagsForResource({ resourceArn: undefined as unknown as string })
    ).rejects.toThrow(/Missing required query parameter: resourceArn/);
    expect(calls).toHaveLength(0);
  });

  test("untagResource POSTs tag keys as a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new RolesAnywhereClient({ fetch });

    await client.untagResource({ resourceArn: PROFILE_ARN, tagKeys: ["k1", "k2"] });

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/UntagResource`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.tagKeys).toEqual(["k1", "k2"]);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ profiles: [] });
    });
    const client = new RolesAnywhereClient({ fetch, maxRetries: 2 });

    const res = await client.listProfiles();

    expect(res.profiles).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws RolesAnywhereApiError with the parsed body on a 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "denied", __type: "AccessDeniedException" }, 403)
    );
    const client = new RolesAnywhereClient({ fetch });

    let caught: unknown;
    try {
      await client.getCrl({ crlId: CRL_ID });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(RolesAnywhereApiError);
    const apiError = caught as RolesAnywhereApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new RolesAnywhereClient({ fetch, maxRetries: 1 });

    await expect(client.getProfile({ profileId: PROFILE_ID })).rejects.toBeInstanceOf(
      RolesAnywhereApiError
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
    const client = new RolesAnywhereClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listCrls()).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new RolesAnywhereClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.listSubjects()).rejects.toThrow();
  });

  test("every endpoint path resolves onto the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const parts = splitTemplate(endpoint.path);
      const concrete = fillPath(parts.path, {
        crlId: CRL_ID,
        profileId: PROFILE_ID,
        trustAnchorId: TRUST_ANCHOR_ID,
        subjectId: PROFILE_ID,
      });
      const url = new URL(client.buildUrl(concrete));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 28 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(28);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(28);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("contains every documented path and method pair", () => {
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const expected of [
      "POST /profiles",
      "GET /profiles",
      "POST /trustanchors",
      "GET /trustanchors",
      "DELETE /crl/{crlId}",
      "GET /crl/{crlId}",
      "PATCH /crl/{crlId}",
      "DELETE /profile/{profileId}",
      "GET /profile/{profileId}",
      "PATCH /profile/{profileId}",
      "DELETE /trustanchor/{trustAnchorId}",
      "GET /trustanchor/{trustAnchorId}",
      "PATCH /trustanchor/{trustAnchorId}",
      "POST /crl/{crlId}/disable",
      "POST /profile/{profileId}/disable",
      "POST /trustanchor/{trustAnchorId}/disable",
      "POST /crl/{crlId}/enable",
      "POST /profile/{profileId}/enable",
      "POST /trustanchor/{trustAnchorId}/enable",
      "GET /subject/{subjectId}",
      "POST /crls",
      "GET /crls",
      "GET /subjects",
      "GET /ListTagsForResource#resourceArn",
      "PATCH /put-notifications-settings",
      "PATCH /reset-notifications-settings",
      "POST /TagResource",
      "POST /UntagResource",
    ]) {
      expect(keys.has(expected)).toBe(true);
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
    expect(findTool("GetProfile")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetProfile")?.inputSchema.safeParse({ profileId: PROFILE_ID }).success).toBe(
      true
    );
    expect(findTool("GetProfile")?.inputSchema.safeParse({ profileId: "nope" }).success).toBe(false);
    expect(findTool("CreateProfile")?.inputSchema.safeParse({ name: "p1" }).success).toBe(false);
    expect(
      findTool("CreateProfile")
        ?.inputSchema.safeParse({ name: "p1", roleArns: ["not-an-arn"] }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: [{ key: "env", value: "prod" }] }));
    const client = new RolesAnywhereClient({ fetch });

    const res = await callTool("ListTagsForResource", { resourceArn: PROFILE_ARN }, client);

    expect((res as { tags?: Array<{ key: string }> }).tags?.[0]?.key).toBe("env");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(new URL(call.url).searchParams.get("resourceArn")).toBe(PROFILE_ARN);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new RolesAnywhereClient({ fetch });

    await expect(callTool("GetProfile", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
