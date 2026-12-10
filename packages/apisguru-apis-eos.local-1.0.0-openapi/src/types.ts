/**
 * Types for the EOSIO Net API (1.0.0).
 *
 * The OpenAPI document declares no `required` fields, so every documented
 * property is optional here while keeping the full documented shape.
 */

/** Base58 encoded EOSIO public key (`EOS…`, `PUB_R1_…`, `PUB_K1_…`, `PUB_WA_…`). */
export type PublicKey = string;

/** Base58 encoded EOSIO cryptographic signature (`SIG_R1_…`, `SIG_K1_…`, `SIG_WA_…`). */
export type Signature = string;

/** Hex encoded sha256 digest. */
export type Sha256 = string;

/** Date/time string in the format `YYYY-MM-DDTHH:MM:SS.sss`. */
export type DateTimeSeconds = string;

/** Handshake payload exchanged with a peer node. */
export interface HandshakeMessage {
  /** Agent name. */
  agent?: string;
  /** Chain id the peer is on. */
  chain_id?: Sha256;
  /** Generation number. */
  generation?: number;
  /** Id of the peer head block. */
  head_id?: Sha256;
  /** Head block number. */
  head_num?: number;
  /** Peer public key. */
  key?: PublicKey;
  /** Id of the last irreversible block. */
  last_irreversible_block_id?: Sha256;
  /** Last irreversible block number. */
  last_irreversible_block_num?: number;
  /** Incremental value above a computed base. */
  network_version?: number;
  /** Node id. */
  node_id?: Sha256;
  /** Operating system name. */
  os?: string;
  /** IP address or URL of the peer. */
  p2p_address?: string;
  /** Handshake signature. */
  sig?: Signature;
  /** Handshake timestamp. */
  time?: DateTimeSeconds;
  /** Handshake token. */
  token?: Sha256;
}

/** Connection status of a peer. */
export interface PeerConnectionStatus {
  /** True if the peer is connecting, otherwise false. */
  connecting?: boolean;
  /** Detailed information about the connection. */
  last_handshake?: HandshakeMessage;
  /** The IP address or URL of the peer. */
  peer?: string;
  /** True if the peer is syncing, otherwise false. */
  syncing?: boolean;
}

/** Body of `POST /net/connect`. */
export interface ConnectRequest {
  /** The endpoint to connect to, expressed as either IP address or URL. */
  endpoint: string;
}

/** Body of `POST /net/disconnect`. */
export interface DisconnectRequest {
  /** The endpoint to disconnect from, expressed as either IP address or URL. */
  endpoint: string;
}

/** Body of `POST /net/status`. */
export interface StatusRequest {
  /** The endpoint to get the status for, expressed as either IP address or URL. */
  endpoint: string;
}
