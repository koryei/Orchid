/**
 * Business and document operations, one thin method per endpoint row.
 */
import { OrchidClientBase } from "./client-base";
import type {
  ApiResult,
  BusinessCheckParams,
  BusinessOwnershipParams,
  BusinessReportsParams,
  PuppyStatus,
  RequestBody,
  RequestOptions,
  RetrieveParams,
  StatusParams,
  UpdateFlagsParams,
  UtilityCompareParams,
} from "./types";

/** Operations over `/business/*` and `/document/*`. */
export class DocumentOperations extends OrchidClientBase {
  /** `GET /ruok` - service status check. */
  statusCheck(params: StatusParams = {}, options: RequestOptions = {}): Promise<PuppyStatus> {
    return this.call<PuppyStatus>("GET", "/ruok", { query: { askingNicely: params.askingNicely } }, options);
  }

  /** `GET /retrieve/response/{requestId}` - (re)retrieve a previous response. */
  retrieveResult(requestId: string, params: RetrieveParams = {}, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>(
      "GET",
      "/retrieve/response/{requestId}",
      { path: { requestId }, query: { payload: params.payload } },
      options
    );
  }

  /** `POST /your/configured/path/{requestId}` - push notification payload receiver. */
  notifyResult(requestId: string, body?: RequestBody, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("POST", "/your/configured/path/{requestId}", { path: { requestId }, body }, options);
  }

  /** `POST /business/international/profile` - retrieve an international business profile. */
  internationalBusinessProfile(body: RequestBody, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("POST", "/business/international/profile", { body }, options);
  }

  /** `POST /business/international/search` - search international business registers. */
  internationalBusinessSearch(body: RequestBody, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("POST", "/business/international/search", { body }, options);
  }

  /** `POST /business/ownership/query` - create a business entity and query its UBOs (AUS). */
  businessOwnershipQuery(
    body: RequestBody,
    params: BusinessOwnershipParams = {},
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.call<ApiResult>(
      "POST",
      "/business/ownership/query",
      {
        body,
        query: {
          checkType: params.checkType,
          entityCategories: params.entityCategories,
          resultLevel: params.resultLevel,
          validation: params.validation,
          generateReport: params.generateReport,
          includeHistorical: params.includeHistorical,
          onlyProfile: params.onlyProfile,
        },
      },
      options
    );
  }

  /** `POST /business/reports` - run reports against an organisation entity (AUS). */
  runBusinessReports(
    body: RequestBody,
    params: BusinessReportsParams,
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.call<ApiResult>("POST", "/business/reports", { body, query: { reportTypes: params.reportTypes } }, options);
  }

  /** `POST /business/{entityId}/verify` - run KYC/AML checks on an organisation. */
  checkOrganisation(
    entityId: string,
    params: BusinessCheckParams = {},
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.call<ApiResult>(
      "POST",
      "/business/{entityId}/verify",
      {
        path: { entityId },
        query: {
          checkType: params.checkType,
          entityCategories: params.entityCategories,
          resultLevel: params.resultLevel,
          generateReport: params.generateReport,
        },
      },
      options
    );
  }

  /** `POST /document` - create a new document object. */
  createDocument(body: RequestBody, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("POST", "/document", { body }, options);
  }

  /** `POST /document/new/compare` - create a document and compare it to another. */
  compareDocument(body: RequestBody, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("POST", "/document/new/compare", { body }, options);
  }

  /** `POST /document/new/scan` - create and OCR scan a document. */
  createScanDocument(body: RequestBody, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("POST", "/document/new/scan", { body }, options);
  }

  /** `POST /document/new/utility/process/compare` - create a document and compare utility plans. */
  createProcessIndustryUtilityDocument(
    body: RequestBody,
    params: UtilityCompareParams = {},
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.call<ApiResult>(
      "POST",
      "/document/new/utility/process/compare",
      { body, query: { planLimit: params.planLimit } },
      options
    );
  }

  /** `POST /document/new/verify` - create and verify a document. */
  verifyDocument(body: RequestBody, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("POST", "/document/new/verify", { body }, options);
  }

  /** `POST /document/search` - search for an existing document. */
  searchDocument(body: RequestBody, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("POST", "/document/search", { body }, options);
  }

  /** `DELETE /document/{documentId}` - delete a document. */
  deleteDocument(documentId: string, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("DELETE", "/document/{documentId}", { path: { documentId } }, options);
  }

  /** `GET /document/{documentId}` - retrieve document details. */
  queryDocument(documentId: string, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("GET", "/document/{documentId}", { path: { documentId } }, options);
  }

  /** `POST /document/{documentId}` - update an existing document. */
  updateDocument(
    documentId: string,
    body: RequestBody,
    params: UpdateFlagsParams = {},
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.call<ApiResult>(
      "POST",
      "/document/{documentId}",
      { path: { documentId }, body, query: { noInvalidate: params.noInvalidate } },
      options
    );
  }

  /** `GET /document/{documentId}/checks` - retrieve document verification check details. */
  queryDocumentChecks(documentId: string, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("GET", "/document/{documentId}/checks", { path: { documentId } }, options);
  }

  /** `POST /document/{documentId}/compare` - compare a document to an original. */
  updateCompareDocument(documentId: string, body: RequestBody, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("POST", "/document/{documentId}/compare", { path: { documentId }, body }, options);
  }

  /** `GET /document/{documentId}/full` - retrieve a document and its scan data. */
  queryDocumentFull(documentId: string, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("GET", "/document/{documentId}/full", { path: { documentId } }, options);
  }

  /** `POST /document/{documentId}/scan` - update and OCR scan a document. */
  updateScanDocument(documentId: string, body: RequestBody, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("POST", "/document/{documentId}/scan", { path: { documentId }, body }, options);
  }

  /** `POST /document/{documentId}/utility/process/compare` - update a document and compare plans. */
  updateProcessIndustryUtilityDocument(
    documentId: string,
    body: RequestBody,
    params: UtilityCompareParams = {},
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.call<ApiResult>(
      "POST",
      "/document/{documentId}/utility/process/compare",
      { path: { documentId }, body, query: { planLimit: params.planLimit } },
      options
    );
  }

  /** `POST /document/{documentId}/utility/process/consent` - explicit consent to switch plans. */
  updateProcessIndustryUtilityDocumentConsent(
    documentId: string,
    body: RequestBody,
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.call<ApiResult>("POST", "/document/{documentId}/utility/process/consent", { path: { documentId }, body }, options);
  }

  /** `POST /document/{documentId}/utility/process/switch` - initiate a utility plan switch. */
  updateProcessIndustryUtilityDocumentSwitch(
    documentId: string,
    body: RequestBody,
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.call<ApiResult>("POST", "/document/{documentId}/utility/process/switch", { path: { documentId }, body }, options);
  }

  /** `POST /document/{documentId}/verify` - update and verify a document. */
  updateVerifyDocument(documentId: string, body: RequestBody, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("POST", "/document/{documentId}/verify", { path: { documentId }, body }, options);
  }
}
