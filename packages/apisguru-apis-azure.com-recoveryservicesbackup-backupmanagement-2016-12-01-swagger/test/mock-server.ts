import { BackupManagementClient, type ClientOptions, type VaultParams } from "../src/client";

/** One request observed by the stateful mock server. */
export interface MockCall {
  readonly method: string;
  readonly url: string;
  readonly path: string;
  readonly authorization: string | null;
  readonly at: number;
}

/** Running stateful mock HTTP server. */
export interface MockServer {
  readonly url: string;
  readonly calls: MockCall[];
  stop(): void;
}

/** Behaviour of the mock server; `call` is the 1-based request counter. */
export type MockHandler = (request: Request, call: number) => Response | Promise<Response>;

/** Vault path parameters shared by most tests. */
export const vaultParams: VaultParams = {
  subscriptionId: "11111111-2222-3333-4444-555555555555",
  resourceGroupName: "rg-backup",
  vaultName: "vault-1",
};

/** Container path parameters shared by most tests. */
export const containerParams = {
  ...vaultParams,
  fabricName: "Azure",
  containerName: "iaasvmcontainer;vm1",
};

/** Await a real timer. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** JSON response helper. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Bind a stateful mock server on an ephemeral high port. */
export function startMock(handler: MockHandler): MockServer {
  const calls: MockCall[] = [];
  for (let attempt = 0; attempt < 25; attempt += 1) {
    const port = 20_000 + Math.floor(Math.random() * 30_000);
    try {
      const server = Bun.serve({
        port,
        hostname: "127.0.0.1",
        fetch: async (request: Request): Promise<Response> => {
          const url = new URL(request.url);
          calls.push({
            method: request.method,
            url: url.toString(),
            path: url.pathname,
            authorization: request.headers.get("Authorization"),
            at: performance.now(),
          });
          return handler(request, calls.length);
        },
      });
      return {
        url: `http://127.0.0.1:${server.port}`,
        calls,
        stop: (): void => {
          server.stop(true);
        },
      };
    } catch {
      // Port already taken: try another one.
    }
  }
  throw new Error("could not bind a mock server port");
}

/** Client pointed at a mock server. */
export function clientFor(mock: MockServer, options: ClientOptions = {}): BackupManagementClient {
  return new BackupManagementClient({ ...options, baseUrl: mock.url });
}

/** Await a promise that must reject and return the caught error. */
export async function failure(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error("expected the promise to reject");
}
