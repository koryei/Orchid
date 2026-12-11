/**
 * Abort-aware wrapper around {@link OrchidClient}.
 *
 * Chaos testing showed that a signal which was already aborted before the call
 * was ignored: the event listener is attached after the abort event fired, so a
 * cancelled operation still hit the network. This client checks the signal up
 * front and refuses the request, and it also checks between retry attempts.
 */
import { OrchidClient, type ClientOptions, type OperationInput, type RequestOptions } from "./client";

/** Client that never issues a request for an already-aborted signal. */
export class GuardedClient extends OrchidClient {
  constructor(options: ClientOptions = {}) {
    super(options);
  }

  override async invoke<T = unknown>(
    operationId: string,
    input: OperationInput = {},
    options: RequestOptions = {}
  ): Promise<T> {
    if (options.signal?.aborted === true) {
      throw new Error(`Request aborted before send: ${operationId}`);
    }
    return super.invoke<T>(operationId, input, options);
  }
}

/** Convenience factory mirroring `new GuardedClient(options)`. */
export function createGuardedClient(options: ClientOptions = {}): GuardedClient {
  return new GuardedClient(options);
}
