import type { JsonObject } from "./models";

/** Lifecycle status shared by most Ritc resources. */
export type Status = "active" | "inactive";

/** Authentication type of an external credential. */
export type AuthType = "apikey" | "basic" | "none" | "oauth2";

/** Kind of channel function backing an action or trigger. */
export type ApiType = "Internal" | "REST" | "SDK";

/** HTTP verb supported by channel functions. */
export type FunctionHttpMethod = "DELETE" | "GET" | "PATCH" | "POST";

/** Serialisation of a channel function response. */
export type ResponseFormat = "Html" | "Json" | "Text" | "Xml";

/** Subscription plan of an organisation. */
export type Plan = "free" | "basic";

/** Function kind: action or trigger. */
export type FunctionType = "action" | "trigger";

/** Admin user kind. */
export type AdminUserType = "admin" | "guest";

/** Short representation of an action. */
export interface ActionShortResponse {
  readonly channelId?: string;
  readonly createdDate?: string;
  readonly description?: string;
  readonly functionId?: string;
  readonly id?: string;
  readonly modifiedDate?: string;
  readonly name?: string;
  readonly status?: Status;
}

/** Full representation of an action. */
export interface ActionFullResponse {
  readonly channelId?: number;
  readonly codes?: JsonObject;
  readonly createdDate?: string;
  readonly description?: string;
  readonly functionId?: string;
  readonly id?: number;
  readonly modifiedDate?: string;
  readonly name?: string;
  readonly parameters?: JsonObject;
  readonly status?: Status;
}

/** Action creation and update payload. */
export interface ActionInput {
  readonly name: string;
  readonly channelId: number;
  readonly functionId: string;
  readonly codes?: JsonObject;
  readonly desc?: string;
  readonly parameters?: JsonObject;
}

/** App representation. */
export interface AppResponse {
  readonly apiKey?: string;
  readonly createdDate?: string;
  readonly description?: string;
  readonly id?: string;
  readonly modifiedDate?: string;
  readonly name?: string;
  readonly status?: Status;
}

/** App creation and update payload. */
export interface AppInput {
  readonly desc?: string;
  readonly name?: string;
}

/** App channel assignment. */
export interface AppChannelResponse {
  readonly channelId?: number;
  readonly createdDate?: string;
  readonly id?: number;
  readonly status?: Status;
  readonly userId?: number;
}

/** External credentials attached to an app channel. */
export interface AppExternalCredentialsResponse {
  readonly authType?: AuthType;
  readonly channel_id?: string;
  readonly credentials?: JsonObject;
  readonly id?: string;
  readonly name?: string;
}

/** External credentials creation and update payload. */
export interface AppExternalCredentialsInput {
  readonly authType?: AuthType;
  readonly channel_id?: string;
  readonly credentials?: JsonObject;
  readonly name?: string;
}

/** Channel representation. */
export interface ChannelResponse {
  readonly description?: string;
  readonly functions?: FunctionResponse[];
  readonly id?: string;
  readonly name?: string;
  readonly type?: JsonObject;
}

/** Channel creation payload. */
export interface ChannelInput {
  readonly description?: string;
  readonly functions?: JsonObject[];
  readonly id?: string;
  readonly name?: string;
  readonly type?: JsonObject;
}

/** Parameter consumed by a channel function. */
export interface RequestParameter {
  readonly description?: string;
  readonly fieldType?: string;
  readonly label?: string;
  readonly name?: string;
  readonly schema?: JsonObject;
}

/** Channel function representation. */
export interface FunctionResponse {
  readonly apiType?: ApiType;
  readonly description?: string;
  readonly endpoint?: string;
  readonly httpMethod?: FunctionHttpMethod;
  readonly id?: string;
  readonly name?: string;
  readonly requestParameters?: RequestParameter[];
  readonly responseFormat?: ResponseFormat;
  readonly type?: FunctionType;
}

/** Channel function creation payload. */
export interface FunctionInput {
  readonly apiType?: ApiType;
  readonly desc?: string;
  readonly endpoint?: string;
  readonly httpMethod?: FunctionHttpMethod;
  readonly name?: string;
  readonly requestParameters?: RequestParameter[];
  readonly responseFormat?: ResponseFormat;
  readonly type?: FunctionType;
}

/** Organisation representation. */
export interface OrgResponse {
  readonly createdDate?: string;
  readonly id?: string;
  readonly modifiedDate?: string;
  readonly name?: string;
  readonly plan?: Plan;
  readonly planCat?: JsonObject;
  readonly status?: string;
  readonly type?: JsonObject;
}

/** Organisation creation payload. */
export interface OrgInput {
  readonly name: string;
  readonly desc?: string;
  readonly type?: string;
}

/** Short representation of a trigger. */
export interface TriggerShortResponse {
  readonly channelId?: number;
  readonly createdDate?: string;
  readonly description?: string;
  readonly functionId?: string;
  readonly id?: number;
  readonly modifiedDate?: string;
  readonly name?: string;
  readonly status?: Status;
}

/** Full representation of a trigger. */
export interface TriggerFullResponse {
  readonly channelId?: number;
  readonly codes?: JsonObject;
  readonly createdDate?: string;
  readonly description?: string;
  readonly functionId?: string;
  readonly id?: number;
  readonly modifiedDate?: string;
  readonly name?: string;
  readonly parameters?: JsonObject;
  readonly status?: Status;
}

/** Trigger creation and update payload. */
export interface TriggerInput {
  readonly name: string;
  readonly channelId: number;
  readonly functionId: string;
  readonly codes?: JsonObject;
  readonly desc?: string;
  readonly parameters?: JsonObject;
}

/** Short representation of a rule. */
export interface RuleShortResponse {
  readonly createdDate?: string;
  readonly description?: string;
  readonly id?: number;
  readonly modifiedDate?: string;
  readonly name?: string;
  readonly status?: Status;
}

/** Full representation of a rule. */
export interface RuleFullResponse {
  readonly actions?: ActionShortResponse[];
  readonly createdDate?: string;
  readonly description?: string;
  readonly id?: number;
  readonly modifiedDate?: string;
  readonly name?: string;
  readonly status?: Status;
  readonly triggers?: TriggerShortResponse[];
}

/** Rule creation and update payload. */
export interface RuleInput {
  readonly actionIds?: string;
  readonly description?: string;
  readonly name?: string;
  readonly status?: Status;
  readonly triggerIds?: string;
}

/** Result of running a rule. */
export interface RuleResults {
  readonly id?: string;
  readonly name?: string;
  readonly type?: FunctionType;
}

/** Initial data forwarded when running rules. */
export interface RuleGroupRunInput {
  readonly [key: string]: unknown;
}

/** App user representation. */
export interface AppUserResponse {
  readonly createdDate?: string;
  readonly description?: string;
  readonly id?: string;
  readonly modifiedDate?: string;
  readonly name?: string;
  readonly status?: Status;
}

/** App user creation and update payload. */
export interface AppUserInput {
  readonly config?: JsonObject;
  readonly name?: string;
  readonly password?: string;
}

/** Admin user representation. */
export interface AdminUserResponse {
  readonly createdDate?: string;
  readonly email?: string;
  readonly id?: number;
  readonly modifiedDate?: string;
  readonly name?: string;
  readonly status?: Status;
}

/** Admin user creation and update payload. */
export interface AdminUserInput {
  readonly email?: string;
  readonly password?: string;
  readonly type?: AdminUserType;
}

/** Channel membership of an app user. */
export interface UserChannel {
  readonly channelId?: number;
  readonly userId?: number;
}

/** Authorisation URL handed back by the authenticate endpoint. */
export interface AuthorizeUrlResponse {
  readonly url?: string;
}
