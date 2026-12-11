import { describe, expect, test } from "bun:test";
import { OPERATIONS, OrchidClient, SDK_ENDPOINTS } from "../src/index";

function toMethodName(operationId: string): string {
  const [head, ...rest] = operationId.split("_");
  return (head ?? "").toLowerCase() + rest.map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join("");
}

describe("operation catalogue", () => {
  test("matches the SDK endpoint manifest one-to-one", () => {
    expect(OPERATIONS.map((operation) => `${operation.method} ${operation.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
  });

  test("every operation declares its path parameters inside the template", () => {
    for (const operation of OPERATIONS) {
      const placeholders = [...operation.path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
      expect(operation.pathParams.map((param) => param.name).sort()).toEqual(placeholders.sort());
      expect(operation.query.some((param) => param.name === "api-version")).toBe(true);
    }
  });

  test("operation ids are unique and every one has a typed method", () => {
    const ids = OPERATIONS.map((operation) => operation.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    const client = new OrchidClient() as unknown as Record<string, unknown>;
    for (const operationId of ids) {
      expect(typeof client[toMethodName(operationId)]).toBe("function");
    }
  });
});
