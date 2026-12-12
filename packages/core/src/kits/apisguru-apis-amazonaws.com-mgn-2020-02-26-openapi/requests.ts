/**
 * Argument dispatch for the table-generated MGN methods.
 *
 * A method's positional arguments are mapped onto a request by the argument
 * template of its row: `p` binds the path parameter, `q` the query string,
 * `b` the JSON body and `o` the transport options. One sender per template
 * keeps the generated methods to a single lookup.
 */
import { type MgnHttpClient, type SendOptions } from "./transport";
import { OPS, type OperationId, type OperationRow } from "./endpoints";
import type { JsonObject, QueryOptions, RequestOptions } from "./types";

/** Sends one installed method call using the row's argument template. */
export type Sender = (
  client: MgnHttpClient,
  operationId: OperationId,
  a?: unknown,
  b?: unknown,
  c?: unknown
) => Promise<unknown>;

const ARN_PARAM = "resourceArn";

/** One sender per argument template, keyed by the template string. */
export const SENDERS: Record<string, Sender> = {
  o: (client, operationId, a) => call(client, operationId, undefined, a),
  q: (client, operationId, a, b) => call(client, operationId, { query: a as QueryOptions }, b),
  p: (client, operationId, a, b) =>
    call(client, operationId, { pathParams: { [ARN_PARAM]: String(a) } }, b),
  pb: (client, operationId, a, b, c) =>
    call(
      client,
      operationId,
      { pathParams: { [ARN_PARAM]: String(a) }, body: b as JsonObject },
      c
    ),
  pq: (client, operationId, a, b, c) =>
    call(
      client,
      operationId,
      { pathParams: { [ARN_PARAM]: String(a) }, query: { tagKeys: b as string[] } },
      c
    ),
  "": (client, operationId, a, b, c) =>
    call(client, operationId, { body: a as JsonObject, query: b as QueryOptions }, c),
};

function call(
  client: MgnHttpClient,
  operationId: OperationId,
  sendOptions: SendOptions | undefined,
  options: unknown
): Promise<unknown> {
  const row = OPS[operationId] as OperationRow;
  return client.invoke<unknown>(
    operationId,
    row[0],
    row[1],
    sendOptions,
    options as RequestOptions | undefined
  );
}

/** Runs one operation with already positional arguments. */
export function dispatchOperation(
  client: MgnHttpClient,
  operationId: OperationId,
  args: readonly unknown[]
): Promise<unknown> {
  const row = OPS[operationId] as OperationRow;
  const send = SENDERS[row[2] ?? ""] as Sender;
  const [a, b, c] = args;
  return send(client, operationId, a, b, c);
}
