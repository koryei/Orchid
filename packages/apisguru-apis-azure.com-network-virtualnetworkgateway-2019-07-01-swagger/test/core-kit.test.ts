import { describe, expect, test } from "bun:test";
import {
  clampDelay,
  encodeSegment,
  headerName,
  headerValue,
  noPollution,
  parseBody,
  redactSecrets,
  retryAfterMs,
  toError,
} from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetworkgateway-2019-07-01-swagger/security";
import {
  ARM,
  ROUTES,
  SDK_ENDPOINTS,
  pathParamNames,
  rowHasBody,
} from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetworkgateway-2019-07-01-swagger/routes";
import {
  ApiError,
  UnsafeInputError,
} from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetworkgateway-2019-07-01-swagger/errors";
import {
  QUERY_FIELDS,
  rowSchema,
} from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetworkgateway-2019-07-01-swagger/schemas";

function capture(run: () => unknown): unknown {
  try {
    run();
  } catch (error) {
    return error;
  }
  return undefined;
}

describe("shared operation table", () => {
  test("every row has a unique method, path and operation id", () => {
    expect(SDK_ENDPOINTS).toHaveLength(ROUTES.length);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith(ARM)).toBe(true);
      expect(["GET", "PUT", "POST", "PATCH", "DELETE"]).toContain(endpoint.method);
    }
  });

  test("path parameter names are extracted in declaration order", () => {
    expect(pathParamNames(`${ARM}/connections/{virtualNetworkGatewayConnectionName}`)).toEqual([
      "subscriptionId",
      "resourceGroupName",
      "virtualNetworkGatewayConnectionName",
    ]);
    expect(pathParamNames("/plain")).toEqual([]);
  });

  test("body rows are only the mutating operations", () => {
    ROUTES.forEach((row) => {
      if (rowHasBody(row)) {
        expect(["PUT", "PATCH", "POST"]).toContain(row[0]);
      }
    });
  });

  test("query fields are declared for the rows that accept them", () => {
    expect(Object.keys(QUERY_FIELDS).sort()).toEqual(["24", "25", "30"]);
  });
});

describe("row schemas", () => {
  test("every row schema is strict and requires a resource group", () => {
    for (let index = 0; index < ROUTES.length; index += 1) {
      const schema = rowSchema(index);
      expect(schema.safeParse({}).success).toBe(false);
      expect(schema.safeParse({ subscriptionId: "sub" }).success).toBe(false);
      expect(schema.safeParse({ resourceGroupName: "rg1", unexpected: true }).success).toBe(false);
    }
  });

  test("a body row rejects a missing body and accepts a valid one", () => {
    const tags = rowSchema(3);
    const key = { resourceGroupName: "rg1", virtualNetworkGatewayConnectionName: "c" };
    expect(tags.safeParse(key).success).toBe(false);
    expect(tags.safeParse({ ...key, body: { tags: { a: "b" } } }).success).toBe(true);
    expect(tags.safeParse({ ...key, body: { tags: { a: "b" } }, extra: 1 }).success).toBe(false);
  });

  test("optional bodies accept absence and reject wrong shapes", () => {
    const start = rowSchema(8);
    const key = { resourceGroupName: "rg1", virtualNetworkGatewayConnectionName: "c" };
    expect(start.safeParse(key).success).toBe(true);
    expect(start.safeParse({ ...key, body: { filterData: "proto 500" } }).success).toBe(true);
    expect(start.safeParse({ ...key, body: { filterData: 5 } }).success).toBe(false);
  });
});

describe("shared guards", () => {
  test("header names reject CRLF, forbidden names and invalid tokens", () => {
    expect(headerName("X-Trace")).toBe("X-Trace");
    for (const bad of ["Host", "Content-Length", "Bad Name", "X\r\nY"]) {
      expect(capture(() => headerName(bad))).toBeInstanceOf(UnsafeInputError);
    }
    expect(headerValue("ok")).toBe("ok");
    expect(capture(() => headerValue("a\r\nb"))).toBeInstanceOf(UnsafeInputError);
    expect(capture(() => headerValue("x".repeat(5000)))).toBeInstanceOf(UnsafeInputError);
  });

  test("encodeSegment keeps ordinary values and rejects hostile ones", () => {
    expect(encodeSegment("conn.S2S_v2")).toBe("conn.S2S_v2");
    expect(encodeSegment(42)).toBe("42");
    for (const bad of ["", "..", "a/b\\c", "%2e%2e", "a\u0000b", "x".repeat(300)]) {
      expect(capture(() => encodeSegment(bad))).toBeInstanceOf(UnsafeInputError);
    }
  });

  test("noPollution walks nested payloads and stops at the depth budget", () => {
    expect(capture(() => noPollution({ a: [{ b: 1 }] }))).toBeUndefined();
    const nested = JSON.parse('{"a":{"constructor":{"prototype":{"x":1}}}}') as unknown;
    expect(capture(() => noPollution(nested))).toBeInstanceOf(UnsafeInputError);
    let deep: Record<string, unknown> = {};
    const root = deep;
    for (let i = 0; i < 40; i += 1) {
      deep["next"] = {};
      deep = deep["next"] as Record<string, unknown>;
    }
    expect(capture(() => noPollution(root))).toBeInstanceOf(UnsafeInputError);
  });

  test("parseBody handles empty, text, JSON and malformed payloads", () => {
    expect(parseBody("   ", true, false)).toBeUndefined();
    expect(parseBody("plain", true, true)).toBe("plain");
    expect(parseBody('{"a":1}', true, false)).toEqual({ a: 1 });
    expect(parseBody("{bad", false, false)).toBe("{bad");
    expect(capture(() => parseBody("{bad", true, false))).toBeInstanceOf(ApiError);
  });

  test("retryAfterMs and clampDelay are bounded", () => {
    expect(retryAfterMs("3")).toBe(3000);
    expect(retryAfterMs("nope")).toBe(0);
    expect(clampDelay(10_000, 2_000)).toBe(2_000);
    expect(clampDelay(-1, 2_000)).toBe(0);
    expect(clampDelay(Number.POSITIVE_INFINITY, 2_000)).toBe(0);
  });

  test("redactSecrets hides bearer tokens and key/value secrets", () => {
    expect(redactSecrets("Authorization: Bearer abc.def")).not.toContain("abc.def");
    expect(redactSecrets("sharedKey=SuperSecret")).not.toContain("SuperSecret");
    expect(redactSecrets("plain message")).toBe("plain message");
  });

  test("toError keeps the name and redacts the message", () => {
    const plain = new Error("nothing secret");
    expect(toError(plain)).toBe(plain);
    const leaky = new Error("boom Bearer abc.def");
    leaky.name = "TypeError";
    const normalized = toError(leaky);
    expect(normalized.name).toBe("TypeError");
    expect(normalized.message).not.toContain("abc.def");
    expect(toError("string failure").message).toBe("Unknown request failure");
  });

  test("error classes keep their identity across modules", () => {
    const error = new ApiError("HTTP 400", 400, { code: "BadRequest" });
    expect(error.name).toBe("ApiError");
    expect(error.status).toBe(400);
    expect(new UnsafeInputError("bad").name).toBe("UnsafeInputError");
  });
});
