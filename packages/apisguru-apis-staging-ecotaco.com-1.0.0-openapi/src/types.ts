/**
 * Public data types of the EcoTa.co API v2 SDK.
 *
 * These declarations are erased at compile time; the SDK itself uses only
 * Web Standards (`fetch`, `URL`, `Headers`, `AbortController`).
 */

/** A decoded JSON object payload. */
export type JsonObject = Record<string, unknown>;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path template values, keyed by placeholder name. */
export type PathValues = Record<string, string | number>;

/** Address attached to a user. */
export interface Address {
  readonly id?: number;
  readonly city?: string | null;
  readonly country?: string | null;
  readonly latitude?: number | null;
  readonly longitude?: number | null;
  readonly postal_code?: number | null;
  readonly street?: string | null;
  readonly address_complement?: string | null;
  readonly label?: string | null;
  readonly type_address?: string;
  readonly company_id?: number | null;
}

/** Company relation of a user. */
export interface Company {
  readonly id?: number;
  readonly user_id?: number;
  readonly name?: string;
  readonly type_relation?: string;
}

/** The authenticated user resource. */
export interface User {
  readonly id?: number;
  readonly name?: string;
  readonly first_name?: string;
  readonly email?: string;
  readonly phone?: string;
  readonly birth_date?: string | null;
  readonly language?: string;
  readonly referral_code?: string | null;
  readonly avatar_url?: string | null;
  readonly newsletter?: string | boolean;
  readonly auth_token?: string;
  readonly addresses?: readonly Address[];
  readonly companies?: readonly Company[];
  readonly created_at?: string;
  readonly updated_at?: string;
  readonly [extra: string]: unknown;
}

/** Envelope wrapping the user resource. */
export interface UserEnvelope {
  readonly user?: User;
}

/** A payment method attached to the current user. */
export interface PaymentMethod {
  readonly method?: string;
  readonly at?: string;
  readonly to?: string;
  readonly by_id?: number;
  readonly by_type?: string;
  readonly credit_card_id?: number;
  readonly credit_card_label?: string;
}

/** Envelope of payment methods. */
export interface PaymentMethodsEnvelope {
  readonly payment_methods?: readonly PaymentMethod[];
}

/** Emergency contact for a point. */
export interface Contact {
  readonly email?: string;
  readonly first_name?: string;
  readonly last_name?: string;
  readonly phone?: string;
}

/** A start or end point of a ride. */
export interface Point {
  readonly id?: number;
  readonly ride_id?: number;
  readonly latitude?: number;
  readonly longitude?: number;
  readonly type_point?: string;
  readonly address?: string | null;
  readonly address_complement?: string | null;
  readonly postal_code?: number | null;
  readonly city?: string | null;
  readonly country?: string | null;
  readonly user_input?: string | null;
  readonly catchement_areas_id?: readonly number[];
  readonly comment?: string | null;
  readonly contacts?: readonly Contact[];
}

/** A passenger of a ride. */
export interface Passenger {
  readonly id?: number;
  readonly main?: boolean;
  readonly first_name?: string;
  readonly name?: string;
  readonly phone?: string;
  readonly email?: string;
  readonly user_id?: number;
  readonly company_relation?: number | string | null;
  readonly register?: number | boolean;
}

/** Driver summary attached to an in-progress ride. */
export interface RideDriver {
  readonly first_name?: string;
  readonly phone?: string;
  readonly latitude?: string;
  readonly longitude?: string;
}

/** Vehicle summary attached to an in-progress ride. */
export interface RideVehicle {
  readonly manufacturer?: string;
  readonly color?: string;
  readonly model?: string;
}

/** The ride resource. */
export interface Ride {
  readonly id?: number;
  readonly booking_user_id?: number;
  readonly company_id?: number | null;
  readonly requested_start?: string;
  readonly flight_number?: string | null;
  readonly train_number?: string | null;
  readonly nb_passengers?: number;
  readonly pick_up_or_tacking_out?: boolean;
  readonly comment?: string | null;
  readonly points?: readonly Point[];
  readonly passengers?: readonly Passenger[];
  readonly distance?: number | null;
  readonly driver_arrival?: string | null;
  readonly duration?: number | null;
  readonly price?: number | null;
  readonly total_price?: number | null;
  readonly real_end?: string | null;
  readonly real_start?: string | null;
  readonly refused_label?: string | null;
  readonly status?: string | null;
  readonly eta?: number;
  readonly driver?: RideDriver;
  readonly vehicle?: RideVehicle;
  readonly estimated_start?: string | null;
  readonly estimated_end?: string | null;
  readonly promotional_code_used?: string | null;
  readonly product_id?: number;
  readonly reserved_by_phone?: boolean;
  readonly created_at?: string;
  readonly updated_at?: string;
}

/** Envelope wrapping a ride. */
export interface RideEnvelope {
  readonly ride?: Ride;
}

/** A product offered by the platform. */
export interface Product {
  readonly id?: number;
  readonly name?: string;
  readonly description?: string;
  readonly product_type?: string;
}

/** Envelope wrapping a product. */
export interface ProductEnvelope {
  readonly product?: Product;
}

/** A promotional code owned by the user. */
export interface PromotionalCode {
  readonly id?: number;
  readonly status?: string;
  readonly code?: string;
  readonly label?: string;
  readonly promotional_type?: string;
  readonly value?: number;
  readonly start_date?: string;
  readonly end_date?: string;
  readonly created_at?: string;
}

/** Envelope wrapping a promotional code. */
export interface PromotionalCodeEnvelope {
  readonly promotional_code?: PromotionalCode;
}

/** A coordinate of a catchment area polygon. */
export interface Coordinate {
  readonly id?: number;
  readonly latitude?: number;
  readonly longitude?: number;
  readonly rank?: number;
}

/** A catchment area resource. */
export interface CatchementArea {
  readonly id?: number;
  readonly label?: string;
  readonly launch_at?: string;
  readonly coordinates?: readonly Coordinate[];
}

/** A GeoJSON feature. */
export interface GeoFeature {
  readonly type?: string;
  readonly geometry?: JsonObject;
  readonly properties?: JsonObject;
}

/** A GeoJSON feature collection. */
export interface GeoFeatureCollection {
  readonly type?: string;
  readonly features?: readonly GeoFeature[];
}

/** A saved credit card of the user. */
export interface CreditCard {
  readonly id?: number;
  readonly card_id?: string;
  readonly card_type?: string;
  readonly client?: string;
  readonly expire_month?: number;
  readonly expire_year?: number;
  readonly label?: string;
  readonly last4?: string;
  readonly type_transaction?: string;
  readonly user_id?: number;
}

/** Cancellation fee description. */
export interface CancelFee {
  readonly fee_percent?: number;
  readonly fee_total?: number;
  readonly message?: string;
}

/** A place returned by the autocomplete endpoint. */
export interface Place {
  readonly name?: string;
  readonly formatted_address?: string;
  readonly reference?: string;
  readonly city?: string;
  readonly country?: string;
  readonly postal_code?: string;
  readonly lat?: number;
  readonly lng?: number;
  readonly region?: string | null;
  readonly street?: string | null;
  readonly street_number?: string | null;
  readonly vicinity?: string;
}

/** Hypermedia links document returned by the root endpoints. */
export interface SirenDocument {
  readonly links?: Record<string, string>;
}
