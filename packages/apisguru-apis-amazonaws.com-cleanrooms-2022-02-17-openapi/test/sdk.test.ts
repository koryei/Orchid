import { describe, expect, test } from "bun:test";
import {
  CleanRoomsApiError,
  CleanRoomsClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  resolveSameOrigin,
  withQuery,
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

const BASE = "https://cleanrooms.us-east-1.amazonaws.com";
const MEMBERSHIP = "11111111-2222-3333-4444-555555555555";
const TABLE = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
const COLLAB = "99999999-8888-7777-6666-555555555555";

describe("CleanRoomsClient transport", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/collaborations")).toBe(`${BASE}/collaborations`);
    expect(new CleanRoomsClient({ region: "eu-west-1" }).endpoint).toBe(
      "https://cleanrooms.eu-west-1.amazonaws.com"
    );
    expect(new CleanRoomsClient({ baseUrl: `${BASE}/` }).endpoint).toBe(BASE);
  });

  test("listMemberships sends a GET with query params, headers and no body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ membershipSummaries: [{ id: MEMBERSHIP }], nextToken: "n2" })
    );
    const client = new CleanRoomsClient({
      fetch,
      headers: { "X-Amz-Security-Token": "session" },
    });

    const res = (await client.listMemberships({
      maxResults: 5,
      nextToken: "n1",
      status: "ACTIVE",
    })) as { nextToken?: string };

    expect(res.nextToken).toBe("n2");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/memberships?maxResults=5&nextToken=n1&status=ACTIVE`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(call.headers.get("X-Amz-Target")).toBe("CleanRoomsService.ListMemberships");
    expect(call.body).toBeUndefined();
  });

  test("path parameters are interpolated and encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ schema: { name: "orders" } }));
    const client = new CleanRoomsClient({ fetch });

    await client.getSchema(COLLAB, "orders table");

    expect(callAt(calls, 0).url).toBe(`${BASE}/collaborations/${COLLAB}/schemas/orders%20table`);
    expect(callAt(calls, 0).method).toBe("GET");
  });

  test("createMembership POSTs the JSON body to /memberships", async () => {
    const { fetch, calls } = mockFetch(() => json({ membership: { id: MEMBERSHIP } }));
    const client = new CleanRoomsClient({ fetch });

    const res = (await client.createMembership({
      collaborationIdentifier: COLLAB,
      queryLogStatus: "ENABLED",
    })) as { membership?: { id?: string } };

    expect(res.membership?.id).toBe(MEMBERSHIP);
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/memberships`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.collaborationIdentifier).toBe(COLLAB);
    expect(sent.queryLogStatus).toBe("ENABLED");
  });

  test("untagResource sends tagKeys as a repeated query parameter on DELETE", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CleanRoomsClient({ fetch });
    const arn = "arn:aws:cleanrooms:us-east-1:123456789012:membership/abc";

    await client.untagResource(arn, ["env", "team"]);

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(
      `${BASE}/tags/${encodeURIComponent(arn)}?tagKeys=env&tagKeys=team`
    );
    expect(call.body).toBeUndefined();
  });

  test("retries a 429 honouring Retry-After, then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ collaboration: { id: COLLAB } });
    });
    const client = new CleanRoomsClient({ fetch, maxRetries: 2 });

    const res = (await client.getCollaboration(COLLAB)) as { collaboration?: { id?: string } };

    expect(res.collaboration?.id).toBe(COLLAB);
    expect(calls).toHaveLength(2);
  });

  test("throws CleanRoomsApiError with parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new CleanRoomsClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteConfiguredTable(TABLE);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(CleanRoomsApiError);
    const apiError = caught as CleanRoomsApiError;
    expect(apiError.status).toBe(403);
    expect(apiError.operation).toBe("DeleteConfiguredTable");
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new CleanRoomsClient({ fetch, maxRetries: 1 });

    await expect(client.listCollaborations()).rejects.toBeInstanceOf(CleanRoomsApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the per-request timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new CleanRoomsClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getMembership(MEMBERSHIP)).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/memberships")).toBe(`${BASE}/memberships`);
  });

  test("buildPath rejects a missing path parameter", () => {
    expect(buildPath("/tags/{resourceArn}", { resourceArn: "arn:aws:s3:::b" })).toBe(
      "/tags/arn%3Aaws%3As3%3A%3A%3Ab"
    );
    expect(() => buildPath("/tags/{resourceArn}")).toThrow(/Missing required path parameter/);
  });

  test("withQuery keeps fragments last and drops empty values", () => {
    expect(withQuery("/tags/x#tagKeys", { tagKeys: ["a", "b"] })).toBe("/tags/x?tagKeys=a&tagKeys=b#tagKeys");
    expect(withQuery("/memberships", { nextToken: undefined, maxResults: 2 })).toBe(
      "/memberships?maxResults=2"
    );
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 45 unique operations covering the documented API surface", () => {
    expect(SDK_ENDPOINTS).toHaveLength(45);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(45);
    const methods = new Set(SDK_ENDPOINTS.map((e) => e.method));
    expect([...methods].sort()).toEqual(["DELETE", "GET", "PATCH", "POST"]);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const concrete = endpoint.path.replace(/\{[^}]+\}/g, "00000000-0000-0000-0000-000000000000");
      const url = new URL(client.buildUrl(concrete));
      expect(url.origin).toBe(BASE);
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
    expect(findTool("GetMembership")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("GetMembership")?.inputSchema.safeParse({ membershipIdentifier: MEMBERSHIP }).success
    ).toBe(true);
    expect(
      findTool("ListMemberships")?.inputSchema.safeParse({ maxResults: 500 }).success
    ).toBe(false);
    expect(
      findTool("ListSchemas")?.inputSchema.safeParse({
        collaborationIdentifier: COLLAB,
        schemaType: "VIEW",
      }).success
    ).toBe(false);
    expect(
      findTool("DeleteMember")?.inputSchema.safeParse({
        collaborationIdentifier: COLLAB,
        accountId: "12345",
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ configuredTable: { id: TABLE } }));
    const client = new CleanRoomsClient({ fetch });

    const res = (await callTool("GetConfiguredTable", { configuredTableIdentifier: TABLE }, client)) as {
      configuredTable?: { id?: string };
    };

    expect(res.configuredTable?.id).toBe(TABLE);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/configuredTables/${TABLE}`);
    expect(call.method).toBe("GET");
  });

  test("handler splits path params, query params and body", async () => {
    const { fetch, calls } = mockFetch(() => json({ analysisTemplateSummaries: [] }));
    const client = new CleanRoomsClient({ fetch });

    await callTool(
      "ListAnalysisTemplates",
      { membershipIdentifier: MEMBERSHIP, maxResults: 3, nextToken: "t1" },
      client
    );

    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/memberships/${MEMBERSHIP}/analysistemplates?maxResults=3&nextToken=t1`
    );
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
  });

  test("handler posts the remaining input as the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ configuredTable: { id: TABLE } }));
    const client = new CleanRoomsClient({ fetch });

    await callTool(
      "CreateConfiguredTable",
      {
        name: "orders",
        tableReference: { glue: { tableName: "orders", databaseName: "shop" } },
        allowedColumns: ["id", "total"],
        analysisMethod: "DIRECT_QUERY",
      },
      client
    );

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/configuredTables`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.name).toBe("orders");
    expect(sent.analysisMethod).toBe("DIRECT_QUERY");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CleanRoomsClient({ fetch });

    await expect(callTool("GetSchema", { collaborationIdentifier: COLLAB }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
