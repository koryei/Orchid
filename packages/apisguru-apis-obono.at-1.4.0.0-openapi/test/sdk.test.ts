import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, ObonoClient, SDK_ENDPOINTS, createClient, type ClientConfig } from "../src/client.js";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp.js";

interface RecordedRequest {
  method: string;
  path: string;
  query: URLSearchParams;
  headers: Headers;
  body: string;
}

const recorded: RecordedRequest[] = [];
const stored = new Map<string, Record<string, unknown>>();
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let failuresLeft = 0;
let rateLimitedLeft = 0;

const sampleBeleg = {
  _uuid: "beleg-1",
  _href: "https://app.obono.at/api/v1/belege/beleg-1",
  JWS: "header.payload.signature",
  QR: "_R1-AT0_",
  "QR-Link": "https://app.obono.at/api/v1/export/qr/belege/beleg-1",
  "Registrierkasse-UUID": "rk-1",
  "Signaturerstellungseinheit-UUID": "see-1",
  "Beleg-Typen": ["Startbeleg"],
  "Beleg-Codes": ["START"],
  Belegdaten: { Belegnummer: "1", "Betrag-Brutto": 1000, "Betrag-Netto": 833 },
};

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (req) => {
      const url = new URL(req.url);
      const fullPath = url.pathname;
      const route = fullPath.startsWith("/api/v1") ? fullPath.slice("/api/v1".length) : fullPath;
      const body = req.method === "HEAD" ? "" : await req.text();
      recorded.push({
        method: req.method,
        path: fullPath,
        query: url.searchParams,
        headers: req.headers,
        body,
      });

      if (failuresLeft > 0) {
        failuresLeft -= 1;
        return new Response(JSON.stringify({ error: "unavailable" }), {
          status: 503,
          headers: { "Content-Type": "application/json", "Retry-After": "0" },
        });
      }
      if (rateLimitedLeft > 0) {
        rateLimitedLeft -= 1;
        return new Response(JSON.stringify({ error: "too many requests" }), {
          status: 429,
          headers: { "Content-Type": "application/json", "Retry-After": "0" },
        });
      }

      if (route === "/auth") {
        if (!req.headers.get("authorization")?.startsWith("Basic ")) {
          return Response.json({ error: "unauthorized" }, { status: 401 });
        }
        return Response.json({ accessToken: "jwt-token", registrierkasseUuid: "rk-1" });
      }
      if (route === "/belege/beleg-1") {
        return Response.json(sampleBeleg);
      }
      if (route.startsWith("/belege/")) {
        return Response.json({ error: "not found" }, { status: 404 });
      }
      if (route.startsWith("/export/")) {
        const isQr = route.startsWith("/export/qr/");
        return new Response(isQr ? "PNG-BYTES" : "col1;col2\n1;2\n", {
          status: 200,
          headers: { "Content-Type": isQr ? "image/png" : "text/csv; charset=utf-8" },
        });
      }
      if (route === "/registrierkassen/rk-1" && req.method === "GET") {
        return Response.json({ _uuid: "rk-1", "Kassen-ID": "AT0", Benutzerschluessel: "a2V5" });
      }
      if (route === "/registrierkassen/rk-1/abschluss" && req.method === "POST") {
        stored.set("abschluss", JSON.parse(body) as Record<string, unknown>);
        return new Response(null, {
          status: 201,
          headers: { Location: "/api/v1/belege/abschluss-1" },
        });
      }
      if (route === "/registrierkassen/rk-1/belege" && req.method === "GET") {
        const format = url.searchParams.get("format");
        if (format === "beleg") {
          return Response.json({ Belege: [sampleBeleg] });
        }
        return Response.json({
          "Belege-Gruppe": [
            {
              Signaturzertifikat: "cert",
              Zertifizierungsstellen: ["ca"],
              "Belege-kompakt": ["compact"],
            },
          ],
        });
      }
      if (route === "/registrierkassen/rk-1/belege/beleg-1") {
        if (req.method === "PUT") {
          const payload = JSON.parse(body) as Record<string, unknown>;
          stored.set("beleg-1", payload);
          return new Response(null, {
            status: 201,
            headers: { Location: "/api/v1/belege/beleg-1" },
          });
        }
        return Response.json(sampleBeleg);
      }
      if (route === "/registrierkassen/rk-1/dep") {
        return new Response("DEP-DATA", { status: 200, headers: { "Content-Type": "text/plain" } });
      }
      if (route === "/registrierkassen/rk-1/monatsbelege") {
        const year = url.searchParams.get("year");
        const month = url.searchParams.get("month");
        const all = [
          { "Beleg-UUID": "monats-1", Jahr: 2024, Monat: 1, "FON-Geprueft-Erfolgreich": true },
          { "Beleg-UUID": "monats-2", Jahr: 2024, Monat: 2, "FON-Geprueft-Erfolgreich": false },
        ];
        const filtered = all.filter(
          (m) =>
            (year === null || m.Jahr === Number(year)) && (month === null || m.Monat === Number(month))
        );
        return Response.json(filtered);
      }
      return Response.json({ error: "not found" }, { status: 404 });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(overrides: ClientConfig = {}): ObonoClient {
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
  test("covers all 18 OpenAPI operations with unique method/path pairs", () => {
    expect(SDK_ENDPOINTS.length).toBe(18);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(18);
    expect(keys).toContain("GET /auth");
    expect(keys).toContain("PUT /registrierkassen/{registrierkasseUuid}/belege/{belegUuid}");
    expect(keys).toContain("POST /registrierkassen/{registrierkasseUuid}/abschluss");
    expect(keys).toContain("GET /export/thermal-print/belege/{belegUuid}");
  });

  test("every SDK endpoint has a matching MCP tool with schema and handler", () => {
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(mcpKeys.size).toBe(sdkKeys.size);
    for (const key of sdkKeys) {
      expect(mcpKeys.has(key)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    expect(listTools().length).toBe(18);
  });
});

describe("auth and belege", () => {
  test("authenticates with basic auth and returns the JWT and Registrierkasse UUID", async () => {
    const res = await client({ headers: { Authorization: "Basic dXNlcjpwYXNz" } }).auth();
    expect(res.accessToken).toBe("jwt-token");
    expect(res.registrierkasseUuid).toBe("rk-1");
    expect(lastRequest().path).toBe("/auth");
  });

  test("retrieves a Beleg by UUID and preserves the /api/v1 base path", async () => {
    const beleg = await client({ baseUrl: `${baseUrl}/api/v1` }).getBelegByUuid("beleg-1");
    expect(beleg.JWS).toBe("header.payload.signature");
    expect(beleg["Beleg-Typen"]).toEqual(["Startbeleg"]);
    expect(lastRequest().path).toBe("/api/v1/belege/beleg-1");
  });

  test("raises ApiError on a missing Beleg", async () => {
    let caught: unknown;
    try {
      await client().getBelegByUuid("nope");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).status).toBe(404);
    expect((caught as ApiError).body).toEqual({ error: "not found" });
  });
});

describe("registrierkasse resources", () => {
  test("reads a Registrierkasse", async () => {
    const rk = await client().getRegistrierkasse("rk-1");
    expect(rk["Kassen-ID"]).toBe("AT0");
    expect(lastRequest().path).toBe("/registrierkassen/rk-1");
  });

  test("creates an Abschlussbeleg and exposes the Location header", async () => {
    const created = await client().createAbschluss("rk-1", {
      "Abschluss-Beginn-Datum-Uhrzeit": "2024-01-01T00:00:00Z",
      "Abschluss-Ende-Datum-Uhrzeit": "2024-01-31T23:59:59Z",
    });
    expect(created.status).toBe(201);
    expect(created.location).toBe("/api/v1/belege/abschluss-1");
    const req = lastRequest();
    expect(req.method).toBe("POST");
    expect(req.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(req.body)).toEqual({
      "Abschluss-Beginn-Datum-Uhrzeit": "2024-01-01T00:00:00Z",
      "Abschluss-Ende-Datum-Uhrzeit": "2024-01-31T23:59:59Z",
    });
  });

  test("lists Belege with format, order, pagination and Belegnummer filters", async () => {
    const result = await client().getBelege("rk-1", {
      format: "beleg",
      order: "desc",
      limit: 10,
      offset: 5,
      gte: 3,
      lte: 40,
      before: "2024-02-01T00:00:00Z",
      after: "2024-01-01T00:00:00Z",
    });
    expect(result.Belege?.[0]?._uuid).toBe("beleg-1");
    const query = lastRequest().query;
    expect(query.get("format")).toBe("beleg");
    expect(query.get("order")).toBe("desc");
    expect(query.get("limit")).toBe("10");
    expect(query.get("offset")).toBe("5");
    expect(query.get("gte")).toBe("3");
    expect(query.get("lte")).toBe("40");
    expect(query.get("before")).toBe("2024-02-01T00:00:00Z");
    expect(query.get("after")).toBe("2024-01-01T00:00:00Z");
  });

  test("lists Belege in export format and reads a single Beleg", async () => {
    const exported = await client().getBelege("rk-1", { format: "export" });
    expect(exported["Belege-Gruppe"]?.[0]?.["Belege-kompakt"]).toEqual(["compact"]);
    const single = await client().getBeleg("rk-1", "beleg-1");
    expect(single._uuid).toBe("beleg-1");
    expect(lastRequest().path).toBe("/registrierkassen/rk-1/belege/beleg-1");
  });

  test("stores a signed Beleg via PUT with the RKSV signature format payload", async () => {
    const created = await client().addBeleg("rk-1", "beleg-1", {
      Posten: [{ Bezeichnung: "Kaffee", Satz: "NORMAL", Menge: 1, NettoBetrag: 833, BruttoBetrag: 1000 }],
      Zahlungen: [{ Bezeichnung: "Bar", Betrag: 1000 }],
      "Unternehmen-ID": "ATU12345678",
      "Unternehmen-ID-Typ": "uid",
    });
    expect(created.status).toBe(201);
    expect(created.location).toBe("/api/v1/belege/beleg-1");
    const storedBeleg = stored.get("beleg-1");
    expect(storedBeleg?.Zahlungen).toEqual([{ Bezeichnung: "Bar", Betrag: 1000 }]);
    expect(lastRequest().method).toBe("PUT");
  });

  test("downloads the DEP file and filters Monatsbelege", async () => {
    const dep = await client().getDEP("rk-1");
    expect(dep.text).toBe("DEP-DATA");

    const monatsbelege = await client().getMonatsbelege("rk-1", { year: 2024, month: 2 });
    expect(monatsbelege).toHaveLength(1);
    expect(monatsbelege[0]?.["Beleg-UUID"]).toBe("monats-2");
  });
});

describe("export endpoints", () => {
  test("exports CSV with posten flag and date range", async () => {
    const result = await client().exportCsv("rk-1", {
      posten: true,
      before: "2024-02-01T00:00:00Z",
      after: "2024-01-01T00:00:00Z",
    });
    expect(result.contentType).toContain("text/csv");
    expect(result.text).toContain("col1;col2");
    const query = lastRequest().query;
    expect(query.get("posten")).toBe("true");
    expect(query.get("before")).toBe("2024-02-01T00:00:00Z");
  });

  test("covers DEP131, DEP7, GoBD and XLS exports", async () => {
    const c = client();
    expect((await c.exportDep131("rk-1")).status).toBe(200);
    expect(lastRequest().path).toBe("/export/dep131/registrierkassen/rk-1/belege");
    expect((await c.exportDep7("rk-1")).status).toBe(200);
    expect(lastRequest().path).toBe("/export/dep7/registrierkassen/rk-1/belege");
    expect((await c.exportGobd("rk-1")).status).toBe(200);
    expect(lastRequest().path).toBe("/export/gobd/registrierkassen/rk-1");
    expect((await c.exportXls("rk-1")).status).toBe(200);
    expect(lastRequest().path).toBe("/export/xls/registrierkassen/rk-1/belege");
  });

  test("exports HTML, PDF, QR and thermal print variants of a Beleg", async () => {
    const c = client();
    expect((await c.exportHtml("beleg-1")).status).toBe(200);
    expect(lastRequest().path).toBe("/export/html/belege/beleg-1");
    expect((await c.exportPdf("beleg-1")).status).toBe(200);
    expect(lastRequest().path).toBe("/export/pdf/belege/beleg-1");
    const qr = await c.exportQr("beleg-1");
    expect(qr.contentType).toBe("image/png");
    const thermal = await c.exportThermalPrint("beleg-1", {
      qr: false,
      width: 32,
      dialect: "star",
      encoding: "base64",
    });
    expect(thermal.status).toBe(200);
    const query = lastRequest().query;
    expect(query.get("qr")).toBe("false");
    expect(query.get("width")).toBe("32");
    expect(query.get("dialect")).toBe("star");
    expect(query.get("encoding")).toBe("base64");
  });
});

describe("MCP tools", () => {
  test("rejects invalid input through the strict Zod schema", () => {
    const tool = findTool("get_beleg");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ registrierkasseUuid: "rk-1" }).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ registrierkasseUuid: "rk-1", belegUuid: "b-1", extra: 1 }).success
    ).toBe(false);
    expect(tool?.inputSchema.safeParse({ registrierkasseUuid: "rk-1", belegUuid: "b-1" }).success).toBe(
      true
    );
  });

  test("enforces required query parameters on get_belege", () => {
    const tool = findTool("get_belege");
    expect(tool?.inputSchema.safeParse({ registrierkasseUuid: "rk-1" }).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ registrierkasseUuid: "rk-1", format: "invalid" }).success
    ).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ registrierkasseUuid: "rk-1", format: "uuidlist" }).success
    ).toBe(true);
  });

  test("executes tools against the SDK client", async () => {
    const c = client();
    const beleg = await callTool("get_beleg", { registrierkasseUuid: "rk-1", belegUuid: "beleg-1" }, c);
    expect(beleg).toEqual(sampleBeleg);

    const created = await callTool(
      "add_beleg",
      {
        registrierkasseUuid: "rk-1",
        belegUuid: "beleg-1",
        daten: { Notizen: ["chaos"], Storno: false },
      },
      c
    );
    expect(created).toEqual({ status: 201, location: "/api/v1/belege/beleg-1" });

    const abschluss = await callTool(
      "create_abschluss",
      {
        registrierkasseUuid: "rk-1",
        daten: {
          "Abschluss-Beginn-Datum-Uhrzeit": "2024-01-01T00:00:00Z",
          "Abschluss-Ende-Datum-Uhrzeit": "2024-01-31T23:59:59Z",
        },
      },
      c
    );
    expect(abschluss).toEqual({ status: 201, location: "/api/v1/belege/abschluss-1" });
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

describe("resilience and hardening", () => {
  test("retries on 503 and eventually succeeds", async () => {
    failuresLeft = 2;
    const beleg = await client().getBelegByUuid("beleg-1");
    failuresLeft = 0;
    expect(beleg._uuid).toBe("beleg-1");
  });

  test("retries on 429 rate limiting", async () => {
    rateLimitedLeft = 1;
    const rk = await client().getRegistrierkasse("rk-1");
    rateLimitedLeft = 0;
    expect(rk._uuid).toBe("rk-1");
  });

  test("rejects unsafe path parameters before issuing a request", async () => {
    const before = recorded.length;
    let caught: unknown;
    try {
      await client().getBelegByUuid("../../admin");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Error);
    expect((caught as Error).message).toContain("Unsafe path parameter");
    expect(recorded.length).toBe(before);
  });

  test("aborts requests that exceed the configured timeout", async () => {
    const slowFetch = ((_input: URL | RequestInfo, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as unknown as typeof globalThis.fetch;
    let caught: unknown;
    try {
      await createClient({ baseUrl, fetch: slowFetch, timeoutMs: 5, maxRetries: 0 }).getRegistrierkasse(
        "rk-1"
      );
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Error);
    expect((caught as Error).message).toContain("aborted");
  });
});
