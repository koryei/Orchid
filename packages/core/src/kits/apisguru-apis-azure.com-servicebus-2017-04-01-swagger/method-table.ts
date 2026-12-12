/**
 * Implementation of the typed convenience methods of the Service Bus SDK.
 *
 * It installs one short forwarding method per operation on the client
 * prototype, so the dispatcher stays the only place that knows about transport
 * details and every operation has exactly one definition: its route row.
 */
import type { OrchidClient } from "./client";

interface Dispatcher {
  call<T>(operationId: string, params: object, body?: unknown, options?: object): Promise<T>;
}

/** `Head_SomeOperation` becomes the method name `headSomeOperation`. */
export function methodName(operationId: string): string {
  const [head = "", ...rest] = operationId.split("_");
  return head.charAt(0).toLowerCase() + head.slice(1) + rest.join("");
}

/** Install one forwarding method per route row on the client prototype. */
export function installMethods(prototype: object, rows: readonly (readonly string[])[]): void {
  const target = prototype as Record<string, unknown>;
  for (const [method, , operationId = ""] of rows) {
    const name = methodName(operationId);
    if (typeof target[name] === "function") {
      continue;
    }
    if (method === "GET" || method === "DELETE") {
      target[name] = function (this: Dispatcher, params: object = {}, options?: object): Promise<unknown> {
        return this.call(operationId, params, undefined, options);
      };
    } else if (operationId.endsWith("CheckNameAvailability")) {
      target[name] = function (
        this: Dispatcher,
        params: { name?: unknown },
        options?: object
      ): Promise<unknown> {
        return this.call(operationId, params, { name: params.name }, options);
      };
    } else {
      target[name] = function (
        this: Dispatcher,
        params: object,
        body?: unknown,
        options?: object
      ): Promise<unknown> {
        const payload = body ?? (operationId.includes("Regenerate") ? params : undefined);
        return this.call(operationId, params, payload, options);
      };
    }
  }
}

/** The client the methods are installed on. */
export type InstalledOn = OrchidClient;
