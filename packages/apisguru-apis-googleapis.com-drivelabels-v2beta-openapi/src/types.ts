/**
 * Type definitions for the Drive Labels API (v2beta).
 *
 * Generated from the OpenAPI 3.0 description at
 * specs/valid/apisguru-apis-googleapis.com-drivelabels-v2beta-openapi.json.
 */

/** Query parameters shared by every Drive Labels operation. */
export interface CommonParams {
  /** V1 error format ("1" or "2"). */
  dollarXgafv?: "1" | "2";
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response: json, media or proto. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. Identifies the project and provides quota. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns the response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary string used for quota purposes (max 40 characters). */
  quotaUser?: string;
  /** Upload protocol for media (raw, multipart). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media (media, multipart). */
  uploadType?: string;
}

/** The view of a Label that is returned. */
export type LabelView = "LABEL_VIEW_BASIC" | "LABEL_VIEW_FULL";

/** A role a principal can hold on a Label. */
export type LabelRole = "LABEL_ROLE_UNSPECIFIED" | "READER" | "APPLIER" | "ORGANIZER" | "EDITOR";

/** How an applied Label is copied along with a Drive item. */
export type CopyMode = "COPY_MODE_UNSPECIFIED" | "DO_NOT_COPY" | "ALWAYS_COPY" | "COPY_APPLIABLE";

/** The lifecycle state of a Label, Field or Choice. */
export type LifecycleState = "STATE_UNSPECIFIED" | "UNPUBLISHED_DRAFT" | "PUBLISHED" | "DISABLED" | "DELETED";

/** The type of a Label. */
export type LabelType = "LABEL_TYPE_UNSPECIFIED" | "SHARED" | "ADMIN" | "GOOGLE_APP";

/** Date format used when rendering a date Field value. */
export type DateFormatType = "DATE_FORMAT_UNSPECIFIED" | "LONG_DATE" | "SHORT_DATE";

/** An RGBA color. */
export interface Color {
  alpha?: number;
  blue?: number;
  green?: number;
  red?: number;
}

/** A calendar date. */
export interface DateValue {
  day?: number;
  month?: number;
  year?: number;
}

/** Colors derived from a badge configuration. */
export interface BadgeColors {
  backgroundColor?: Color;
  foregroundColor?: Color;
  soloColor?: Color;
}

/** Badge configuration of a Label or Choice. */
export interface BadgeConfig {
  color?: Color;
  priorityOverride?: string;
}

/** Policy that governs how a disabled object is treated in the UI. */
export interface LifecycleDisabledPolicy {
  hideInSearch?: boolean;
  showInApply?: boolean;
}

/** The lifecycle of a Label, Field or Choice. */
export interface Lifecycle {
  disabledPolicy?: LifecycleDisabledPolicy;
  hasUnpublishedChanges?: boolean;
  state?: LifecycleState;
}

/** Whether a Label component is locked. */
export interface LockStatus {
  locked?: boolean;
}

/** A user reference. */
export interface UserInfo {
  person?: string;
}

/** Basic properties of a Label. */
export interface LabelProperties {
  description?: string;
  title?: string;
}

/** Capabilities a user has on applied Label metadata. */
export interface LabelAppliedCapabilities {
  canApply?: boolean;
  canRead?: boolean;
  canRemove?: boolean;
}

/** Behavior of a Label when applied to Drive items. */
export interface LabelAppliedLabelPolicy {
  copyMode?: CopyMode;
}

/** UI display hints for a Label. */
export interface LabelDisplayHints {
  disabled?: boolean;
  hiddenInSearch?: boolean;
  priority?: string;
  shownInApply?: boolean;
}

/** Capabilities a user has when editing a Label. */
export interface LabelSchemaCapabilities {
  canDelete?: boolean;
  canDisable?: boolean;
  canEnable?: boolean;
  canUpdate?: boolean;
}

/** A Label, the taxonomy that can be applied to Drive items. */
export interface Label {
  appliedCapabilities?: LabelAppliedCapabilities;
  appliedLabelPolicy?: LabelAppliedLabelPolicy;
  createTime?: string;
  creator?: UserInfo;
  customer?: string;
  disableTime?: string;
  disabler?: UserInfo;
  displayHints?: LabelDisplayHints;
  fields?: Field[];
  id?: string;
  labelType?: LabelType;
  learnMoreUri?: string;
  lifecycle?: Lifecycle;
  lockStatus?: LockStatus;
  name?: string;
  properties?: LabelProperties;
  publishTime?: string;
  publisher?: UserInfo;
  revisionCreateTime?: string;
  revisionCreator?: UserInfo;
  revisionId?: string;
  schemaCapabilities?: LabelSchemaCapabilities;
}

/** Capabilities related to a Field on applied metadata. */
export interface FieldAppliedCapabilities {
  canRead?: boolean;
  canSearch?: boolean;
  canWrite?: boolean;
}

/** Capabilities related to a Field when editing it. */
export interface FieldSchemaCapabilities {
  canDelete?: boolean;
  canDisable?: boolean;
  canEnable?: boolean;
  canUpdate?: boolean;
}

/** UI display hints for a Field. */
export interface FieldDisplayHints {
  disabled?: boolean;
  hiddenInSearch?: boolean;
  required?: boolean;
  shownInApply?: boolean;
}

/** Options for a multi-valued variant of an associated field type. */
export interface FieldListOptions {
  maxEntries?: number;
}

/** Basic properties of a Field. */
export interface FieldProperties {
  displayName?: string;
  insertBeforeField?: string;
  required?: boolean;
}

/** Options for the date Field type. */
export interface FieldDateOptions {
  dateFormat?: string;
  dateFormatType?: DateFormatType;
  maxValue?: DateValue;
  minValue?: DateValue;
}

/** Options for the integer Field type. */
export interface FieldIntegerOptions {
  maxValue?: string;
  minValue?: string;
}

/** Options for the text Field type. */
export interface FieldTextOptions {
  maxLength?: number;
  minLength?: number;
}

/** Basic properties of a Selection Choice. */
export interface FieldSelectionOptionsChoiceProperties {
  badgeConfig?: BadgeConfig;
  description?: string;
  displayName?: string;
  insertBeforeChoice?: string;
}

/** Capabilities related to a Choice on applied metadata. */
export interface FieldSelectionOptionsChoiceAppliedCapabilities {
  canRead?: boolean;
  canSearch?: boolean;
  canSelect?: boolean;
}

/** UI display hints for a Selection Choice. */
export interface FieldSelectionOptionsChoiceDisplayHints {
  badgeColors?: BadgeColors;
  badgePriority?: string;
  darkBadgeColors?: BadgeColors;
  disabled?: boolean;
  hiddenInSearch?: boolean;
  shownInApply?: boolean;
}

/** Capabilities related to a Choice when editing it. */
export interface FieldSelectionOptionsChoiceSchemaCapabilities {
  canDelete?: boolean;
  canDisable?: boolean;
  canEnable?: boolean;
  canUpdate?: boolean;
}

/** A Selection Choice. */
export interface FieldSelectionOptionsChoice {
  appliedCapabilities?: FieldSelectionOptionsChoiceAppliedCapabilities;
  createTime?: string;
  creator?: UserInfo;
  disableTime?: string;
  disabler?: UserInfo;
  displayHints?: FieldSelectionOptionsChoiceDisplayHints;
  id?: string;
  lifecycle?: Lifecycle;
  lockStatus?: LockStatus;
  properties?: FieldSelectionOptionsChoiceProperties;
  publishTime?: string;
  publisher?: UserInfo;
  schemaCapabilities?: FieldSelectionOptionsChoiceSchemaCapabilities;
  updateTime?: string;
  updater?: UserInfo;
}

/** Options for the selection Field type. */
export interface FieldSelectionOptions {
  choices?: FieldSelectionOptionsChoice[];
  listOptions?: FieldListOptions;
}

/** Options for the user Field type. */
export interface FieldUserOptions {
  listOptions?: FieldListOptions;
}

/** A Field defines a piece of metadata that may be set on a Drive item. */
export interface Field {
  appliedCapabilities?: FieldAppliedCapabilities;
  createTime?: string;
  creator?: UserInfo;
  dateOptions?: FieldDateOptions;
  disableTime?: string;
  disabler?: UserInfo;
  displayHints?: FieldDisplayHints;
  id?: string;
  integerOptions?: FieldIntegerOptions;
  lifecycle?: Lifecycle;
  lockStatus?: LockStatus;
  properties?: FieldProperties;
  publisher?: UserInfo;
  queryKey?: string;
  schemaCapabilities?: FieldSchemaCapabilities;
  selectionOptions?: FieldSelectionOptions;
  textOptions?: FieldTextOptions;
  updateTime?: string;
  updater?: UserInfo;
  userOptions?: FieldUserOptions;
}

/** Limits for the date Field type. */
export interface DateLimits {
  maxValue?: DateValue;
  minValue?: DateValue;
}

/** Limits for the integer Field type. */
export interface IntegerLimits {
  maxValue?: string;
  minValue?: string;
}

/** Limits for the long text Field type. */
export interface LongTextLimits {
  maxLength?: number;
  minLength?: number;
}

/** Limits for list-variant of a Field type. */
export interface ListLimits {
  maxEntries?: number;
}

/** Limits for the selection Field type. */
export interface SelectionLimits {
  listLimits?: ListLimits;
  maxChoices?: number;
  maxDeletedChoices?: number;
  maxDisplayNameLength?: number;
  maxIdLength?: number;
}

/** Limits for the text Field type. */
export interface TextLimits {
  maxLength?: number;
  minLength?: number;
}

/** Limits for the user Field type. */
export interface UserLimits {
  listLimits?: ListLimits;
}

/** Limits governing the structure of a Field. */
export interface FieldLimits {
  dateLimits?: DateLimits;
  integerLimits?: IntegerLimits;
  longTextLimits?: LongTextLimits;
  maxDescriptionLength?: number;
  maxDisplayNameLength?: number;
  maxIdLength?: number;
  selectionLimits?: SelectionLimits;
  textLimits?: TextLimits;
  userLimits?: UserLimits;
}

/** Limits governing the structure of a Label. */
export interface LabelLimits {
  fieldLimits?: FieldLimits;
  maxDeletedFields?: number;
  maxDescriptionLength?: number;
  maxDraftRevisions?: number;
  maxFields?: number;
  maxTitleLength?: number;
  name?: string;
}

/** A permission on a Label. */
export interface LabelPermission {
  audience?: string;
  email?: string;
  group?: string;
  name?: string;
  person?: string;
  role?: LabelRole;
}

/** A Lock that can be applied to a Label, Field or Choice. */
export interface LabelLockCapabilities {
  canViewPolicy?: boolean;
}

/** A Lock that can be applied to a Label, Field or Choice. */
export interface LabelLock {
  capabilities?: LabelLockCapabilities;
  choiceId?: string;
  createTime?: string;
  creator?: UserInfo;
  deleteTime?: string;
  fieldId?: string;
  name?: string;
  state?: "STATE_UNSPECIFIED" | "ACTIVE" | "DELETING";
}

/** Control over how write requests are executed. */
export interface WriteControl {
  requiredRevisionId?: string;
}

/** Capabilities of the authenticated user. */
export interface UserCapabilities {
  canAccessLabelManager?: boolean;
  canAdministrateLabels?: boolean;
  canCreateAdminLabels?: boolean;
  canCreateSharedLabels?: boolean;
  name?: string;
}

/** A generic empty message. */
export interface EmptyMessage {
  [key: string]: unknown;
}

/** Response for listing Labels. */
export interface ListLabelsResponse {
  labels?: Label[];
  nextPageToken?: string;
}

/** Response for listing Label locks. */
export interface ListLabelLocksResponse {
  labelLocks?: LabelLock[];
  nextPageToken?: string;
}

/** Response for listing Label permissions. */
export interface ListLabelPermissionsResponse {
  labelPermissions?: LabelPermission[];
  nextPageToken?: string;
}

/** Request to delete a Label Permission. */
export interface DeleteLabelPermissionRequest {
  name?: string;
  useAdminAccess?: boolean;
}

/** Deletes one or more Label Permissions. */
export interface BatchDeleteLabelPermissionsRequest {
  requests?: DeleteLabelPermissionRequest[];
  useAdminAccess?: boolean;
}

/** Request to update a Label Permission. */
export interface UpdateLabelPermissionRequest {
  labelPermission?: LabelPermission;
  parent?: string;
  useAdminAccess?: boolean;
}

/** Updates one or more Label Permissions. */
export interface BatchUpdateLabelPermissionsRequest {
  requests?: UpdateLabelPermissionRequest[];
  useAdminAccess?: boolean;
}

/** Response for updating one or more Label Permissions. */
export interface BatchUpdateLabelPermissionsResponse {
  permissions?: LabelPermission[];
}

/** Request to deprecate a published Label. */
export interface DisableLabelRequest {
  disabledPolicy?: LifecycleDisabledPolicy;
  languageCode?: string;
  updateMask?: string;
  useAdminAccess?: boolean;
  writeControl?: WriteControl;
}

/** Request to enable a Label. */
export interface EnableLabelRequest {
  languageCode?: string;
  useAdminAccess?: boolean;
  writeControl?: WriteControl;
}

/** Request to publish a Label. */
export interface PublishLabelRequest {
  languageCode?: string;
  useAdminAccess?: boolean;
  writeControl?: WriteControl;
}

/** Request to update the copy mode of a Label. */
export interface UpdateLabelCopyModeRequest {
  copyMode?: CopyMode;
  languageCode?: string;
  useAdminAccess?: boolean;
  view?: LabelView;
}

/** Request to create a Field within a Label. */
export interface DeltaUpdateLabelRequestCreateFieldRequest {
  field?: Field;
}

/** Request to create a Selection Choice. */
export interface DeltaUpdateLabelRequestCreateSelectionChoiceRequest {
  choice?: FieldSelectionOptionsChoice;
  fieldId?: string;
}

/** Request to delete a Field. */
export interface DeltaUpdateLabelRequestDeleteFieldRequest {
  id?: string;
}

/** Request to delete a Selection Choice. */
export interface DeltaUpdateLabelRequestDeleteSelectionChoiceRequest {
  fieldId?: string;
  id?: string;
}

/** Request to disable a Field. */
export interface DeltaUpdateLabelRequestDisableFieldRequest {
  disabledPolicy?: LifecycleDisabledPolicy;
  id?: string;
  updateMask?: string;
}

/** Request to disable a Selection Choice. */
export interface DeltaUpdateLabelRequestDisableSelectionChoiceRequest {
  disabledPolicy?: LifecycleDisabledPolicy;
  fieldId?: string;
  id?: string;
  updateMask?: string;
}

/** Request to enable a Field. */
export interface DeltaUpdateLabelRequestEnableFieldRequest {
  id?: string;
}

/** Request to enable a Selection Choice. */
export interface DeltaUpdateLabelRequestEnableSelectionChoiceRequest {
  fieldId?: string;
  id?: string;
}

/** Request to update Field properties. */
export interface DeltaUpdateLabelRequestUpdateFieldPropertiesRequest {
  id?: string;
  properties?: FieldProperties;
  updateMask?: string;
}

/** Request to change the type of a Field. */
export interface DeltaUpdateLabelRequestUpdateFieldTypeRequest {
  dateOptions?: FieldDateOptions;
  id?: string;
  integerOptions?: FieldIntegerOptions;
  selectionOptions?: FieldSelectionOptions;
  textOptions?: FieldTextOptions;
  updateMask?: string;
  userOptions?: FieldUserOptions;
}

/** Request to update Label properties. */
export interface DeltaUpdateLabelRequestUpdateLabelPropertiesRequest {
  properties?: LabelProperties;
  updateMask?: string;
}

/** Request to update Selection Choice properties. */
export interface DeltaUpdateLabelRequestUpdateSelectionChoicePropertiesRequest {
  fieldId?: string;
  id?: string;
  properties?: FieldSelectionOptionsChoiceProperties;
  updateMask?: string;
}

/** A single kind of update to apply to a Label. */
export interface DeltaUpdateLabelRequestRequest {
  createField?: DeltaUpdateLabelRequestCreateFieldRequest;
  createSelectionChoice?: DeltaUpdateLabelRequestCreateSelectionChoiceRequest;
  deleteField?: DeltaUpdateLabelRequestDeleteFieldRequest;
  deleteSelectionChoice?: DeltaUpdateLabelRequestDeleteSelectionChoiceRequest;
  disableField?: DeltaUpdateLabelRequestDisableFieldRequest;
  disableSelectionChoice?: DeltaUpdateLabelRequestDisableSelectionChoiceRequest;
  enableField?: DeltaUpdateLabelRequestEnableFieldRequest;
  enableSelectionChoice?: DeltaUpdateLabelRequestEnableSelectionChoiceRequest;
  updateField?: DeltaUpdateLabelRequestUpdateFieldPropertiesRequest;
  updateFieldType?: DeltaUpdateLabelRequestUpdateFieldTypeRequest;
  updateLabel?: DeltaUpdateLabelRequestUpdateLabelPropertiesRequest;
  updateSelectionChoiceProperties?: DeltaUpdateLabelRequestUpdateSelectionChoicePropertiesRequest;
}

/** The set of requests for updating aspects of a Label. */
export interface DeltaUpdateLabelRequest {
  languageCode?: string;
  requests?: DeltaUpdateLabelRequestRequest[];
  useAdminAccess?: boolean;
  view?: LabelView;
  writeControl?: WriteControl;
}

/** Response following Field create. */
export interface DeltaUpdateLabelResponseCreateFieldResponse {
  id?: string;
  priority?: number;
}

/** Response following Selection Choice create. */
export interface DeltaUpdateLabelResponseCreateSelectionChoiceResponse {
  fieldId?: string;
  id?: string;
}

/** Response following Field properties update. */
export interface DeltaUpdateLabelResponseUpdateFieldPropertiesResponse {
  priority?: number;
}

/** Response following Selection Choice properties update. */
export interface DeltaUpdateLabelResponseUpdateSelectionChoicePropertiesResponse {
  priority?: number;
}

/** Response following Field type update. */
export interface DeltaUpdateLabelResponseUpdateFieldTypeResponse {
  [key: string]: unknown;
}

/** Response following Label properties update. */
export interface DeltaUpdateLabelResponseUpdateLabelPropertiesResponse {
  [key: string]: unknown;
}

/** Response following Field delete. */
export interface DeltaUpdateLabelResponseDeleteFieldResponse {
  [key: string]: unknown;
}

/** Response following Choice delete. */
export interface DeltaUpdateLabelResponseDeleteSelectionChoiceResponse {
  [key: string]: unknown;
}

/** Response following Field disable. */
export interface DeltaUpdateLabelResponseDisableFieldResponse {
  [key: string]: unknown;
}

/** Response following Choice disable. */
export interface DeltaUpdateLabelResponseDisableSelectionChoiceResponse {
  [key: string]: unknown;
}

/** Response following Field enable. */
export interface DeltaUpdateLabelResponseEnableFieldResponse {
  [key: string]: unknown;
}

/** Response following Choice enable. */
export interface DeltaUpdateLabelResponseEnableSelectionChoiceResponse {
  [key: string]: unknown;
}

/** A single response from an update. */
export interface DeltaUpdateLabelResponseResponse {
  createField?: DeltaUpdateLabelResponseCreateFieldResponse;
  createSelectionChoice?: DeltaUpdateLabelResponseCreateSelectionChoiceResponse;
  deleteField?: DeltaUpdateLabelResponseDeleteFieldResponse;
  deleteSelectionChoice?: DeltaUpdateLabelResponseDeleteSelectionChoiceResponse;
  disableField?: DeltaUpdateLabelResponseDisableFieldResponse;
  disableSelectionChoice?: DeltaUpdateLabelResponseDisableSelectionChoiceResponse;
  enableField?: DeltaUpdateLabelResponseEnableFieldResponse;
  enableSelectionChoice?: DeltaUpdateLabelResponseEnableSelectionChoiceResponse;
  updateField?: DeltaUpdateLabelResponseUpdateFieldPropertiesResponse;
  updateFieldType?: DeltaUpdateLabelResponseUpdateFieldTypeResponse;
  updateLabel?: DeltaUpdateLabelResponseUpdateLabelPropertiesResponse;
  updateSelectionChoiceProperties?: DeltaUpdateLabelResponseUpdateSelectionChoicePropertiesResponse;
}

/** Response for a Label delta update. */
export interface DeltaUpdateLabelResponse {
  responses?: DeltaUpdateLabelResponseResponse[];
  updatedLabel?: Label;
}
