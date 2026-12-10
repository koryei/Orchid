/**
 * Request and response model types for the Chaingateway.io API
 * (`apisguru-apis-chaingateway.io-1.0-openapi`), derived from the OpenAPI
 * component schemas. Pure type declarations: erased at runtime.
 */

/** Nested cipher parameters of an exported key store. */
export interface Cipherparams {
  iv: string;
}

/** Scrypt key derivation parameters of an exported key store. */
export interface Kdfparams {
  dklen: number;
  n: number;
  p: number;
  r: number;
  salt: string;
}

/** Encrypted key material of an exported key store. */
export interface Crypto {
  cipher: string;
  cipherparams: Cipherparams;
  ciphertext: string;
  kdf: string;
  kdfparams: Kdfparams;
  mac: string;
}

/** Decrypted key store content accepted by `POST /importAddress`. */
export interface Content {
  address: string;
  crypto: Crypto;
  id: string;
  version: number;
}

/** An ethereum address entry returned by `POST /listAddresses`. */
export interface Address {
  ethereumaddress: string;
}

/** A transaction entry returned by `POST /getTransactions`. */
export interface Transaction {
  amount: string;
  block_number: string;
  contract_address: string;
  from: string;
  gas: string;
  gas_price: string;
  to: string;
  token_decimals: string;
  token_name: string;
  token_supply: string;
  token_symbol: string;
  txid: string;
  type: string;
}

/** A failed instant payment notification entry. */
export interface FailedIpn {
  action: string;
  amount: string;
  contractaddress: string;
  ethereumaddress: string;
  id: string;
  timestamp: string;
  url: string;
}

/** A subscription/IPN entry. */
export interface Ipn {
  contractaddress: string;
  ethereumaddress: string;
  url: string;
}

/** `POST /clearAddress` request body. */
export interface ClearAddressRequest {
  ethereumaddress: string;
  newaddress: string;
  password: string;
}

/** `POST /clearAddress` response body. */
export interface ClearAddressResponse {
  amount: number;
  ethereumaddress: string;
  gas: number;
  newaddress: string;
  ok: boolean;
  total: string;
  txid: string;
}

/** `POST /deleteAddress` request body. */
export interface DeleteAddressRequest {
  ethereumaddress: string;
  password: string;
}

/** `POST /deleteAddress` response body. */
export interface DeleteAddressResponse {
  deleted: boolean;
  ethereumaddress: string;
  ok: boolean;
}

/** `POST /exportAddress` request body. */
export interface ExportAddressRequest {
  ethaddress: string;
  password: string;
}

/** `POST /exportAddress` response body. */
export interface ExportAddressResponse {
  content: string;
  filename: string;
  ok: boolean;
}

/** `POST /getBlock` request body. */
export interface GetBlockRequest {
  block: string;
}

/** `POST /getBlock` response body. */
export interface GetBlockResponse {
  block_number: string;
  difficulty: string;
  gas_limit: string;
  gas_used: string;
  hash: string;
  miner: string;
  ok: boolean;
  parent_hash: string;
  size_in_bytes: string;
  time_stamp: string;
  transactions_count: string;
}

/** `POST /getEthereumBalance` request body. */
export interface GetEthereumBalanceRequest {
  ethereumaddress: string;
}

/** `POST /getEthereumBalance` response body. */
export interface GetEthereumBalanceResponse {
  balance: number;
  ethereumaddress: string;
  ok: boolean;
}

/** `POST /getExchangeRate` request body. */
export interface GetExchangeRateRequest {
  currency: string;
}

/** `POST /getExchangeRate` response body. */
export interface GetExchangeRateResponse {
  currency: string;
  ok: boolean;
  rate: number;
}

/** `POST /getGasPrice` response body. */
export interface GetGasPriceResponse {
  gasprice: number;
  ok: boolean;
}

/** `POST /getLastBlockNumber` response body. */
export interface GetLastBlockNumberResponse {
  blocknumber: number;
  ok: boolean;
}

/** `POST /getToken` request body. */
export interface GetTokenRequest {
  contractaddress: string;
}

/** `POST /getToken` response body. */
export interface GetTokenResponse {
  contractaddress: string;
  decimals: number;
  name: string;
  ok: boolean;
  supply: number;
  symbol: string;
}

/** `POST /getTokenBalance` request body. */
export interface GetTokenBalanceRequest {
  contractaddress: string;
  ethereumaddress: string;
}

/** `POST /getTokenBalance` response body. */
export interface GetTokenBalanceResponse {
  balance: number;
  contractaddress: string;
  ethereumaddress: string;
  ok: boolean;
}

/** `POST /getTransactions` request body. */
export interface GetTransactionsRequest {
  txid: string;
}

/** `POST /getTransactions` response body. */
export interface GetTransactionsResponse {
  ok: boolean;
  transactions: Transaction[];
}

/** `POST /importAddress` request body. */
export interface ImportAddressRequest {
  content: Content;
  filename: string;
  password: string;
}

/** `POST /importAddress` response body. */
export interface ImportAddressResponse {
  ethaddress: string;
  filename: string;
  ok: boolean;
}

/** `POST /listAddresses` response body. */
export interface ListAddressesResponse {
  addresses: Address[];
  ok: boolean;
}

/** `POST /listFailedIPNs` response body. */
export interface ListFailedIPNsResponse {
  failed_ipns: FailedIpn[];
  ok: boolean;
}

/** `POST /listSubscribedAddresses` response body. */
export interface ListSubscribedAddressesResponse {
  ipns: Ipn[];
  ok: boolean;
}

/** `POST /newAddress` request body. */
export interface NewAddressRequest {
  password: string;
}

/** `POST /newAddress` response body. */
export interface NewAddressResponse {
  ethereumaddress: string;
  ok: boolean;
  password: string;
}

/** `POST /resendFailedIPN` request body. */
export interface ResendFailedIPNRequest {
  id: number;
}

/** `POST /resendFailedIPN` response body. */
export interface ResendFailedIPNResponse {
  id: number;
  ok: boolean;
}

/** `POST /sendEthereum` request body. */
export interface SendEthereumRequest {
  amount: number;
  from: string;
  password: string;
  to: string;
}

/** `POST /sendEthereum` response body. */
export interface SendEthereumResponse {
  amount: string;
  from: string;
  ok: boolean;
  to: string;
  txid: string;
}

/** `POST /sendToken` request body. */
export interface SendTokenRequest {
  amount: number;
  contractaddress: string;
  from: string;
  identifier: string;
  password: string;
  to: string;
}

/** `POST /sendToken` response body. */
export interface SendTokenResponse {
  amount: number;
  contractaddress: string;
  from: string;
  identifier: string;
  ok: boolean;
  to: string;
  txid: string;
}

/** `POST /subscribeAddress` request body. */
export interface SubscribeAddressRequest {
  contractaddress: string;
  ethereumaddress: string;
  url: string;
}

/** `POST /subscribeAddress` response body. */
export interface SubscribeAddressResponse {
  contractaddress: string;
  ethereumaddress: string;
  ok: boolean;
  url: string;
}

/** `POST /unsubscribeAddress` request body. */
export interface UnsubscribeAddressRequest {
  contractaddress: string;
  ethereumaddress: string;
  url: string;
}

/** `POST /unsubscribeAddress` response body. */
export interface UnsubscribeAddressResponse {
  contractaddress: string;
  deleted: boolean;
  ethereumaddress: string;
  ok: boolean;
  url: string;
}
