import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  VpcLatticeApiError,
  VpcLatticeClient,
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

const BASE = "https://vpc-lattice.us-east-1.amazonaws.com";
const SERVICE_ID = "svc-0123456789abcdef0";
const LISTENER_ID = "listener-0123456789abcdef0";
const RULE_ID = "rule-0123456789abcdef0";
const TG_ID = "tg-0123456789abcdef0";
const ARN = "arn:aws:vpc-lattice:us-east-1:123456789012:service/svc-0123456789abcdef0";

describe("VpcLatticeClient", () => {
  test("defaults to the us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/services")).toBe(`${BASE}/services`);
    expect(new VpcLatticeClient({ region: "eu-west-1" }).buildUrl("/services")).toBe(
      "https://vpc-lattice.eu-west-1.amazonaws.com/services"
    );
    expect(createClient().origin).toBe(BASE);
  });

  test("createService POSTs the body to /services", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ id: SERVICE_ID, arn: ARN, name: "orders", status: "ACTIVE" })
    );
    const client = new VpcLatticeClient({ fetch, headers: { Authorization: "AWS4-HMAC-SHA256" } });

    const res = await client.createService({ name: "orders", authType: "AWS_IAM" });

    expect(res.id).toBe(SERVICE_ID);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/services`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ name: "orders", authType: "AWS_IAM" });
  });

  test("getService fills the path placeholder and never sends the fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: SERVICE_ID }));
    const client = new VpcLatticeClient({ fetch });

    await client.getService(SERVICE_ID);

    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/services/${SERVICE_ID}`);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
  });

  test("listRules forwards pagination query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [], nextToken: "tok-2" }));
    const client = new VpcLatticeClient({ fetch });

    const res = await client.listRules(SERVICE_ID, LISTENER_ID, { maxResults: 5, nextToken: "t1" });

    expect(res.nextToken).toBe("tok-2");
    const url = new URL(callAt(calls, 0).url);
    expect(url.pathname).toBe(`/services/${SERVICE_ID}/listeners/${LISTENER_ID}/rules`);
    expect(url.searchParams.get("maxResults")).toBe("5");
    expect(url.searchParams.get("nextToken")).toBe("t1");
  });

  test("untagResource repeats array query values and drops the fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new VpcLatticeClient({ fetch });

    await client.untagResource(ARN, ["env", "team"]);

    const url = new URL(callAt(calls, 0).url);
    expect(url.pathname).toBe(`/tags/${encodeURIComponent(ARN)}`);
    expect(url.searchParams.getAll("tagKeys")).toEqual(["env", "team"]);
    expect(url.hash).toBe("");
    expect(callAt(calls, 0).method).toBe("DELETE");
  });

  test("listAccessLogSubscriptions sends resourceIdentifier as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [] }));
    const client = new VpcLatticeClient({ fetch });

    await client.listAccessLogSubscriptions(ARN, { maxResults: 2 });

    const url = new URL(callAt(calls, 0).url);
    expect(url.pathname).toBe("/accesslogsubscriptions");
    expect(url.searchParams.get("resourceIdentifier")).toBe(ARN);
    expect(url.searchParams.get("maxResults")).toBe("2");
  });

  test("registerTargets sends the targets array as the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ successful: [] }));
    const client = new VpcLatticeClient({ fetch });

    await client.registerTargets(TG_ID, [{ id: "10.0.0.1", port: 8080 }]);

    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/targetgroups/${TG_ID}/registertargets`);
    expect(call.method).toBe("POST");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ targets: [{ id: "10.0.0.1", port: 8080 }] });
  });

  test("putResourcePolicy PUTs the policy document", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new VpcLatticeClient({ fetch });

    await client.putResourcePolicy(ARN, '{"Version":"2012-10-17"}');

    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(call.url).toBe(`${BASE}/resourcepolicy/${encodeURIComponent(ARN)}`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ policy: '{"Version":"2012-10-17"}' });
  });

  test("retries on 503 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ items: [] });
    });
    const client = new VpcLatticeClient({ fetch, maxRetries: 2 });

    const res = await client.listServices();

    expect(res.items).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws VpcLatticeApiError with the parsed body on a 400", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad input" }, 400));
    const client = new VpcLatticeClient({ fetch, maxRetries: 0 });

    let caught: unknown;
    try {
      await client.getService("nope");
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(VpcLatticeApiError);
    const apiError = caught as VpcLatticeApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).message).toBe("bad input");
    expect(calls).toHaveLength(1);
  });

  test("refuses path traversal and foreign origins", () => {
    expect(() => fillPath("/services/{serviceIdentifier}", { serviceIdentifier: "../admin" })).toThrow(
      /Unsafe path parameter/
    );
    expect(() => fillPath("/services/{serviceIdentifier}", {})).toThrow(
      /Missing path parameter: serviceIdentifier/
    );
    expect(fillPath("/services/{serviceIdentifier}", { serviceIdentifier: "svc-1" })).toBe(
      "/services/svc-1"
    );
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/services")).toBe(`${BASE}/services`);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const filled = endpoint.path
        .split("#")[0]
        ?.replace(/\{(\w+)\}/g, () => "res") as string;
      expect(new URL(client.buildUrl(filled)).origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 52 unique operations matching the OpenAPI surface", () => {
    expect(SDK_ENDPOINTS).toHaveLength(52);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(52);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(["GET", "POST", "PUT", "PATCH", "DELETE"]).toContain(endpoint.method);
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
    expect(listed).toHaveLength(52);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    expect(findTool("CreateService")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("CreateService")?.inputSchema.safeParse({ name: "orders" }).success).toBe(true);
    expect(findTool("GetService")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("GetService")?.inputSchema.safeParse({ serviceIdentifier: SERVICE_ID }).success
    ).toBe(true);
    expect(findTool("ListServices")?.inputSchema.safeParse({ maxResults: 500 }).success).toBe(false);
    expect(findTool("ListServices")?.inputSchema.safeParse({ maxResults: 10 }).success).toBe(true);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [] }));
    const client = new VpcLatticeClient({ fetch });

    const res = await callTool("ListServices", { maxResults: 2 }, client);

    expect((res as JsonObject).items).toEqual([]);
    const url = new URL(callAt(calls, 0).url);
    expect(url.pathname).toBe("/services");
    expect(url.searchParams.get("maxResults")).toBe("2");
    expect(callAt(calls, 0).method).toBe("GET");
  });

  test("handler groups body fields and keeps path parameters flat", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: RULE_ID }));
    const client = new VpcLatticeClient({ fetch });

    await callTool(
      "UpdateRule",
      { serviceIdentifier: SERVICE_ID, listenerIdentifier: LISTENER_ID, ruleIdentifier: RULE_ID, priority: 7 },
      client
    );

    const call = callAt(calls, 0);
    expect(call.method).toBe("PATCH");
    expect(call.url).toBe(
      `${BASE}/services/${SERVICE_ID}/listeners/${LISTENER_ID}/rules/${RULE_ID}`
    );
    expect(JSON.parse(call.body ?? "{}")).toEqual({ priority: 7 });
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new VpcLatticeClient({ fetch });

    await expect(callTool("CreateService", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
