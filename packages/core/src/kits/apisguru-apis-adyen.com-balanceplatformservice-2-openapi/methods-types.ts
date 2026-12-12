/**
 * Typed SDK method surface for the Balance Platform client.
 *
 * Merges with the client class: the methods themselves are installed at
 * runtime from the endpoint table, so the surface always matches the manifest.
 */
import type { BalancePlatformClient } from "./transport";
import type {
  AccountHolder,
  AccountHolderInfo,
  AccountHolderUpdateRequest,
  BalanceAccount,
  BalanceAccountInfo,
  BalanceAccountUpdateRequest,
  BalancePlatform,
  BalanceSweepConfigurationsResponse,
  CreateSweepConfigurationV2,
  GetTaxFormResponse,
  PaginatedAccountHoldersResponse,
  PaginatedBalanceAccountsResponse,
  PaginatedGetCardOrderItemResponse,
  PaginatedGetCardOrderResponse,
  PaginatedPaymentInstrumentsResponse,
  PaymentInstrumentGroup,
  PaymentInstrumentGroupInfo,
  RequestOptions,
  SweepConfigurationV2,
  UpdateSweepConfigurationV2,
} from "./models";
import type {
  BankAccountIdentificationValidationRequest,
  CapitalGrantAccount,
  GetNetworkTokenResponse,
  GrantOffer,
  GrantOffers,
  ListNetworkTokensResponse,
  PaymentInstrument,
  PaymentInstrumentInfo,
  PaymentInstrumentRevealInfo,
  PaymentInstrumentRevealRequest,
  PaymentInstrumentRevealResponse,
  PaymentInstrumentUpdateRequest,
  PinChangeRequest,
  PinChangeResponse,
  PublicKeyResponse,
  RevealPinRequest,
  RevealPinResponse,
  TransactionRule,
  TransactionRuleInfo,
  TransactionRuleResponse,
  TransactionRulesResponse,
  TransferRouteRequest,
  TransferRouteResponse,
  UpdateNetworkTokenRequest,
  UpdatePaymentInstrument,
} from "./models-2";

export type {
  BankAccountIdentificationValidationRequest,
  CapitalGrantAccount,
  GetNetworkTokenResponse,
  GrantOffer,
  GrantOffers,
  ListNetworkTokensResponse,
  PaymentInstrument,
  PaymentInstrumentInfo,
  PaymentInstrumentRevealInfo,
  PaymentInstrumentRevealRequest,
  PaymentInstrumentRevealResponse,
  PaymentInstrumentUpdateRequest,
  PinChangeRequest,
  PinChangeResponse,
  PublicKeyResponse,
  RevealPinRequest,
  RevealPinResponse,
  TransactionRule,
  TransactionRuleInfo,
  TransactionRuleResponse,
  TransactionRulesResponse,
  TransferRouteRequest,
  TransferRouteResponse,
  UpdateNetworkTokenRequest,
  UpdatePaymentInstrument,
} from "./models-2";

/** Typed method surface installed on every client instance. */
export interface BalancePlatformClientMethods {
  createAccountHolder(body: AccountHolderInfo, request?: RequestOptions): Promise<AccountHolder>;
  getAccountHolder(id: string, request?: RequestOptions): Promise<AccountHolder>;
  updateAccountHolder(
    id: string,
    body: AccountHolderUpdateRequest,
    request?: RequestOptions
  ): Promise<AccountHolder>;
  getAllBalanceAccountsOfAccountHolder(
    id: string,
    query?: { offset?: number; limit?: number },
    request?: RequestOptions
  ): Promise<PaginatedBalanceAccountsResponse>;
  getTaxForm(
    id: string,
    query: { formType: "US1099k" | "US1099nec"; year: number },
    request?: RequestOptions
  ): Promise<GetTaxFormResponse>;
  createBalanceAccount(body: BalanceAccountInfo, request?: RequestOptions): Promise<BalanceAccount>;
  getAllSweepsForBalanceAccount(
    balanceAccountId: string,
    query?: { offset?: number; limit?: number },
    request?: RequestOptions
  ): Promise<BalanceSweepConfigurationsResponse>;
  createSweep(
    balanceAccountId: string,
    body: CreateSweepConfigurationV2,
    request?: RequestOptions
  ): Promise<SweepConfigurationV2>;
  deleteSweep(balanceAccountId: string, sweepId: string, request?: RequestOptions): Promise<void>;
  getSweep(
    balanceAccountId: string,
    sweepId: string,
    request?: RequestOptions
  ): Promise<SweepConfigurationV2>;
  updateSweep(
    balanceAccountId: string,
    sweepId: string,
    body: UpdateSweepConfigurationV2,
    request?: RequestOptions
  ): Promise<SweepConfigurationV2>;
  getBalanceAccount(id: string, request?: RequestOptions): Promise<BalanceAccount>;
  updateBalanceAccount(
    id: string,
    body: BalanceAccountUpdateRequest,
    request?: RequestOptions
  ): Promise<BalanceAccount>;
  getPaymentInstrumentsLinkedToBalanceAccount(
    id: string,
    query?: { offset?: number; limit?: number; status?: string },
    request?: RequestOptions
  ): Promise<PaginatedPaymentInstrumentsResponse>;
  getBalancePlatform(id: string, request?: RequestOptions): Promise<BalancePlatform>;
  getAllAccountHoldersUnderBalancePlatform(
    id: string,
    query?: { offset?: number; limit?: number },
    request?: RequestOptions
  ): Promise<PaginatedAccountHoldersResponse>;
  listCardOrders(
    query?: {
      id?: string;
      cardManufacturingProfileId?: string;
      status?: string;
      txVariantCode?: string;
      createdSince?: string;
      createdUntil?: string;
      lockedSince?: string;
      lockedUntil?: string;
      serviceCenter?: string;
      offset?: number;
      limit?: number;
    },
    request?: RequestOptions
  ): Promise<PaginatedGetCardOrderResponse>;
  getCardOrderItems(
    id: string,
    query?: { offset?: number; limit?: number },
    request?: RequestOptions
  ): Promise<PaginatedGetCardOrderItemResponse>;
  getGrantAccount(id: string, request?: RequestOptions): Promise<CapitalGrantAccount>;
  getAllAvailableGrantOffers(
    query: { accountHolderId: string },
    request?: RequestOptions
  ): Promise<GrantOffers>;
  getGrantOffer(grantOfferId: string, request?: RequestOptions): Promise<GrantOffer>;
  getNetworkToken(
    networkTokenId: string,
    request?: RequestOptions
  ): Promise<GetNetworkTokenResponse>;
  updateNetworkToken(
    networkTokenId: string,
    body: UpdateNetworkTokenRequest,
    request?: RequestOptions
  ): Promise<void>;
  createPaymentInstrumentGroup(
    body: PaymentInstrumentGroupInfo,
    request?: RequestOptions
  ): Promise<PaymentInstrumentGroup>;
  getPaymentInstrumentGroup(
    id: string,
    request?: RequestOptions
  ): Promise<PaymentInstrumentGroup>;
  getAllTransactionRulesForPaymentInstrumentGroup(
    id: string,
    request?: RequestOptions
  ): Promise<TransactionRulesResponse>;
  createPaymentInstrument(
    body: PaymentInstrumentInfo,
    request?: RequestOptions
  ): Promise<PaymentInstrument>;
  revealDataOfPaymentInstrument(
    body: PaymentInstrumentRevealRequest,
    request?: RequestOptions
  ): Promise<PaymentInstrumentRevealResponse>;
  getPaymentInstrument(id: string, request?: RequestOptions): Promise<PaymentInstrument>;
  updatePaymentInstrument(
    id: string,
    body: PaymentInstrumentUpdateRequest,
    request?: RequestOptions
  ): Promise<UpdatePaymentInstrument>;
  listNetworkTokens(id: string, request?: RequestOptions): Promise<ListNetworkTokensResponse>;
  getPanOfPaymentInstrument(
    id: string,
    request?: RequestOptions
  ): Promise<PaymentInstrumentRevealInfo>;
  getAllTransactionRulesForPaymentInstrument(
    id: string,
    request?: RequestOptions
  ): Promise<TransactionRulesResponse>;
  changeCardPin(body: PinChangeRequest, request?: RequestOptions): Promise<PinChangeResponse>;
  revealCardPin(body: RevealPinRequest, request?: RequestOptions): Promise<RevealPinResponse>;
  getPublicKey(
    query?: { purpose?: string; format?: string },
    request?: RequestOptions
  ): Promise<PublicKeyResponse>;
  createTransactionRule(
    body: TransactionRuleInfo,
    request?: RequestOptions
  ): Promise<TransactionRule>;
  deleteTransactionRule(
    transactionRuleId: string,
    request?: RequestOptions
  ): Promise<TransactionRule>;
  getTransactionRule(
    transactionRuleId: string,
    request?: RequestOptions
  ): Promise<TransactionRuleResponse>;
  updateTransactionRule(
    transactionRuleId: string,
    body: TransactionRuleInfo,
    request?: RequestOptions
  ): Promise<TransactionRule>;
  calculateTransferRoutes(
    body: TransferRouteRequest,
    request?: RequestOptions
  ): Promise<TransferRouteResponse>;
  validateBankAccountIdentification(
    body: BankAccountIdentificationValidationRequest,
    request?: RequestOptions
  ): Promise<void>;
}

/** The complete client type: transport core plus the generated method surface. */
export type BalancePlatformSdk = BalancePlatformClient & BalancePlatformClientMethods;
