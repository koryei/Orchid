import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createClient, ApiError, SDK_ENDPOINTS, type ClientConfig } from "../src/client.js";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp.js";

interface RecordedRequest {
  method: string;
  path: string;
  query: URLSearchParams;
  headers: Headers;
  body: string;
}

const recorded: RecordedRequest[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let failuresLeft = 0;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (req) => {
      const url = new URL(req.url);
      const body = req.method === "HEAD" ? "" : await req.text();
      recorded.push({
        method: req.method,
        path: url.pathname,
        query: url.searchParams,
        headers: req.headers,
        body,
      });

      if (failuresLeft > 0) {
        failuresLeft -= 1;
        return new Response(JSON.stringify({ error: 503, title: "unavailable" }), {
          status: 503,
          headers: { "Content-Type": "application/json", "Retry-After": "0" },
        });
      }

      if (url.pathname === "/key" && req.method === "POST") {
        return Response.json({ status: "registered", secret: "s3cr3t" }, { status: 201 });
      }
      if (url.pathname === "/key" && req.method === "DELETE") {
        const hasCode = url.searchParams.has("code");
        return Response.json({ status: hasCode ? "done" : "pending" });
      }
      if (url.pathname.startsWith("/key/")) {
        const pk = url.pathname.slice("/key/".length);
        if (pk === "missing") {
          return Response.json({ error: 404, title: "unknown-key" }, { status: 404 });
        }
        if (req.method === "HEAD") {
          return new Response(null, { status: 200 });
        }
        if (req.method === "DELETE") {
          return Response.json({ status: url.searchParams.get("secret") === "good" ? "done" : "pending" });
        }
        if (req.method === "GET") {
          return Response.json({ status: "registered", sub: "pk-value", since: "2024-01-01T00:00:00Z" });
        }
        if (req.method === "POST" || req.method === "PUT") {
          return Response.json({ status: "confirmed" });
        }
      }
      if (url.pathname === "/login" && req.method === "POST") {
        if (!url.searchParams.has("callback")) {
          return Response.json({ error: 401, title: "aud-error" }, { status: 401 });
        }
        return Response.json({ status: "sent" });
      }
      if (url.pathname === "/scope" && req.method === "POST") {
        return Response.json({ status: "waiting", job: "job-0000000000000000" }, { status: 201 });
      }
      if (url.pathname.startsWith("/scope/")) {
        const job = url.pathname.slice("/scope/".length);
        if (job === "missing") {
          return Response.json({ error: 404, title: "unknown-job" }, { status: 404 });
        }
        if (req.method === "HEAD") {
          return new Response(null, { status: 204 });
        }
        if (req.method === "GET") {
          return Response.json({ exp: 1, field: "email", sub: "pk-value" });
        }
        if (req.method === "DELETE") {
          return Response.json({ status: "done" });
        }
        if (req.method === "POST") {
          return Response.json({ status: "confirmed" }, { status: 202 });
        }
        if (req.method === "PUT") {
          return Response.json({ status: "ready", jwt: "signed.jwt.value" });
        }
      }
      return Response.json({ error: 404, title: "not-found" }, { status: 404 });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(overrides: ClientConfig = {}) {
  return createClient({ baseUrl, maxRetries: 2, baseDelayMs: 1, ...overrides });
}

function lastRequest(): RecordedRequest {
  const req = recorded[recorded.length - 1];
  if (!req) {
    throw new Error("no request recorded");
  }
  return req;
}

describe("SDK endpoints manifest", () => {
  test("covers all 14 OpenAPI operations with unique method/path pairs", () => {
    expect(SDK_ENDPOINTS.length).toBe(14);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(14);
    expect(keys).toContain("HEAD /key/{PK}");
    expect(keys).toContain("PUT /scope/{job}");
  });

  test("every endpoint has a corresponding MCP tool", () => {
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(mcpKeys.size).toBe(sdkKeys.size);
    for (const key of sdkKeys) {
      expect(mcpKeys.has(key)).toBe(true);
    }
  });
});

describe("key lifecycle", () => {
  test("registers a key and sends the JWT body with application/jwt content type", async () => {
    const res = await client().keyRegister("header.payload.signature");
    expect(res.status).toBe("registered");
    expect(res.secret).toBe("s3cr3t");
    const req = lastRequest();
    expect(req.method).toBe("POST");
    expect(req.path).toBe("/key");
    expect(req.body).toBe("header.payload.signature");
    expect(req.headers.get("content-type")).toBe("application/jwt");
  });

  test("revokes a key with email and phone, then completes with code", async () => {
    const first = await client().keyRevokeNoSecret({ email: "a@b.co", phone: "+15551234" });
    expect(first.status).toBe("pending");
    expect(lastRequest().query.get("email")).toBe("a@b.co");
    expect(lastRequest().query.get("phone")).toBe("+15551234");

    const second = await client().keyRevokeNoSecret({ email: "a@b.co", phone: "+15551234", code: "123456" });
    expect(second.status).toBe("done");
    expect(lastRequest().query.get("code")).toBe("123456");
  });

  test("retrieves, heads, updates, binds and revokes a single key", async () => {
    const c = client();
    const details = await c.keyRetrieve("PK123");
    expect(details.sub).toBe("pk-value");
    expect(lastRequest().path).toBe("/key/PK123");

    const head = await c.keyRetrieveHead("PK123");
    expect(head.ok).toBe(true);
    expect(lastRequest().method).toBe("HEAD");

    expect((await c.keyUpdate("PK123", "jwt-update")).status).toBe("confirmed");
    expect(lastRequest().method).toBe("POST");

    expect((await c.keyBind("PK123", "jwt-bind")).status).toBe("confirmed");
    expect(lastRequest().method).toBe("PUT");

    expect((await c.keyRevoke("PK123", "good")).status).toBe("done");
    expect(lastRequest().query.get("secret")).toBe("good");
  });

  test("raises ApiError with the parsed body on 404", async () => {
    let caught: unknown;
    try {
      await client().keyRetrieve("missing");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    const apiError = caught as ApiError;
    expect(apiError.status).toBe(404);
    expect(apiError.body).toEqual({ error: 404, title: "unknown-key" });
  });
});

describe("login and scope flows", () => {
  test("pushes a login request with callback query and push token body", async () => {
    const res = await client().pushLoginRequest("https://app.example/cb", "push.jwt.token");
    expect(res.status).toBe("sent");
    const req = lastRequest();
    expect(req.path).toBe("/login");
    expect(req.query.get("callback")).toBe("https://app.example/cb");
    expect(req.body).toBe("push.jwt.token");
  });

  test("creates, confirms, updates, reads, heads and deletes a scope job", async () => {
    const c = client();
    const job = await c.signRequest("claims.jwt.token", 1);
    expect(job.status).toBe("waiting");
    expect(lastRequest().query.get("test")).toBe("1");

    expect((await c.signConfirm("job-1")).status).toBe("confirmed");
    expect((await c.signUpdate("job-1")).jwt).toBe("signed.jwt.value");
    expect((await c.signRetrieve("job-1")).field).toBe("email");
    expect((await c.signRetrieveHead("job-1")).status).toBe(204);
    expect((await c.signDelete("job-1")).status).toBe("done");
  });
});

describe("MCP tools", () => {
  test("rejects invalid input through the strict Zod schema", () => {
    const tool = findTool("key_retrieve");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ pk: "PK1", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ pk: "PK1" }).success).toBe(true);
  });

  test("executes tools against the SDK client", async () => {
    const c = client();
    const registered = await callTool("key_register", { jwt: "a.b.c" }, c);
    expect(registered).toEqual({ status: "registered", secret: "s3cr3t" });

    const details = await callTool("key_retrieve", { pk: "PK9" }, c);
    expect(details).toEqual({ status: "registered", sub: "pk-value", since: "2024-01-01T00:00:00Z" });

    const head = await callTool("sign_retrieve_head", { job: "job-9" }, c);
    expect(head).toEqual({ status: 204, ok: true });
  });

  test("throws for an unknown tool name", async () => {
    let caught: unknown;
    try {
      await callTool("does_not_exist", {}, client());
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Error);
    expect((caught as Error).message).toContain("Unknown MCP tool");
  });
});

describe("resilience", () => {
  test("retries on 503 and eventually succeeds", async () => {
    failuresLeft = 2;
    const res = await client().keyRetrieve("PK-retry");
    failuresLeft = 0;
    expect(res.status).toBe("registered");
  });

  test("rejects unsafe path parameters before issuing a request", async () => {
    const before = recorded.length;
    let caught: unknown;
    try {
      await client().keyRetrieve("../admin");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Error);
    expect((caught as Error).message).toContain("Unsafe path parameter");
    expect(recorded.length).toBe(before);
  });
});
