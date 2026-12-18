--
-- PostgreSQL database dump
--

\restrict ZtO9LyACiNkYaHbxS4qDeELhGdD9KCP4ttvKFZ5UmosnPHUMdOJtbBpXlgkWu1T

-- Dumped from database version 16.10
-- Dumped by pg_dump version 16.10

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: document_review_status; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.document_review_status AS ENUM (
    'submitted',
    'approved',
    'rejected'
);


ALTER TYPE public.document_review_status OWNER TO postgres;

--
-- Name: honeyflow_account_notification_category; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.honeyflow_account_notification_category AS ENUM (
    'orders',
    'delivery',
    'account',
    'offers'
);


ALTER TYPE public.honeyflow_account_notification_category OWNER TO postgres;

--
-- Name: honeyflow_account_notification_entity_type; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.honeyflow_account_notification_entity_type AS ENUM (
    'order',
    'delivery',
    'account',
    'quotation'
);


ALTER TYPE public.honeyflow_account_notification_entity_type OWNER TO postgres;

--
-- Name: honeyflow_account_status; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.honeyflow_account_status AS ENUM (
    'pending_verification',
    'pending_approval',
    'active',
    'suspended'
);


ALTER TYPE public.honeyflow_account_status OWNER TO postgres;

--
-- Name: honeyflow_account_type; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.honeyflow_account_type AS ENUM (
    'customer',
    'merchant',
    'pharmacist',
    'delivery_agent',
    'admin'
);


ALTER TYPE public.honeyflow_account_type OWNER TO postgres;

--
-- Name: honeyflow_approval_status; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.honeyflow_approval_status AS ENUM (
    'pending',
    'approved',
    'rejected'
);


ALTER TYPE public.honeyflow_approval_status OWNER TO postgres;

--
-- Name: honeyflow_delivery_assignment_status; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.honeyflow_delivery_assignment_status AS ENUM (
    'assigned',
    'preparing',
    'out_for_delivery',
    'arrived',
    'delivered',
    'cancelled'
);


ALTER TYPE public.honeyflow_delivery_assignment_status OWNER TO postgres;

--
-- Name: honeyflow_delivery_city_code; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.honeyflow_delivery_city_code AS ENUM (
    'damascus',
    'aleppo',
    'idlib',
    'daraa',
    'homs',
    'hama',
    'latakia',
    'tartus',
    'deir_ez_zor',
    'raqqa',
    'hasakah',
    'quneitra',
    'as_suwayda',
    'rif_dimashq'
);


ALTER TYPE public.honeyflow_delivery_city_code OWNER TO postgres;

--
-- Name: honeyflow_delivery_method_kind; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.honeyflow_delivery_method_kind AS ENUM (
    'standard_city',
    'intercity_refrigerated',
    'pickup'
);


ALTER TYPE public.honeyflow_delivery_method_kind OWNER TO postgres;

--
-- Name: honeyflow_order_payment_status; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.honeyflow_order_payment_status AS ENUM (
    'unpaid',
    'paid',
    'failed',
    'refunded'
);


ALTER TYPE public.honeyflow_order_payment_status OWNER TO postgres;

--
-- Name: honeyflow_order_status; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.honeyflow_order_status AS ENUM (
    'pending_confirmation',
    'cancelled',
    'fulfilled'
);


ALTER TYPE public.honeyflow_order_status OWNER TO postgres;

--
-- Name: honeyflow_payment_method_code; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.honeyflow_payment_method_code AS ENUM (
    'cash_on_delivery'
);


ALTER TYPE public.honeyflow_payment_method_code OWNER TO postgres;

--
-- Name: honeyflow_price_currency; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.honeyflow_price_currency AS ENUM (
    'SYP'
);


ALTER TYPE public.honeyflow_price_currency OWNER TO postgres;

--
-- Name: honeyflow_product_availability; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.honeyflow_product_availability AS ENUM (
    'available',
    'unavailable'
);


ALTER TYPE public.honeyflow_product_availability OWNER TO postgres;

--
-- Name: honeyflow_product_status; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.honeyflow_product_status AS ENUM (
    'draft',
    'published',
    'archived'
);


ALTER TYPE public.honeyflow_product_status OWNER TO postgres;

--
-- Name: honeyflow_product_weight_unit; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.honeyflow_product_weight_unit AS ENUM (
    'g',
    'kg',
    'ml'
);


ALTER TYPE public.honeyflow_product_weight_unit OWNER TO postgres;

--
-- Name: honeyflow_quotation_request_status; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.honeyflow_quotation_request_status AS ENUM (
    'pending_review',
    'in_review',
    'quoted',
    'closed',
    'cancelled'
);


ALTER TYPE public.honeyflow_quotation_request_status OWNER TO postgres;

--
-- Name: honeyflow_quotation_status; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.honeyflow_quotation_status AS ENUM (
    'PENDING_REVIEW',
    'READY_FOR_CUSTOMER',
    'ACCEPTED',
    'REVISION_REQUESTED',
    'REJECTED',
    'EXPIRED'
);


ALTER TYPE public.honeyflow_quotation_status OWNER TO postgres;

--
-- Name: honeyflow_support_email_notification_status; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.honeyflow_support_email_notification_status AS ENUM (
    'sent',
    'not_configured',
    'failed'
);


ALTER TYPE public.honeyflow_support_email_notification_status OWNER TO postgres;

--
-- Name: honeyflow_support_inquiry_type; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.honeyflow_support_inquiry_type AS ENUM (
    'general',
    'order_issue',
    'payment_issue',
    'quotation_inquiry',
    'delivery_issue',
    'account_inquiry',
    'complaint_suggestion',
    'other'
);


ALTER TYPE public.honeyflow_support_inquiry_type OWNER TO postgres;

--
-- Name: honeyflow_support_message_status; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.honeyflow_support_message_status AS ENUM (
    'new',
    'in_review',
    'awaiting_customer',
    'answered',
    'closed'
);


ALTER TYPE public.honeyflow_support_message_status OWNER TO postgres;

--
-- Name: honeyflow_verification_channel; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.honeyflow_verification_channel AS ENUM (
    'email',
    'phone'
);


ALTER TYPE public.honeyflow_verification_channel OWNER TO postgres;

--
-- Name: honeyflow_verification_purpose; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.honeyflow_verification_purpose AS ENUM (
    'registration',
    'password_reset'
);


ALTER TYPE public.honeyflow_verification_purpose OWNER TO postgres;

--
-- Name: honeyflow_verification_token_kind; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.honeyflow_verification_token_kind AS ENUM (
    'code',
    'reset_token'
);


ALTER TYPE public.honeyflow_verification_token_kind OWNER TO postgres;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: honeyflow_account_approvals; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.honeyflow_account_approvals (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    status public.honeyflow_approval_status DEFAULT 'pending'::public.honeyflow_approval_status NOT NULL,
    review_notes text,
    reviewed_by uuid,
    reviewed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.honeyflow_account_approvals OWNER TO postgres;

--
-- Name: honeyflow_account_notifications; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.honeyflow_account_notifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    title_ar text NOT NULL,
    title_en text NOT NULL,
    body_ar text NOT NULL,
    body_en text NOT NULL,
    read_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    category public.honeyflow_account_notification_category DEFAULT 'orders'::public.honeyflow_account_notification_category NOT NULL,
    type character varying(64) DEFAULT 'order_received'::character varying NOT NULL,
    related_entity_type public.honeyflow_account_notification_entity_type,
    related_entity_id uuid,
    event_key character varying(180)
);


ALTER TABLE public.honeyflow_account_notifications OWNER TO postgres;

--
-- Name: honeyflow_auth_rate_limits; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.honeyflow_auth_rate_limits (
    bucket_hash character varying(64) NOT NULL,
    action character varying(48) NOT NULL,
    attempt_count integer NOT NULL,
    window_started_at timestamp with time zone NOT NULL,
    expires_at timestamp with time zone NOT NULL
);


ALTER TABLE public.honeyflow_auth_rate_limits OWNER TO postgres;

--
-- Name: honeyflow_auth_sessions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.honeyflow_auth_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    token_hash character varying(64) NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    revoked_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    last_used_at timestamp with time zone,
    ip_hash character varying(64),
    user_agent character varying(512)
);


ALTER TABLE public.honeyflow_auth_sessions OWNER TO postgres;

--
-- Name: honeyflow_cart_items; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.honeyflow_cart_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    product_id uuid NOT NULL,
    quantity integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    unit_price_snapshot_syp numeric(12,2),
    CONSTRAINT honeyflow_cart_items_quantity_positive CHECK ((quantity > 0))
);


ALTER TABLE public.honeyflow_cart_items OWNER TO postgres;

--
-- Name: honeyflow_cart_merge_receipts; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.honeyflow_cart_merge_receipts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    merge_id character varying(120) NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.honeyflow_cart_merge_receipts OWNER TO postgres;

--
-- Name: honeyflow_delivery_addresses; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.honeyflow_delivery_addresses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    recipient_name character varying(160) NOT NULL,
    phone character varying(20) NOT NULL,
    city_code public.honeyflow_delivery_city_code NOT NULL,
    area character varying(160) NOT NULL,
    street character varying(240) NOT NULL,
    details text,
    is_default boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    country_code character varying(2) DEFAULT 'SY'::character varying NOT NULL,
    address_label character varying(60),
    building_apartment text,
    delivery_instructions text
);


ALTER TABLE public.honeyflow_delivery_addresses OWNER TO postgres;

--
-- Name: honeyflow_delivery_assignments; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.honeyflow_delivery_assignments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    order_id uuid NOT NULL,
    delivery_agent_id uuid NOT NULL,
    assigned_by uuid,
    status public.honeyflow_delivery_assignment_status DEFAULT 'assigned'::public.honeyflow_delivery_assignment_status NOT NULL,
    tracking_active boolean DEFAULT false NOT NULL,
    tracking_started_at timestamp with time zone,
    tracking_ended_at timestamp with time zone,
    destination_latitude double precision,
    destination_longitude double precision,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT honeyflow_delivery_assignments_dest_coords_valid CHECK ((((destination_latitude IS NULL) AND (destination_longitude IS NULL)) OR (((destination_latitude >= ('-90'::integer)::double precision) AND (destination_latitude <= (90)::double precision)) AND ((destination_longitude >= ('-180'::integer)::double precision) AND (destination_longitude <= (180)::double precision)))))
);


ALTER TABLE public.honeyflow_delivery_assignments OWNER TO postgres;

--
-- Name: honeyflow_delivery_locations; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.honeyflow_delivery_locations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    delivery_assignment_id uuid NOT NULL,
    delivery_agent_id uuid NOT NULL,
    latitude double precision NOT NULL,
    longitude double precision NOT NULL,
    accuracy double precision,
    recorded_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT honeyflow_delivery_locations_coords_valid CHECK ((((latitude >= ('-90'::integer)::double precision) AND (latitude <= (90)::double precision)) AND ((longitude >= ('-180'::integer)::double precision) AND (longitude <= (180)::double precision)) AND ((accuracy IS NULL) OR (accuracy >= (0)::double precision))))
);


ALTER TABLE public.honeyflow_delivery_locations OWNER TO postgres;

--
-- Name: honeyflow_delivery_method_routes; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.honeyflow_delivery_method_routes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    delivery_method_id uuid NOT NULL,
    destination_city_code public.honeyflow_delivery_city_code NOT NULL,
    fee_syp numeric(12,2),
    estimated_min_days integer,
    estimated_max_days integer,
    is_active boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT honeyflow_delivery_method_routes_estimate_valid CHECK ((((estimated_min_days IS NULL) OR (estimated_min_days > 0)) AND ((estimated_max_days IS NULL) OR (estimated_max_days > 0)) AND ((estimated_min_days IS NULL) OR (estimated_max_days IS NULL) OR (estimated_min_days <= estimated_max_days)))),
    CONSTRAINT honeyflow_delivery_method_routes_fee_nonnegative CHECK (((fee_syp IS NULL) OR (fee_syp >= (0)::numeric)))
);


ALTER TABLE public.honeyflow_delivery_method_routes OWNER TO postgres;

--
-- Name: honeyflow_delivery_methods; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.honeyflow_delivery_methods (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code character varying(64) NOT NULL,
    name_ar character varying(160) NOT NULL,
    name_en character varying(160) NOT NULL,
    description_ar text,
    description_en text,
    fee_syp numeric(12,2),
    currency_code public.honeyflow_price_currency DEFAULT 'SYP'::public.honeyflow_price_currency NOT NULL,
    is_active boolean DEFAULT false NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    kind public.honeyflow_delivery_method_kind,
    coverage_city_codes public.honeyflow_delivery_city_code[] DEFAULT ARRAY[]::public.honeyflow_delivery_city_code[] NOT NULL,
    origin_city_code public.honeyflow_delivery_city_code,
    is_operationally_verified boolean DEFAULT false NOT NULL,
    cold_chain_verified boolean DEFAULT false NOT NULL,
    estimated_min_days integer,
    estimated_max_days integer,
    CONSTRAINT honeyflow_delivery_methods_estimate_valid CHECK ((((estimated_min_days IS NULL) OR (estimated_min_days > 0)) AND ((estimated_max_days IS NULL) OR (estimated_max_days > 0)) AND ((estimated_min_days IS NULL) OR (estimated_max_days IS NULL) OR (estimated_min_days <= estimated_max_days)))),
    CONSTRAINT honeyflow_delivery_methods_fee_nonnegative CHECK ((fee_syp >= (0)::numeric))
);


ALTER TABLE public.honeyflow_delivery_methods OWNER TO postgres;

--
-- Name: honeyflow_delivery_pickup_locations; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.honeyflow_delivery_pickup_locations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    delivery_method_id uuid NOT NULL,
    code character varying(64) NOT NULL,
    name_ar character varying(160) NOT NULL,
    name_en character varying(160) NOT NULL,
    city_code public.honeyflow_delivery_city_code NOT NULL,
    address_ar text NOT NULL,
    address_en text NOT NULL,
    operating_hours_ar text,
    operating_hours_en text,
    eligible_customer_city_codes public.honeyflow_delivery_city_code[] DEFAULT ARRAY[]::public.honeyflow_delivery_city_code[] NOT NULL,
    is_active boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.honeyflow_delivery_pickup_locations OWNER TO postgres;

--
-- Name: honeyflow_order_items; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.honeyflow_order_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    order_id uuid NOT NULL,
    product_id uuid,
    slug character varying(140) NOT NULL,
    name_ar character varying(180) NOT NULL,
    name_en character varying(180) NOT NULL,
    image_ref text,
    unit_price_syp numeric(12,2) NOT NULL,
    quantity integer NOT NULL,
    line_total_syp numeric(12,2) NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT honeyflow_order_items_amounts_nonnegative CHECK (((unit_price_syp > (0)::numeric) AND (line_total_syp > (0)::numeric))),
    CONSTRAINT honeyflow_order_items_quantity_positive CHECK ((quantity > 0)),
    CONSTRAINT honeyflow_order_items_total_matches_quantity CHECK ((line_total_syp = (unit_price_syp * (quantity)::numeric)))
);


ALTER TABLE public.honeyflow_order_items OWNER TO postgres;

--
-- Name: honeyflow_orders; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.honeyflow_orders (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    reference character varying(32) NOT NULL,
    user_id uuid NOT NULL,
    address_id uuid,
    address_snapshot_id uuid NOT NULL,
    idempotency_key character varying(120) NOT NULL,
    status public.honeyflow_order_status DEFAULT 'pending_confirmation'::public.honeyflow_order_status NOT NULL,
    payment_status public.honeyflow_order_payment_status DEFAULT 'unpaid'::public.honeyflow_order_payment_status NOT NULL,
    payment_method_code public.honeyflow_payment_method_code NOT NULL,
    payment_method_name_ar character varying(160) NOT NULL,
    payment_method_name_en character varying(160) NOT NULL,
    delivery_method_code character varying(64) NOT NULL,
    delivery_method_name_ar character varying(160) NOT NULL,
    delivery_method_name_en character varying(160) NOT NULL,
    recipient_name character varying(160) NOT NULL,
    recipient_phone character varying(20) NOT NULL,
    city_code public.honeyflow_delivery_city_code NOT NULL,
    area character varying(160) NOT NULL,
    street character varying(240) NOT NULL,
    address_details text,
    subtotal_syp numeric(12,2) NOT NULL,
    delivery_fee_syp numeric(12,2) NOT NULL,
    discount_syp numeric(12,2) NOT NULL,
    total_syp numeric(12,2) NOT NULL,
    currency_code public.honeyflow_price_currency DEFAULT 'SYP'::public.honeyflow_price_currency NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    cancelled_at timestamp with time zone,
    address_country_code character varying(2) DEFAULT 'SY'::character varying NOT NULL,
    address_label character varying(60),
    address_building_apartment text,
    address_delivery_instructions text,
    delivery_method_kind public.honeyflow_delivery_method_kind,
    delivery_origin_city_code public.honeyflow_delivery_city_code,
    delivery_estimated_min_days integer,
    delivery_estimated_max_days integer,
    pickup_location_id uuid,
    pickup_location_code character varying(64),
    pickup_location_name_ar character varying(160),
    pickup_location_name_en character varying(160),
    pickup_location_city_code public.honeyflow_delivery_city_code,
    pickup_location_address_ar text,
    pickup_location_address_en text,
    pickup_operating_hours_ar text,
    pickup_operating_hours_en text,
    CONSTRAINT honeyflow_orders_amounts_nonnegative CHECK (((subtotal_syp >= (0)::numeric) AND (delivery_fee_syp >= (0)::numeric) AND (discount_syp >= (0)::numeric) AND (total_syp >= (0)::numeric))),
    CONSTRAINT honeyflow_orders_total_matches_components CHECK ((total_syp = ((subtotal_syp + delivery_fee_syp) - discount_syp)))
);


ALTER TABLE public.honeyflow_orders OWNER TO postgres;

--
-- Name: honeyflow_payment_methods; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.honeyflow_payment_methods (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code public.honeyflow_payment_method_code NOT NULL,
    name_ar character varying(160) NOT NULL,
    name_en character varying(160) NOT NULL,
    description_ar text,
    description_en text,
    is_active boolean DEFAULT false NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.honeyflow_payment_methods OWNER TO postgres;

--
-- Name: honeyflow_product_categories; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.honeyflow_product_categories (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug character varying(100) NOT NULL,
    name_ar character varying(160) NOT NULL,
    name_en character varying(160) NOT NULL,
    icon_key character varying(80),
    is_active boolean DEFAULT true NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_by uuid,
    updated_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    image_ref text,
    image_alt_ar character varying(240),
    image_alt_en character varying(240),
    description_ar text,
    description_en text
);


ALTER TABLE public.honeyflow_product_categories OWNER TO postgres;

--
-- Name: honeyflow_product_images; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.honeyflow_product_images (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    product_id uuid NOT NULL,
    image_ref text NOT NULL,
    alt_ar character varying(240),
    alt_en character varying(240),
    is_primary boolean DEFAULT false NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.honeyflow_product_images OWNER TO postgres;

--
-- Name: honeyflow_products; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.honeyflow_products (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug character varying(140) NOT NULL,
    category_id uuid NOT NULL,
    name_ar character varying(180) NOT NULL,
    name_en character varying(180) NOT NULL,
    description_ar text NOT NULL,
    description_en text NOT NULL,
    weight integer NOT NULL,
    weight_unit public.honeyflow_product_weight_unit NOT NULL,
    origin_ar character varying(180),
    origin_en character varying(180),
    retail_price numeric(12,2),
    availability public.honeyflow_product_availability DEFAULT 'available'::public.honeyflow_product_availability NOT NULL,
    status public.honeyflow_product_status DEFAULT 'draft'::public.honeyflow_product_status NOT NULL,
    featured boolean DEFAULT false NOT NULL,
    popular boolean DEFAULT false NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_by uuid,
    updated_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    archived_at timestamp with time zone,
    is_sample boolean DEFAULT false NOT NULL,
    professional_price numeric(12,2),
    price_currency public.honeyflow_price_currency,
    stock_quantity integer,
    CONSTRAINT honeyflow_products_stock_quantity_nonnegative CHECK (((stock_quantity IS NULL) OR (stock_quantity >= 0)))
);


ALTER TABLE public.honeyflow_products OWNER TO postgres;

--
-- Name: honeyflow_professional_application_reviews; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.honeyflow_professional_application_reviews (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    approval_id uuid NOT NULL,
    user_id uuid NOT NULL,
    reviewer_id uuid,
    decision character varying(16) NOT NULL,
    review_notes text NOT NULL,
    reviewed_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.honeyflow_professional_application_reviews OWNER TO postgres;

--
-- Name: honeyflow_professional_documents; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.honeyflow_professional_documents (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    approval_id uuid NOT NULL,
    document_type character varying(64) DEFAULT 'pharmacist_license'::character varying NOT NULL,
    storage_provider character varying(32) NOT NULL,
    storage_key text NOT NULL,
    original_filename character varying(255) NOT NULL,
    mime_type character varying(100) NOT NULL,
    file_size_bytes integer NOT NULL,
    review_status public.document_review_status DEFAULT 'submitted'::public.document_review_status NOT NULL,
    review_notes text,
    reviewed_by uuid,
    reviewed_at timestamp with time zone,
    superseded_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.honeyflow_professional_documents OWNER TO postgres;

--
-- Name: honeyflow_quotation_modification_requests; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.honeyflow_quotation_modification_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    quotation_request_id uuid NOT NULL,
    user_id uuid NOT NULL,
    message text NOT NULL,
    previous_status public.honeyflow_quotation_status NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.honeyflow_quotation_modification_requests OWNER TO postgres;

--
-- Name: honeyflow_quotation_request_items; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.honeyflow_quotation_request_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    quotation_request_id uuid NOT NULL,
    product_id uuid NOT NULL,
    quantity integer NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    approved_quantity integer,
    unit_price_syp numeric(14,2),
    line_total_syp numeric(14,2),
    CONSTRAINT honeyflow_quotation_request_items_approved_qty_positive CHECK (((approved_quantity IS NULL) OR ((approved_quantity >= 1) AND (approved_quantity <= 100000)))),
    CONSTRAINT honeyflow_quotation_request_items_quantity_positive CHECK (((quantity >= 1) AND (quantity <= 100000)))
);


ALTER TABLE public.honeyflow_quotation_request_items OWNER TO postgres;

--
-- Name: honeyflow_quotation_requests; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.honeyflow_quotation_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    reference_number character varying(40) NOT NULL,
    user_id uuid NOT NULL,
    professional_account_type public.honeyflow_account_type NOT NULL,
    delivery_city_code character varying(40) NOT NULL,
    delivery_city_name_ar character varying(80) NOT NULL,
    delivery_city_name_en character varying(80) NOT NULL,
    delivery_address text NOT NULL,
    delivery_notes text,
    additional_requirements text,
    status public.honeyflow_quotation_request_status DEFAULT 'pending_review'::public.honeyflow_quotation_request_status NOT NULL,
    idempotency_key character varying(128),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    quotation_status public.honeyflow_quotation_status DEFAULT 'PENDING_REVIEW'::public.honeyflow_quotation_status NOT NULL,
    expires_at timestamp with time zone,
    subtotal_syp numeric(14,2),
    discount_syp numeric(14,2),
    delivery_fee_syp numeric(14,2),
    additional_charges_syp numeric(14,2),
    total_syp numeric(14,2),
    currency_code public.honeyflow_price_currency DEFAULT 'SYP'::public.honeyflow_price_currency NOT NULL,
    admin_notes text,
    priced_by uuid,
    priced_at timestamp with time zone,
    accepted_at timestamp with time zone,
    accepted_by uuid,
    rejected_at timestamp with time zone,
    rejected_by uuid,
    rejection_reason text
);


ALTER TABLE public.honeyflow_quotation_requests OWNER TO postgres;

--
-- Name: honeyflow_quotation_status_history; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.honeyflow_quotation_status_history (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    quotation_request_id uuid NOT NULL,
    from_status public.honeyflow_quotation_status,
    to_status public.honeyflow_quotation_status NOT NULL,
    actor_user_id uuid,
    note text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.honeyflow_quotation_status_history OWNER TO postgres;

--
-- Name: honeyflow_recent_searches; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.honeyflow_recent_searches (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    query character varying(120) NOT NULL,
    normalized_query character varying(120) NOT NULL,
    searched_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.honeyflow_recent_searches OWNER TO postgres;

--
-- Name: honeyflow_support_contact_settings; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.honeyflow_support_contact_settings (
    id character varying(32) DEFAULT 'default'::character varying NOT NULL,
    whatsapp_enabled boolean DEFAULT false NOT NULL,
    whatsapp_number character varying(32),
    whatsapp_description character varying(200),
    email_enabled boolean DEFAULT false NOT NULL,
    support_email character varying(254),
    email_description character varying(200),
    phone_enabled boolean DEFAULT false NOT NULL,
    customer_service_phone character varying(32),
    phone_description character varying(200),
    resend_from_email character varying(254),
    updated_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.honeyflow_support_contact_settings OWNER TO postgres;

--
-- Name: honeyflow_support_message_replies; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.honeyflow_support_message_replies (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    support_message_id uuid NOT NULL,
    staff_user_id uuid,
    staff_name character varying(160) NOT NULL,
    message text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.honeyflow_support_message_replies OWNER TO postgres;

--
-- Name: honeyflow_support_messages; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.honeyflow_support_messages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    reference character varying(32) NOT NULL,
    full_name character varying(160) NOT NULL,
    email character varying(254) NOT NULL,
    user_id uuid,
    inquiry_type public.honeyflow_support_inquiry_type NOT NULL,
    order_reference character varying(32),
    subject character varying(120) NOT NULL,
    message text NOT NULL,
    status public.honeyflow_support_message_status DEFAULT 'new'::public.honeyflow_support_message_status NOT NULL,
    email_notification_status public.honeyflow_support_email_notification_status DEFAULT 'not_configured'::public.honeyflow_support_email_notification_status NOT NULL,
    idempotency_key_hash character varying(64) NOT NULL,
    request_fingerprint character varying(64) NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.honeyflow_support_messages OWNER TO postgres;

--
-- Name: honeyflow_user_profiles; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.honeyflow_user_profiles (
    user_id uuid NOT NULL,
    city character varying(120) NOT NULL,
    address text,
    business_name character varying(180),
    license_number character varying(120),
    profile_info jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.honeyflow_user_profiles OWNER TO postgres;

--
-- Name: honeyflow_users; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.honeyflow_users (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    full_name character varying(160) NOT NULL,
    email character varying(254) NOT NULL,
    phone character varying(20) NOT NULL,
    password_hash text NOT NULL,
    account_type public.honeyflow_account_type NOT NULL,
    status public.honeyflow_account_status DEFAULT 'pending_verification'::public.honeyflow_account_status NOT NULL,
    email_verified boolean DEFAULT false NOT NULL,
    phone_verified boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    terms_accepted_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.honeyflow_users OWNER TO postgres;

--
-- Name: honeyflow_verification_tokens; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.honeyflow_verification_tokens (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    token_hash character varying(64) NOT NULL,
    purpose public.honeyflow_verification_purpose NOT NULL,
    channel public.honeyflow_verification_channel NOT NULL,
    token_kind public.honeyflow_verification_token_kind DEFAULT 'code'::public.honeyflow_verification_token_kind NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    used_at timestamp with time zone,
    attempt_count integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.honeyflow_verification_tokens OWNER TO postgres;

--
-- Name: honeyflow_wishlist_items; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.honeyflow_wishlist_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    product_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.honeyflow_wishlist_items OWNER TO postgres;

--
-- Data for Name: honeyflow_account_approvals; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.honeyflow_account_approvals (id, user_id, status, review_notes, reviewed_by, reviewed_at, created_at, updated_at) FROM stdin;
d98beebc-3e7a-4027-aa66-1e271a26c7c2	9b4be9bb-9a5b-4483-ad21-e4fd74dc1f1c	pending	\N	\N	\N	2026-12-14 02:10:48.215197+00	2026-12-14 02:10:48.215197+00
331f3afa-e332-4ba7-be3b-ff7b7eae2681	ce2ea280-b650-4966-ba9c-a122e2e56621	pending	\N	\N	\N	2026-12-14 02:13:01.821521+00	2026-12-14 02:13:01.821521+00
fdc15d8d-be44-44c2-8ca7-5d8f78c7830d	c5b8103c-64dd-4784-8d0c-06b2df3738f4	pending	\N	\N	\N	2026-12-17 04:05:26.208412+00	2026-12-17 04:05:26.208412+00
4a641788-8c5d-439c-9e92-b882f0405f82	12b461f8-a97e-4cc5-894e-6302ec686639	pending	\N	\N	\N	2026-12-18 01:34:16.134883+00	2026-12-18 01:34:16.134883+00
\.


--
-- Data for Name: honeyflow_account_notifications; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.honeyflow_account_notifications (id, user_id, title_ar, title_en, body_ar, body_en, read_at, created_at, category, type, related_entity_type, related_entity_id, event_key) FROM stdin;
4d41dda3-b322-4e56-9770-f395cb19b6c8	e80b1587-6aba-4401-b22f-4fca1a56dbd7	تم تحديث بيانات حسابك	Your account details were updated	تم حفظ التغييرات على بيانات حسابك بنجاح.	Your account details were saved successfully.	\N	2026-12-14 09:39:35.447192+00	account	account_details_updated	account	e80b1587-6aba-4401-b22f-4fca1a56dbd7	account:e80b1587-6aba-4401-b22f-4fca1a56dbd7:updated:58cdf988-28ec-47f0-a5bf-a797d8f6159b
1c605087-eb6d-4c8f-8a7a-335e9e08f591	e80b1587-6aba-4401-b22f-4fca1a56dbd7	تم تغيير كلمة المرور	Your password was changed	تم تحديث كلمة مرور حسابك. أُنهِيت الجلسات الأخرى.	Your account password was updated. Other sessions were ended.	\N	2026-12-14 09:43:07.206752+00	account	password_changed	account	e80b1587-6aba-4401-b22f-4fca1a56dbd7	security:password-changed:e80b1587-6aba-4401-b22f-4fca1a56dbd7:d7d5d7ab-c291-4d0d-a963-9bf95ab2d53d
69b36210-2617-44bc-922c-fdb1e7fc842e	7c7bcc45-a10d-4c28-97f6-f399426e266d	تم تغيير كلمة المرور	Your password was changed	تم تحديث كلمة مرور حسابك. أُنهِيت الجلسات الأخرى.	Your account password was updated. Other sessions were ended.	\N	2026-12-15 09:44:20.772801+00	account	password_changed	account	7c7bcc45-a10d-4c28-97f6-f399426e266d	security:password-changed:7c7bcc45-a10d-4c28-97f6-f399426e266d:fb17b2ac-b676-4a1c-9e04-1fe30246b50e
\.


--
-- Data for Name: honeyflow_auth_rate_limits; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.honeyflow_auth_rate_limits (bucket_hash, action, attempt_count, window_started_at, expires_at) FROM stdin;
d43fca3b7323fd460a384bd80630686f0b4827358016eeefacd06c720dee1653	registration_ip	1	2026-12-18 01:34:15.633+00	2026-12-18 02:34:15.633+00
0bc71759714cba0b10d816d32f3e67b9d683c9eb328eeb936a8fb00459d41036	registration_email	1	2026-12-18 01:34:16.014+00	2026-12-18 02:34:16.014+00
afca056d820a000fccb694e0033ecc6ddc012f7e2214aa7d4f1d08d88a110a97	registration_phone	1	2026-12-18 01:34:16.042+00	2026-12-18 02:34:16.042+00
\.


--
-- Data for Name: honeyflow_auth_sessions; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.honeyflow_auth_sessions (id, user_id, token_hash, expires_at, revoked_at, created_at, last_used_at, ip_hash, user_agent) FROM stdin;
035a8159-cba5-46aa-9fb0-8bdf09c68d2f	7c7bcc45-a10d-4c28-97f6-f399426e266d	c00a97ef5085d54832cd873524e8c08031aaed6c414a38a0c3d09ddccc213aac	2026-12-22 00:01:55.143+00	2026-12-15 09:44:20.919+00	2026-12-15 00:01:55.143768+00	2026-12-15 09:20:50.324+00	b4f79a1cb83f926afbdd014fd4cfc1025dcb0d40da0509f08345a35d44750e07	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36 Edg/159.0.0.0
fa5c6fad-ef48-403b-95ae-ff69c6deb4e6	7c7bcc45-a10d-4c28-97f6-f399426e266d	426e9a4d4250464457a5b5d7e1d450757f5834457bce1606bcb90042e54b1451	2026-12-22 09:21:05.938+00	2026-12-15 09:39:34.679+00	2026-12-15 09:21:05.93937+00	2026-12-15 09:39:34.671+00	b4f79a1cb83f926afbdd014fd4cfc1025dcb0d40da0509f08345a35d44750e07	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36 Edg/159.0.0.0
6176799d-4136-4286-9aa6-ee62a14a9ccf	1f18c8b8-9ed7-4ff4-901b-80be92bd2825	9078a430dcf88e6b338e1af5a0b5baa448115d964a5bfb774440d8718db404db	2026-12-21 02:01:14.577+00	2026-12-14 02:07:04.916+00	2026-12-14 02:01:14.578271+00	2026-12-14 02:07:04.901+00	b4f79a1cb83f926afbdd014fd4cfc1025dcb0d40da0509f08345a35d44750e07	okhttp/4.12.0
51fdbaa8-a305-4c32-a3b6-935296414439	7c7bcc45-a10d-4c28-97f6-f399426e266d	73186904494a0010fabc54e8060a98d11953e0c613893555e78667a6a96bab8d	2026-12-22 09:26:59.803+00	2026-12-15 09:44:20.919+00	2026-12-15 09:26:59.804248+00	2026-12-15 09:27:08.362+00	b4f79a1cb83f926afbdd014fd4cfc1025dcb0d40da0509f08345a35d44750e07	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Replit/1.1.33 Chrome/158.0.8114.0 Electron/46.0.0-alpha.1 Safari/537.36
189e306c-5b58-4ef4-bc57-9bcd2b1a9df6	7c7bcc45-a10d-4c28-97f6-f399426e266d	90b6febe0c917f7289b0294e1efef620e5c2754ac0429efd647312c136196d9d	2026-12-19 22:48:58.255+00	2026-12-15 09:44:20.919+00	2026-12-12 22:48:58.255815+00	2026-12-14 01:39:47.989+00	b4f79a1cb83f926afbdd014fd4cfc1025dcb0d40da0509f08345a35d44750e07	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36 Edg/159.0.0.0
9e8a9611-c5b9-4f3b-90ce-782cc4a301a8	7c7bcc45-a10d-4c28-97f6-f399426e266d	6a1dc5b904facb60574625fa058d728c812dda1cb5d7b6af218b5200b982a249	2026-12-22 09:40:37.613+00	2026-12-15 09:48:08.841+00	2026-12-15 09:40:37.613792+00	2026-12-15 09:48:08.836+00	b4f79a1cb83f926afbdd014fd4cfc1025dcb0d40da0509f08345a35d44750e07	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36 Edg/159.0.0.0
b6ecbea4-e3fd-4bc5-aa8b-2e03dabfaa0d	692e2c21-0811-4b1b-a804-0fa4be2d0f03	bb751bd0df63bda039e8c845818ea32d8c9f499a32ae36f7854bccacdcd2f3c5	2026-12-21 01:41:28.146+00	2026-12-14 01:53:42.267+00	2026-12-14 01:41:28.147465+00	2026-12-14 01:53:42.174+00	b4f79a1cb83f926afbdd014fd4cfc1025dcb0d40da0509f08345a35d44750e07	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36 Edg/159.0.0.0
5f98ff9c-81fb-4ad7-b2a2-4fd0abddc5ef	c5b8103c-64dd-4784-8d0c-06b2df3738f4	44486c82cefb2ee04170bd0e928b52fbe78a5ed68addfa4b5418bb9d85500ff6	2026-12-24 04:06:07.511+00	2026-12-18 01:32:04.318+00	2026-12-17 04:06:07.511508+00	2026-12-18 01:32:04.301+00	b4f79a1cb83f926afbdd014fd4cfc1025dcb0d40da0509f08345a35d44750e07	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Replit/1.1.33 Chrome/158.0.8114.0 Electron/46.0.0-alpha.1 Safari/537.36
6bb4dc38-ebc4-4011-93f6-297036e75223	9b4be9bb-9a5b-4483-ad21-e4fd74dc1f1c	41bfe0fc102397493a201b86f42da3867c995c2f7849b16e5bb35db09a64d285	2026-12-21 02:10:59.685+00	2026-12-14 02:12:17.203+00	2026-12-14 02:10:59.685901+00	2026-12-14 02:12:17.195+00	b4f79a1cb83f926afbdd014fd4cfc1025dcb0d40da0509f08345a35d44750e07	okhttp/4.12.0
39bd84bc-35b1-41a6-9bb8-483a75c5dc17	7c7bcc45-a10d-4c28-97f6-f399426e266d	8e6026e45130fd3da06e852eb33f6483450c82b889c38233e941d1939c0b51ee	2026-12-21 02:08:25.139+00	2026-12-14 02:10:14.866+00	2026-12-14 02:08:25.140238+00	2026-12-14 02:10:14.861+00	b4f79a1cb83f926afbdd014fd4cfc1025dcb0d40da0509f08345a35d44750e07	okhttp/4.12.0
b6b6bb9b-2e6a-4526-b24f-3510eb9e4338	e80b1587-6aba-4401-b22f-4fca1a56dbd7	da5b60bc47c9ffca5f1b8a41df82dd8c965909c81fb9943e7abaf1c914862c6a	2026-12-21 09:37:32.226+00	2026-12-14 09:47:30.16+00	2026-12-14 09:37:32.227351+00	2026-12-14 09:47:30.143+00	b4f79a1cb83f926afbdd014fd4cfc1025dcb0d40da0509f08345a35d44750e07	okhttp/4.12.0
1c5eacbe-473b-43df-973c-5f82539daa6b	ce2ea280-b650-4966-ba9c-a122e2e56621	54ef4fa3b9207ba2e9198fb5a042e7fc6b7296a20566ec21151a38604cba436e	2026-12-21 02:13:10.138+00	\N	2026-12-14 02:13:10.138967+00	2026-12-14 02:15:46.727+00	b4f79a1cb83f926afbdd014fd4cfc1025dcb0d40da0509f08345a35d44750e07	okhttp/4.12.0
\.


--
-- Data for Name: honeyflow_cart_items; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.honeyflow_cart_items (id, user_id, product_id, quantity, created_at, updated_at, unit_price_snapshot_syp) FROM stdin;
a2537bb4-ced0-4390-ab65-3f15a2c9f49b	7c7bcc45-a10d-4c28-97f6-f399426e266d	9ed46ee7-c63d-4593-b61b-db2fae98c261	1	2026-12-13 13:22:32.068389+00	2026-12-13 13:22:32.068389+00	\N
c0dc8e0b-c578-4a67-a78c-1f9992e12e92	7c7bcc45-a10d-4c28-97f6-f399426e266d	a331c71e-25e8-476b-8af1-1a817b02981e	1	2026-12-13 13:52:59.874858+00	2026-12-13 13:52:59.874858+00	\N
bd0e2e07-152b-4b13-ae5e-373becd6e47f	692e2c21-0811-4b1b-a804-0fa4be2d0f03	a331c71e-25e8-476b-8af1-1a817b02981e	1	2026-12-14 01:41:38.741109+00	2026-12-14 01:41:38.741109+00	\N
ab84f286-6cd9-4f2a-8613-eef723b08cbe	1f18c8b8-9ed7-4ff4-901b-80be92bd2825	a331c71e-25e8-476b-8af1-1a817b02981e	1	2026-12-14 02:01:15.83425+00	2026-12-14 02:01:15.83425+00	\N
4aff4ffa-2268-42cd-915e-d13c5ca669f7	e80b1587-6aba-4401-b22f-4fca1a56dbd7	a331c71e-25e8-476b-8af1-1a817b02981e	1	2026-12-14 09:37:33.403315+00	2026-12-14 09:37:33.403315+00	\N
a5ed92d2-9754-4d64-bfce-e1afb290797f	7c7bcc45-a10d-4c28-97f6-f399426e266d	f26c8cbb-e9df-4ba0-b1ce-64b72670aa79	4	2026-12-12 22:52:33.194928+00	2026-12-15 09:41:40.809+00	12500.00
620cf912-e472-4362-b002-4b213e4f2b6f	c5b8103c-64dd-4784-8d0c-06b2df3738f4	a331c71e-25e8-476b-8af1-1a817b02981e	1	2026-12-17 04:06:07.962905+00	2026-12-17 04:06:07.962905+00	\N
acd2d6db-5e72-4dff-b9c4-fb02fa553edb	c5b8103c-64dd-4784-8d0c-06b2df3738f4	9ed46ee7-c63d-4593-b61b-db2fae98c261	1	2026-12-18 01:30:17.511951+00	2026-12-18 01:30:17.511951+00	\N
\.


--
-- Data for Name: honeyflow_cart_merge_receipts; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.honeyflow_cart_merge_receipts (id, user_id, merge_id, created_at) FROM stdin;
061f6882-c429-41f4-b9d9-cb220b285ab1	1f18c8b8-9ed7-4ff4-901b-80be92bd2825	guest-1cbd1144751dc072	2026-12-14 02:01:15.83425+00
67bbf1ba-73b6-4142-b786-90ed3fe87c74	e80b1587-6aba-4401-b22f-4fca1a56dbd7	guest-1cbd1144751dc072	2026-12-14 09:37:33.403315+00
99cfb994-492e-4ec9-b863-3becaea3f9be	c5b8103c-64dd-4784-8d0c-06b2df3738f4	guest-1cbd1144751dc072	2026-12-17 04:06:07.962905+00
\.


--
-- Data for Name: honeyflow_delivery_addresses; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.honeyflow_delivery_addresses (id, user_id, recipient_name, phone, city_code, area, street, details, is_default, created_at, updated_at, country_code, address_label, building_apartment, delivery_instructions) FROM stdin;
b3f26240-48fc-4a22-a2bb-972af74a11a0	7c7bcc45-a10d-4c28-97f6-f399426e266d	حامد	+963999876554	homs	وووو	اللبي	\N	t	2026-12-15 00:05:27.781662+00	2026-12-15 00:05:27.781662+00	SY	\N	908	\N
\.


--
-- Data for Name: honeyflow_delivery_assignments; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.honeyflow_delivery_assignments (id, order_id, delivery_agent_id, assigned_by, status, tracking_active, tracking_started_at, tracking_ended_at, destination_latitude, destination_longitude, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: honeyflow_delivery_locations; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.honeyflow_delivery_locations (id, delivery_assignment_id, delivery_agent_id, latitude, longitude, accuracy, recorded_at, updated_at) FROM stdin;
\.


--
-- Data for Name: honeyflow_delivery_method_routes; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.honeyflow_delivery_method_routes (id, delivery_method_id, destination_city_code, fee_syp, estimated_min_days, estimated_max_days, is_active, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: honeyflow_delivery_methods; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.honeyflow_delivery_methods (id, code, name_ar, name_en, description_ar, description_en, fee_syp, currency_code, is_active, sort_order, created_at, updated_at, kind, coverage_city_codes, origin_city_code, is_operationally_verified, cold_chain_verified, estimated_min_days, estimated_max_days) FROM stdin;
479a6283-4a1f-4e4f-bbdc-965f4e64753b	hf-test-standard-city	اختبار فقط — خيار توصيل محلي	TEST ONLY — Local checkout option	مسار إتمام اختبار محلي فقط؛ لا يوجد توصيل فعلي أو موعد تقديري.	Local test checkout only; no actual courier or delivery estimate.	0.00	SYP	t	900	2026-12-05 03:19:58.357763+00	2026-12-05 03:27:13.888+00	standard_city	{damascus}	\N	t	f	\N	\N
\.


--
-- Data for Name: honeyflow_delivery_pickup_locations; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.honeyflow_delivery_pickup_locations (id, delivery_method_id, code, name_ar, name_en, city_code, address_ar, address_en, operating_hours_ar, operating_hours_en, eligible_customer_city_codes, is_active, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: honeyflow_order_items; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.honeyflow_order_items (id, order_id, product_id, slug, name_ar, name_en, image_ref, unit_price_syp, quantity, line_total_syp, created_at) FROM stdin;
\.


--
-- Data for Name: honeyflow_orders; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.honeyflow_orders (id, reference, user_id, address_id, address_snapshot_id, idempotency_key, status, payment_status, payment_method_code, payment_method_name_ar, payment_method_name_en, delivery_method_code, delivery_method_name_ar, delivery_method_name_en, recipient_name, recipient_phone, city_code, area, street, address_details, subtotal_syp, delivery_fee_syp, discount_syp, total_syp, currency_code, created_at, updated_at, cancelled_at, address_country_code, address_label, address_building_apartment, address_delivery_instructions, delivery_method_kind, delivery_origin_city_code, delivery_estimated_min_days, delivery_estimated_max_days, pickup_location_id, pickup_location_code, pickup_location_name_ar, pickup_location_name_en, pickup_location_city_code, pickup_location_address_ar, pickup_location_address_en, pickup_operating_hours_ar, pickup_operating_hours_en) FROM stdin;
\.


--
-- Data for Name: honeyflow_payment_methods; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.honeyflow_payment_methods (id, code, name_ar, name_en, description_ar, description_en, is_active, sort_order, created_at, updated_at) FROM stdin;
80ebb7ed-ed36-4409-8dde-4353605f450c	cash_on_delivery	اختبار فقط — غير مدفوع	TEST ONLY — Unpaid order	اختبار فقط — لا يتم تحصيل أموال، ويبقى الطلب غير مدفوع.	TEST ONLY — no money is collected; orders remain unpaid.	t	900	2026-12-05 03:19:58.357763+00	2026-12-05 03:27:13.89+00
\.


--
-- Data for Name: honeyflow_product_categories; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.honeyflow_product_categories (id, slug, name_ar, name_en, icon_key, is_active, sort_order, created_by, updated_by, created_at, updated_at, image_ref, image_alt_ar, image_alt_en, description_ar, description_en) FROM stdin;
66f8ceca-014e-42bd-9f2b-f3959a639cbe	sidr	عسل السدر	Sidr Honey	flower	t	0	\N	\N	2026-12-03 21:10:24.622744+00	2026-12-03 22:26:34.331+00	\N	\N	\N	\N	\N
1a7cf186-c4f7-4aa7-b35a-3f6be4c17e07	talah	عسل الطلح	Talah Honey	pine-tree	t	1	\N	\N	2026-12-03 21:10:24.622744+00	2026-12-03 22:26:34.343+00	\N	\N	\N	\N	\N
b33a3f96-ff61-4844-b0e8-9c1573f612e8	flowers	عسل الزهور	Flower Honey	flower-tulip-outline	t	2	\N	\N	2026-12-03 21:10:24.622744+00	2026-12-03 22:26:34.345+00	\N	\N	\N	\N	\N
65b3557b-de9f-4a8b-ac94-5a1958496066	manuka	عسل المانوكا	Manuka Honey	plus-box-outline	t	3	\N	\N	2026-12-03 21:10:24.622744+00	2026-12-03 22:26:34.348+00	\N	\N	\N	\N	\N
ba095bbd-b0f3-421a-8412-3e0ed640f9fc	natural-hive	منتجات الخلية الطبيعية والعكبر النقي	Natural Hive Products & Pure Propolis	hexagon-outline	t	4	\N	\N	2026-12-03 22:26:34.329978+00	2026-12-03 22:26:34.329978+00	\N	\N	\N	\N	\N
e2f93078-2490-4a9a-be55-af136f838a2c	hf-test-honey	عسل للاختبار فقط	TEST ONLY — Honey	hexagon-outline	t	900	\N	\N	2026-12-05 03:19:58.357763+00	2026-12-05 03:27:13.868+00	\N	\N	\N	HONEYFLOW DEVELOPMENT TEST DATA — NOT FOR SALE	HONEYFLOW DEVELOPMENT TEST DATA — NOT FOR SALE
\.


--
-- Data for Name: honeyflow_product_images; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.honeyflow_product_images (id, product_id, image_ref, alt_ar, alt_en, is_primary, sort_order, created_by, created_at) FROM stdin;
d084cfb5-f9e5-4a28-aa1f-d10953f4a087	a331c71e-25e8-476b-8af1-1a817b02981e	placeholder:product:sidr-doani-500g	صورة منتج تجريبية مؤقتة	Temporary sample product image	t	0	\N	2026-12-03 21:10:24.622744+00
a4df7f34-e1a7-4e18-a837-085eb1a9d8b2	9ed46ee7-c63d-4593-b61b-db2fae98c261	placeholder:product:talah-hail-500g	صورة منتج تجريبية مؤقتة	Temporary sample product image	t	0	\N	2026-12-03 21:10:24.622744+00
5cee6604-29aa-4140-a461-0a1501ff9272	f26c8cbb-e9df-4ba0-b1ce-64b72670aa79	placeholder:product:hf-test-sidr-250g	صورة بديلة لمنتج اختبار	Development test product placeholder	t	0	\N	2026-12-05 03:19:58.357763+00
1ddd8f1f-f2f6-4980-b76d-af03582354ad	63d96bbe-e2b9-49e7-a1a8-1170a62256a0	placeholder:product:hf-test-talah-250g	صورة بديلة لمنتج اختبار	Development test product placeholder	t	0	\N	2026-12-05 03:19:58.357763+00
\.


--
-- Data for Name: honeyflow_products; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.honeyflow_products (id, slug, category_id, name_ar, name_en, description_ar, description_en, weight, weight_unit, origin_ar, origin_en, retail_price, availability, status, featured, popular, sort_order, created_by, updated_by, created_at, updated_at, archived_at, is_sample, professional_price, price_currency, stock_quantity) FROM stdin;
a331c71e-25e8-476b-8af1-1a817b02981e	sidr-doani-500g	66f8ceca-014e-42bd-9f2b-f3959a639cbe	عسل سدر دوعني	Doani Sidr Honey	وصف تجريبي مؤقت — الوصف النهائي قيد الإعداد.	Sample description — final copy is pending.	500	g	دوعن · حضرموت	Doan · Hadhramaut	185.00	available	published	t	t	0	\N	\N	2026-12-03 21:10:24.622744+00	2026-12-03 21:49:54.923+00	\N	t	\N	\N	\N
9ed46ee7-c63d-4593-b61b-db2fae98c261	talah-hail-500g	1a7cf186-c4f7-4aa7-b35a-3f6be4c17e07	عسل طلح حائل	Hail Talah Honey	وصف تجريبي مؤقت — الوصف النهائي قيد الإعداد.	Sample description — final copy is pending.	500	g	حائل	Hail	145.00	available	published	t	f	1	\N	\N	2026-12-03 21:10:24.622744+00	2026-12-03 21:49:54.934+00	\N	t	\N	\N	\N
f26c8cbb-e9df-4ba0-b1ce-64b72670aa79	hf-test-sidr-250g	e2f93078-2490-4a9a-be55-af136f838a2c	اختبار فقط — عسل سدر	TEST ONLY — Sidr honey	HONEYFLOW DEVELOPMENT TEST DATA — NOT FOR SALE. منتج اصطناعي لا يمثل عرضًا تجاريًا.	HONEYFLOW DEVELOPMENT TEST DATA — NOT FOR SALE. Synthetic fixture, not a commercial offer.	250	g	\N	\N	12500.00	available	published	f	f	1	\N	\N	2026-12-05 03:19:58.357763+00	2026-12-11 22:28:52.742+00	\N	f	\N	SYP	20
63d96bbe-e2b9-49e7-a1a8-1170a62256a0	hf-test-talah-250g	e2f93078-2490-4a9a-be55-af136f838a2c	اختبار فقط — عسل طلح	TEST ONLY — Talah honey	HONEYFLOW DEVELOPMENT TEST DATA — NOT FOR SALE. منتج اصطناعي لا يمثل عرضًا تجاريًا.	HONEYFLOW DEVELOPMENT TEST DATA — NOT FOR SALE. Synthetic fixture, not a commercial offer.	250	g	\N	\N	9500.00	available	published	f	f	2	\N	\N	2026-12-05 03:19:58.357763+00	2026-12-05 03:27:13.881+00	\N	f	\N	SYP	15
\.


--
-- Data for Name: honeyflow_professional_application_reviews; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.honeyflow_professional_application_reviews (id, approval_id, user_id, reviewer_id, decision, review_notes, reviewed_at) FROM stdin;
\.


--
-- Data for Name: honeyflow_professional_documents; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.honeyflow_professional_documents (id, user_id, approval_id, document_type, storage_provider, storage_key, original_filename, mime_type, file_size_bytes, review_status, review_notes, reviewed_by, reviewed_at, superseded_at, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: honeyflow_quotation_modification_requests; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.honeyflow_quotation_modification_requests (id, quotation_request_id, user_id, message, previous_status, created_at) FROM stdin;
\.


--
-- Data for Name: honeyflow_quotation_request_items; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.honeyflow_quotation_request_items (id, quotation_request_id, product_id, quantity, created_at, approved_quantity, unit_price_syp, line_total_syp) FROM stdin;
\.


--
-- Data for Name: honeyflow_quotation_requests; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.honeyflow_quotation_requests (id, reference_number, user_id, professional_account_type, delivery_city_code, delivery_city_name_ar, delivery_city_name_en, delivery_address, delivery_notes, additional_requirements, status, idempotency_key, created_at, updated_at, quotation_status, expires_at, subtotal_syp, discount_syp, delivery_fee_syp, additional_charges_syp, total_syp, currency_code, admin_notes, priced_by, priced_at, accepted_at, accepted_by, rejected_at, rejected_by, rejection_reason) FROM stdin;
\.


--
-- Data for Name: honeyflow_quotation_status_history; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.honeyflow_quotation_status_history (id, quotation_request_id, from_status, to_status, actor_user_id, note, created_at) FROM stdin;
\.


--
-- Data for Name: honeyflow_recent_searches; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.honeyflow_recent_searches (id, user_id, query, normalized_query, searched_at) FROM stdin;
\.


--
-- Data for Name: honeyflow_support_contact_settings; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.honeyflow_support_contact_settings (id, whatsapp_enabled, whatsapp_number, whatsapp_description, email_enabled, support_email, email_description, phone_enabled, customer_service_phone, phone_description, resend_from_email, updated_by, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: honeyflow_support_message_replies; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.honeyflow_support_message_replies (id, support_message_id, staff_user_id, staff_name, message, created_at) FROM stdin;
\.


--
-- Data for Name: honeyflow_support_messages; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.honeyflow_support_messages (id, reference, full_name, email, user_id, inquiry_type, order_reference, subject, message, status, email_notification_status, idempotency_key_hash, request_fingerprint, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: honeyflow_user_profiles; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.honeyflow_user_profiles (user_id, city, address, business_name, license_number, profile_info, created_at, updated_at) FROM stdin;
58d131be-be87-4572-981c-1de3bae13cfa	Riyadh	\N	\N	\N	\N	2026-12-11 22:29:15.036267+00	2026-12-11 22:29:15.036267+00
c5b8103c-64dd-4784-8d0c-06b2df3738f4	إدلب	\N	\N	\N	\N	2026-12-17 04:05:26.208412+00	2026-12-17 04:05:26.208412+00
68e68f63-817c-46f5-85e5-c1709d6dd40c	درعا	\N	\N	\N	\N	2026-12-12 22:42:52.977483+00	2026-12-12 22:42:52.977483+00
12b461f8-a97e-4cc5-894e-6302ec686639	حلب	\N	\N	\N	\N	2026-12-18 01:34:16.134883+00	2026-12-18 01:34:16.134883+00
1f18c8b8-9ed7-4ff4-901b-80be92bd2825	درعا	\N	\N	\N	{"appPreferences": {"theme": "dark", "locale": "ar", "layoutDirection": "rtl", "automaticDirection": false}, "notificationPreferences": {"emailNotifications": false, "inAppNotifications": true, "notificationCategories": {"orders": true, "account": true, "delivery": true}}}	2026-12-14 02:00:50.417498+00	2026-12-14 02:03:47.58+00
9b4be9bb-9a5b-4483-ad21-e4fd74dc1f1c	دمشق	\N	\N	\N	\N	2026-12-14 02:10:48.215197+00	2026-12-14 02:10:48.215197+00
ce2ea280-b650-4966-ba9c-a122e2e56621	درعا	\N	\N	\N	\N	2026-12-14 02:13:01.821521+00	2026-12-14 02:13:01.821521+00
692e2c21-0811-4b1b-a804-0fa4be2d0f03	دمشق	\N	\N	\N	\N	2026-12-14 01:40:51.251969+00	2026-12-14 01:40:51.251969+00
6880f5b8-d965-4149-8205-f8bb0ff44723	Damascus	\N	\N	\N	\N	2026-12-11 22:28:42.037905+00	2026-12-11 22:28:42.037905+00
86efa20f-7c50-4692-981d-c83dd47aa400	Riyadh	\N	\N	\N	\N	2026-12-11 22:28:43.988336+00	2026-12-11 22:28:43.988336+00
e80b1587-6aba-4401-b22f-4fca1a56dbd7	درعا	\N	\N	\N	{"appPreferences": {"theme": "light", "locale": "ar", "layoutDirection": "rtl", "automaticDirection": true}}	2026-12-14 09:37:11.365597+00	2026-12-14 09:44:55.39+00
7c7bcc45-a10d-4c28-97f6-f399426e266d	درعا	\N	\N	\N	{"appPreferences": {"theme": "light", "locale": "ar", "layoutDirection": "rtl", "automaticDirection": false}, "notificationPreferences": {"emailNotifications": true, "inAppNotifications": true, "notificationCategories": {"orders": false, "account": false, "delivery": false}}}	2026-12-12 22:47:56.416629+00	2026-12-15 09:43:48.595+00
\.


--
-- Data for Name: honeyflow_users; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.honeyflow_users (id, full_name, email, phone, password_hash, account_type, status, email_verified, phone_verified, created_at, updated_at, terms_accepted_at) FROM stdin;
58d131be-be87-4572-981c-1de3bae13cfa	HoneyFlow Search first	hf-search-1dfa6e67cc-first@example.test	+966522471132	scrypt$32768$8$1$i9KcT_KBBeyzOdZ5bKbhlQ$J8RLhcFAt2dz0Aw9iwRV8Hk85fd6_wtMximCTpEFQeuOaFcUvqG1yF-MR7oBpccyTBeCUb4D3oof4CXjAIVgQg	customer	pending_verification	f	f	2026-12-11 22:29:15.036267+00	2026-12-11 22:29:15.036267+00	2026-12-11 22:29:15.036+00
c5b8103c-64dd-4784-8d0c-06b2df3738f4	vn n v	vggvgv@hcf.com	+963988777777	scrypt$32768$8$1$BA8TmGOpZFA0Mr_nWlsJLQ$uJMbMKIR6zLAM2Lpgnr9Odk8xVT5UOz51s552EpKJNhqUq4dzNd-0cNie9HWqFlBYGz6gu9SZJmLWsCUPeK6Xw	merchant	pending_approval	t	f	2026-12-17 04:05:26.208412+00	2026-12-17 04:06:07.461+00	2026-12-17 04:05:26.209+00
68e68f63-817c-46f5-85e5-c1709d6dd40c	hamed	hamedhariri587@gmail.com	+966567890764	scrypt$32768$8$1$zMu30i25fPI0EeKb4TZUyA$pZx2ve9BOrFkiGYx-5BkLB4X9lLTEYpZszTVmASztEmbkh0Z4EuazFbQxUaBYnUrpaL_kvmm4eflgIF0WzyR9w	customer	pending_verification	f	f	2026-12-12 22:42:52.977483+00	2026-12-12 22:42:52.977483+00	2026-12-12 22:42:52.978+00
12b461f8-a97e-4cc5-894e-6302ec686639	hhhhhh	hameffg@j.com	+963987656543	scrypt$32768$8$1$7C-h7mFlxJRepLRKv81s-g$7BW4JfHjmDP4B5K2r2rfJlrzgE_yMSzjrok1yqkh--E4EjFtE_1GvXjadzapOAfODV8_GPcx6wlBHplMrcRWpw	merchant	pending_verification	f	f	2026-12-18 01:34:16.134883+00	2026-12-18 01:34:16.134883+00	2026-12-18 01:34:16.135+00
692e2c21-0811-4b1b-a804-0fa4be2d0f03	ahmed	jjj.har99@hotmail.com	+966987366656	scrypt$32768$8$1$vaHAYZBYN9k2neWRiPfSow$kjYhNfNHnGDWG5Ng9Q2pTudLk6xt7CyqkkbV25BdzWXm9kZbxEZyR2U5ORcjWVqpdFe4MseKivMKXKZnviTqhg	customer	active	t	f	2026-12-14 01:40:51.251969+00	2026-12-14 01:41:28.126+00	2026-12-14 01:40:51.252+00
1f18c8b8-9ed7-4ff4-901b-80be92bd2825	Hamza	hamza@gmail.com	+966999666853	scrypt$32768$8$1$tKVrkxHfRss8Q147r1JZ9g$NOk3gpScVD9j48zzT6zxHFWsfn6KbPWc5vkBzxM4FJY3NEdMooKb0RA0aVgM139OvlNtRyGFA6i2Jod8mbeaiA	customer	active	t	f	2026-12-14 02:00:50.417498+00	2026-12-14 02:01:14.562+00	2026-12-14 02:00:50.417+00
9b4be9bb-9a5b-4483-ad21-e4fd74dc1f1c	Hamed	hskbdb@gamil.com	+096484649	scrypt$32768$8$1$u8s8ievbaxAJBOxVD4upXw$eIzfdY90TRNyO0ycftNQeW0T3-IPfkwok3MVoIdwa6q7rcDEXI6DzEvJQV9nMuY4UcxywXI7ANlBc-9FoT0nOQ	merchant	pending_approval	t	f	2026-12-14 02:10:48.215197+00	2026-12-14 02:10:59.67+00	2026-12-14 02:10:48.215+00
ce2ea280-b650-4966-ba9c-a122e2e56621	Gshbd	bsbbs@gamil.com	+099999999	scrypt$32768$8$1$nz6FOAdb0jkUCFc1skvlCA$6O5NiahawoWSFVzv99ZEK_OywRTRAO7WkFs_QfI1J9RyWV3k8oYJPq3kzaYjHnuJaoB9RX6x8hqoplHOMIIWZQ	pharmacist	pending_approval	t	f	2026-12-14 02:13:01.821521+00	2026-12-14 02:13:10.131+00	2026-12-14 02:13:01.821+00
e80b1587-6aba-4401-b22f-4fca1a56dbd7	Ahmed	aram@gamil.com	+966995465485	scrypt$32768$8$1$VwxBNjkkxlKfYRGlGi94Ag$L4_SawGPSefSb8hWLEQox5Pn9_f16CQjH33MTq_CujtAWpr2_GuDGB_NjvWjuDn6mP_wSVDMYTs5LjC8aSOxvQ	customer	active	t	f	2026-12-14 09:37:11.365597+00	2026-12-14 09:43:07.385+00	2026-12-14 09:37:11.366+00
7c7bcc45-a10d-4c28-97f6-f399426e266d	adnan	alharirimohamed46@gmail.com	+966998439910	scrypt$32768$8$1$LpBGH3Ng2nLOl9BzniiVkw$YVL0ERZwi9_ZBI1x3fe6LeyHsAQ3ZrzDsEjieAACBOdhNpTO0iOJnFx3zZsYM_h3sRuU-IhprCGogKqTvK-ZFw	customer	active	t	f	2026-12-12 22:47:56.416629+00	2026-12-15 09:44:20.919+00	2026-12-12 22:47:56.416+00
6880f5b8-d965-4149-8205-f8bb0ff44723	Checkout Test primary	hf-checkout-b922f4ddff9a-primary@example.test	+966516118357	scrypt$32768$8$1$Vq8T-ElkKQGSwt1OM8Bmwg$Ezv-W9TBcyIiG8bT7LIzZ0KomppHFRI6xn0SWpO26Y3552pfmmSdeslg9dNLzIlGOgKfIaA-ssEQf9QfOk9BnA	customer	pending_verification	f	f	2026-12-11 22:28:42.037905+00	2026-12-11 22:28:42.037905+00	2026-12-11 22:28:42.038+00
86efa20f-7c50-4692-981d-c83dd47aa400	HoneyFlow Commerce customer	hf-commerce-9051c878e7-customer@example.test	+966583619001	scrypt$32768$8$1$h8vSQgV0PM-IQd5vV9ogIQ$GkKWEAx93hZeUf9Eb7LDFw8r8d9qjrxJfwVVqr7YKKphJOet46YbMY0Cca2zNW98hAowzIbHJO-8w4sR2g9MJQ	customer	pending_verification	f	f	2026-12-11 22:28:43.988336+00	2026-12-11 22:28:43.988336+00	2026-12-11 22:28:43.988+00
\.


--
-- Data for Name: honeyflow_verification_tokens; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.honeyflow_verification_tokens (id, user_id, token_hash, purpose, channel, token_kind, expires_at, used_at, attempt_count, created_at) FROM stdin;
728f65fd-0cca-4501-a51b-d5db536683c7	58d131be-be87-4572-981c-1de3bae13cfa	b9387cc9357172937bc2f2a09b056a8ff283e19bf58ba5c5cfa7b3c33668154b	registration	email	code	2026-12-11 22:34:15.048+00	\N	0	2026-12-11 22:29:15.048633+00
cffdbe76-9496-43f7-89af-76d2c682904e	68e68f63-817c-46f5-85e5-c1709d6dd40c	aa12467f43f3edd7ec1aa2f7b9977f7bcf64f81240f36aaa55270acc9b87c5b7	registration	email	code	2026-12-12 22:47:53.11+00	\N	0	2026-12-12 22:42:53.110529+00
6fb415b2-bfe7-4d67-9230-bf51a46c1b51	7c7bcc45-a10d-4c28-97f6-f399426e266d	8d6449c8fdac6e4c3f2297cfaa71ac54b5b8394578e630ad9c78c473dade91ef	registration	email	code	2026-12-12 22:52:56.422+00	2026-12-12 22:48:58.238+00	1	2026-12-12 22:47:56.42314+00
69c48ec3-a745-4122-b154-2702e6e0a462	6880f5b8-d965-4149-8205-f8bb0ff44723	4a19262f7e925e3188c672e980574d9eb406f0dec12fb362ce31e96f18d8873d	registration	email	code	2026-12-11 22:33:42.045+00	\N	0	2026-12-11 22:28:42.046428+00
44271803-cfff-49cc-a90c-b2f20f86b7f1	692e2c21-0811-4b1b-a804-0fa4be2d0f03	52e92568bf3e417d1e761ed926368628de7dc0dfc56632fbf1d78e79ef3794b3	registration	email	code	2026-12-14 01:45:51.267+00	2026-12-14 01:41:28.126+00	0	2026-12-14 01:40:51.267576+00
9c78ecc2-7790-430b-beb8-f58204f07525	86efa20f-7c50-4692-981d-c83dd47aa400	fc444521697f8c2c0908a87d8f10b2626d0b9faecdbf04708bc2bc23472c7341	registration	email	code	2026-12-11 22:33:43.995+00	\N	0	2026-12-11 22:28:43.995807+00
bac83d50-f034-4e47-83fb-003d9467ab06	1f18c8b8-9ed7-4ff4-901b-80be92bd2825	8272cdad4b1d037d20e90d63c718c9a69547ddcfadf070e837b6273911a6755b	registration	email	code	2026-12-14 02:05:50.424+00	2026-12-14 02:01:14.562+00	0	2026-12-14 02:00:50.425348+00
98a1d12e-885c-4188-a2dd-9dcc0e56658d	9b4be9bb-9a5b-4483-ad21-e4fd74dc1f1c	570f81308f201e0916884e5764b01381f83182b835d6ce413fb3daca1dd95ebc	registration	email	code	2026-12-14 02:15:48.251+00	2026-12-14 02:10:59.67+00	0	2026-12-14 02:10:48.251739+00
fc543a7c-9e59-4aa9-82d8-1bab84bdf873	ce2ea280-b650-4966-ba9c-a122e2e56621	a1e3904d33073a1f133ba5facabac1591ab9c359492079d5e6fcdc211146a1f9	registration	email	code	2026-12-14 02:18:01.828+00	2026-12-14 02:13:10.131+00	0	2026-12-14 02:13:01.828705+00
4e961fdc-0f0a-4829-87c8-1238e945bf80	e80b1587-6aba-4401-b22f-4fca1a56dbd7	0fd84e043885d590fdf78d27efc6ae3d750ce1c27d10fdd2945a250abe850ef9	registration	email	code	2026-12-14 09:42:11.377+00	2026-12-14 09:37:32.208+00	0	2026-12-14 09:37:11.377873+00
31148561-ed70-46de-abe5-4ec417351782	7c7bcc45-a10d-4c28-97f6-f399426e266d	f08166f92b1a181233aef2e608aa1bef69ce06d729bce475a6b6050b8d92acf2	password_reset	email	code	2026-12-15 00:02:07.057+00	\N	0	2026-12-14 23:57:07.057631+00
76a7785c-2e60-4a38-b832-660c0e22a824	c5b8103c-64dd-4784-8d0c-06b2df3738f4	d283c56f28373c86bdc6ef6ca49ccfafa6a071c51aba4b7724e8d79da57f2c63	registration	email	code	2026-12-17 04:10:26.359+00	2026-12-17 04:06:07.461+00	0	2026-12-17 04:05:26.359683+00
a5eb8948-5d79-46b1-9fb6-f5899bdab6ab	12b461f8-a97e-4cc5-894e-6302ec686639	e083e275b69fe95995c082b5887eba2562188173cb721cfcc4784281dd49c71a	registration	email	code	2026-12-18 01:39:16.149+00	\N	0	2026-12-18 01:34:16.150004+00
\.


--
-- Data for Name: honeyflow_wishlist_items; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.honeyflow_wishlist_items (id, user_id, product_id, created_at) FROM stdin;
\.


--
-- Name: honeyflow_account_approvals honeyflow_account_approvals_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_account_approvals
    ADD CONSTRAINT honeyflow_account_approvals_pkey PRIMARY KEY (id);


--
-- Name: honeyflow_account_approvals honeyflow_account_approvals_user_id_unique; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_account_approvals
    ADD CONSTRAINT honeyflow_account_approvals_user_id_unique UNIQUE (user_id);


--
-- Name: honeyflow_account_notifications honeyflow_account_notifications_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_account_notifications
    ADD CONSTRAINT honeyflow_account_notifications_pkey PRIMARY KEY (id);


--
-- Name: honeyflow_auth_rate_limits honeyflow_auth_rate_limits_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_auth_rate_limits
    ADD CONSTRAINT honeyflow_auth_rate_limits_pkey PRIMARY KEY (bucket_hash);


--
-- Name: honeyflow_auth_sessions honeyflow_auth_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_auth_sessions
    ADD CONSTRAINT honeyflow_auth_sessions_pkey PRIMARY KEY (id);


--
-- Name: honeyflow_cart_items honeyflow_cart_items_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_cart_items
    ADD CONSTRAINT honeyflow_cart_items_pkey PRIMARY KEY (id);


--
-- Name: honeyflow_cart_merge_receipts honeyflow_cart_merge_receipts_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_cart_merge_receipts
    ADD CONSTRAINT honeyflow_cart_merge_receipts_pkey PRIMARY KEY (id);


--
-- Name: honeyflow_delivery_addresses honeyflow_delivery_addresses_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_delivery_addresses
    ADD CONSTRAINT honeyflow_delivery_addresses_pkey PRIMARY KEY (id);


--
-- Name: honeyflow_delivery_assignments honeyflow_delivery_assignments_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_delivery_assignments
    ADD CONSTRAINT honeyflow_delivery_assignments_pkey PRIMARY KEY (id);


--
-- Name: honeyflow_delivery_locations honeyflow_delivery_locations_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_delivery_locations
    ADD CONSTRAINT honeyflow_delivery_locations_pkey PRIMARY KEY (id);


--
-- Name: honeyflow_delivery_method_routes honeyflow_delivery_method_routes_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_delivery_method_routes
    ADD CONSTRAINT honeyflow_delivery_method_routes_pkey PRIMARY KEY (id);


--
-- Name: honeyflow_delivery_methods honeyflow_delivery_methods_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_delivery_methods
    ADD CONSTRAINT honeyflow_delivery_methods_pkey PRIMARY KEY (id);


--
-- Name: honeyflow_delivery_pickup_locations honeyflow_delivery_pickup_locations_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_delivery_pickup_locations
    ADD CONSTRAINT honeyflow_delivery_pickup_locations_pkey PRIMARY KEY (id);


--
-- Name: honeyflow_order_items honeyflow_order_items_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_order_items
    ADD CONSTRAINT honeyflow_order_items_pkey PRIMARY KEY (id);


--
-- Name: honeyflow_orders honeyflow_orders_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_orders
    ADD CONSTRAINT honeyflow_orders_pkey PRIMARY KEY (id);


--
-- Name: honeyflow_payment_methods honeyflow_payment_methods_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_payment_methods
    ADD CONSTRAINT honeyflow_payment_methods_pkey PRIMARY KEY (id);


--
-- Name: honeyflow_product_categories honeyflow_product_categories_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_product_categories
    ADD CONSTRAINT honeyflow_product_categories_pkey PRIMARY KEY (id);


--
-- Name: honeyflow_product_images honeyflow_product_images_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_product_images
    ADD CONSTRAINT honeyflow_product_images_pkey PRIMARY KEY (id);


--
-- Name: honeyflow_products honeyflow_products_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_products
    ADD CONSTRAINT honeyflow_products_pkey PRIMARY KEY (id);


--
-- Name: honeyflow_professional_application_reviews honeyflow_professional_application_reviews_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_professional_application_reviews
    ADD CONSTRAINT honeyflow_professional_application_reviews_pkey PRIMARY KEY (id);


--
-- Name: honeyflow_professional_documents honeyflow_professional_documents_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_professional_documents
    ADD CONSTRAINT honeyflow_professional_documents_pkey PRIMARY KEY (id);


--
-- Name: honeyflow_quotation_modification_requests honeyflow_quotation_modification_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_quotation_modification_requests
    ADD CONSTRAINT honeyflow_quotation_modification_requests_pkey PRIMARY KEY (id);


--
-- Name: honeyflow_quotation_request_items honeyflow_quotation_request_items_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_quotation_request_items
    ADD CONSTRAINT honeyflow_quotation_request_items_pkey PRIMARY KEY (id);


--
-- Name: honeyflow_quotation_requests honeyflow_quotation_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_quotation_requests
    ADD CONSTRAINT honeyflow_quotation_requests_pkey PRIMARY KEY (id);


--
-- Name: honeyflow_quotation_status_history honeyflow_quotation_status_history_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_quotation_status_history
    ADD CONSTRAINT honeyflow_quotation_status_history_pkey PRIMARY KEY (id);


--
-- Name: honeyflow_recent_searches honeyflow_recent_searches_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_recent_searches
    ADD CONSTRAINT honeyflow_recent_searches_pkey PRIMARY KEY (id);


--
-- Name: honeyflow_support_contact_settings honeyflow_support_contact_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_support_contact_settings
    ADD CONSTRAINT honeyflow_support_contact_settings_pkey PRIMARY KEY (id);


--
-- Name: honeyflow_support_message_replies honeyflow_support_message_replies_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_support_message_replies
    ADD CONSTRAINT honeyflow_support_message_replies_pkey PRIMARY KEY (id);


--
-- Name: honeyflow_support_messages honeyflow_support_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_support_messages
    ADD CONSTRAINT honeyflow_support_messages_pkey PRIMARY KEY (id);


--
-- Name: honeyflow_user_profiles honeyflow_user_profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_user_profiles
    ADD CONSTRAINT honeyflow_user_profiles_pkey PRIMARY KEY (user_id);


--
-- Name: honeyflow_users honeyflow_users_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_users
    ADD CONSTRAINT honeyflow_users_pkey PRIMARY KEY (id);


--
-- Name: honeyflow_verification_tokens honeyflow_verification_tokens_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_verification_tokens
    ADD CONSTRAINT honeyflow_verification_tokens_pkey PRIMARY KEY (id);


--
-- Name: honeyflow_wishlist_items honeyflow_wishlist_items_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_wishlist_items
    ADD CONSTRAINT honeyflow_wishlist_items_pkey PRIMARY KEY (id);


--
-- Name: honeyflow_approvals_reviewer_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_approvals_reviewer_idx ON public.honeyflow_account_approvals USING btree (reviewed_by);


--
-- Name: honeyflow_approvals_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_approvals_status_idx ON public.honeyflow_account_approvals USING btree (status, created_at);


--
-- Name: honeyflow_auth_rate_action_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_auth_rate_action_idx ON public.honeyflow_auth_rate_limits USING btree (action);


--
-- Name: honeyflow_auth_rate_expiry_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_auth_rate_expiry_idx ON public.honeyflow_auth_rate_limits USING btree (expires_at);


--
-- Name: honeyflow_auth_session_token_uq; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX honeyflow_auth_session_token_uq ON public.honeyflow_auth_sessions USING btree (token_hash);


--
-- Name: honeyflow_auth_sessions_user_expiry_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_auth_sessions_user_expiry_idx ON public.honeyflow_auth_sessions USING btree (user_id, expires_at);


--
-- Name: honeyflow_cart_items_user_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_cart_items_user_idx ON public.honeyflow_cart_items USING btree (user_id, updated_at);


--
-- Name: honeyflow_cart_items_user_product_uq; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX honeyflow_cart_items_user_product_uq ON public.honeyflow_cart_items USING btree (user_id, product_id);


--
-- Name: honeyflow_cart_merge_receipts_user_merge_uq; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX honeyflow_cart_merge_receipts_user_merge_uq ON public.honeyflow_cart_merge_receipts USING btree (user_id, merge_id);


--
-- Name: honeyflow_delivery_addresses_one_default_uq; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX honeyflow_delivery_addresses_one_default_uq ON public.honeyflow_delivery_addresses USING btree (user_id) WHERE is_default;


--
-- Name: honeyflow_delivery_addresses_user_created_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_delivery_addresses_user_created_idx ON public.honeyflow_delivery_addresses USING btree (user_id, created_at);


--
-- Name: honeyflow_delivery_addresses_user_default_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_delivery_addresses_user_default_idx ON public.honeyflow_delivery_addresses USING btree (user_id, is_default);


--
-- Name: honeyflow_delivery_assignments_agent_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_delivery_assignments_agent_status_idx ON public.honeyflow_delivery_assignments USING btree (delivery_agent_id, status, updated_at);


--
-- Name: honeyflow_delivery_assignments_order_uq; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX honeyflow_delivery_assignments_order_uq ON public.honeyflow_delivery_assignments USING btree (order_id);


--
-- Name: honeyflow_delivery_locations_agent_recorded_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_delivery_locations_agent_recorded_idx ON public.honeyflow_delivery_locations USING btree (delivery_agent_id, recorded_at);


--
-- Name: honeyflow_delivery_locations_assignment_uq; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX honeyflow_delivery_locations_assignment_uq ON public.honeyflow_delivery_locations USING btree (delivery_assignment_id);


--
-- Name: honeyflow_delivery_method_routes_active_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_delivery_method_routes_active_idx ON public.honeyflow_delivery_method_routes USING btree (delivery_method_id, is_active, destination_city_code);


--
-- Name: honeyflow_delivery_method_routes_destination_uq; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX honeyflow_delivery_method_routes_destination_uq ON public.honeyflow_delivery_method_routes USING btree (delivery_method_id, destination_city_code);


--
-- Name: honeyflow_delivery_methods_active_order_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_delivery_methods_active_order_idx ON public.honeyflow_delivery_methods USING btree (is_active, sort_order, id);


--
-- Name: honeyflow_delivery_methods_code_uq; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX honeyflow_delivery_methods_code_uq ON public.honeyflow_delivery_methods USING btree (code);


--
-- Name: honeyflow_delivery_pickup_locations_active_city_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_delivery_pickup_locations_active_city_idx ON public.honeyflow_delivery_pickup_locations USING btree (delivery_method_id, is_active, city_code);


--
-- Name: honeyflow_delivery_pickup_locations_method_code_uq; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX honeyflow_delivery_pickup_locations_method_code_uq ON public.honeyflow_delivery_pickup_locations USING btree (delivery_method_id, code);


--
-- Name: honeyflow_notifications_user_category_created_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_notifications_user_category_created_idx ON public.honeyflow_account_notifications USING btree (user_id, category, created_at);


--
-- Name: honeyflow_notifications_user_created_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_notifications_user_created_idx ON public.honeyflow_account_notifications USING btree (user_id, created_at);


--
-- Name: honeyflow_notifications_user_event_key_uq; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX honeyflow_notifications_user_event_key_uq ON public.honeyflow_account_notifications USING btree (user_id, event_key);


--
-- Name: honeyflow_order_items_order_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_order_items_order_idx ON public.honeyflow_order_items USING btree (order_id, id);


--
-- Name: honeyflow_order_items_product_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_order_items_product_idx ON public.honeyflow_order_items USING btree (product_id);


--
-- Name: honeyflow_orders_reference_uq; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX honeyflow_orders_reference_uq ON public.honeyflow_orders USING btree (reference);


--
-- Name: honeyflow_orders_status_created_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_orders_status_created_idx ON public.honeyflow_orders USING btree (status, created_at);


--
-- Name: honeyflow_orders_user_created_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_orders_user_created_idx ON public.honeyflow_orders USING btree (user_id, created_at);


--
-- Name: honeyflow_orders_user_idempotency_uq; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX honeyflow_orders_user_idempotency_uq ON public.honeyflow_orders USING btree (user_id, idempotency_key);


--
-- Name: honeyflow_payment_methods_active_order_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_payment_methods_active_order_idx ON public.honeyflow_payment_methods USING btree (is_active, sort_order, id);


--
-- Name: honeyflow_payment_methods_code_uq; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX honeyflow_payment_methods_code_uq ON public.honeyflow_payment_methods USING btree (code);


--
-- Name: honeyflow_pro_app_reviews_approval_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_pro_app_reviews_approval_idx ON public.honeyflow_professional_application_reviews USING btree (approval_id, reviewed_at);


--
-- Name: honeyflow_pro_app_reviews_user_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_pro_app_reviews_user_idx ON public.honeyflow_professional_application_reviews USING btree (user_id, reviewed_at);


--
-- Name: honeyflow_pro_docs_approval_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_pro_docs_approval_idx ON public.honeyflow_professional_documents USING btree (approval_id, review_status);


--
-- Name: honeyflow_pro_docs_storage_key_uq; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX honeyflow_pro_docs_storage_key_uq ON public.honeyflow_professional_documents USING btree (storage_key);


--
-- Name: honeyflow_pro_docs_user_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_pro_docs_user_idx ON public.honeyflow_professional_documents USING btree (user_id, created_at);


--
-- Name: honeyflow_product_categories_active_order_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_product_categories_active_order_idx ON public.honeyflow_product_categories USING btree (is_active, sort_order, id);


--
-- Name: honeyflow_product_categories_slug_uq; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX honeyflow_product_categories_slug_uq ON public.honeyflow_product_categories USING btree (slug);


--
-- Name: honeyflow_product_images_product_order_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_product_images_product_order_idx ON public.honeyflow_product_images USING btree (product_id, is_primary, sort_order, id);


--
-- Name: honeyflow_product_images_product_ref_uq; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX honeyflow_product_images_product_ref_uq ON public.honeyflow_product_images USING btree (product_id, image_ref);


--
-- Name: honeyflow_products_catalog_order_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_products_catalog_order_idx ON public.honeyflow_products USING btree (status, sort_order, id);


--
-- Name: honeyflow_products_category_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_products_category_status_idx ON public.honeyflow_products USING btree (category_id, status, availability, sort_order, id);


--
-- Name: honeyflow_products_created_at_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_products_created_at_idx ON public.honeyflow_products USING btree (status, availability, created_at, id);


--
-- Name: honeyflow_products_featured_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_products_featured_idx ON public.honeyflow_products USING btree (status, featured, sort_order);


--
-- Name: honeyflow_products_name_ar_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_products_name_ar_idx ON public.honeyflow_products USING btree (status, availability, name_ar, id);


--
-- Name: honeyflow_products_name_en_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_products_name_en_idx ON public.honeyflow_products USING btree (status, availability, name_en, id);


--
-- Name: honeyflow_products_professional_price_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_products_professional_price_idx ON public.honeyflow_products USING btree (status, availability, professional_price, id);


--
-- Name: honeyflow_products_retail_price_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_products_retail_price_idx ON public.honeyflow_products USING btree (status, availability, retail_price, id);


--
-- Name: honeyflow_products_slug_uq; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX honeyflow_products_slug_uq ON public.honeyflow_products USING btree (slug);


--
-- Name: honeyflow_products_weight_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_products_weight_idx ON public.honeyflow_products USING btree (status, availability, weight_unit, weight, id);


--
-- Name: honeyflow_profiles_city_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_profiles_city_idx ON public.honeyflow_user_profiles USING btree (city);


--
-- Name: honeyflow_quotation_history_qid_created_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_quotation_history_qid_created_idx ON public.honeyflow_quotation_status_history USING btree (quotation_request_id, created_at);


--
-- Name: honeyflow_quotation_mod_req_qid_created_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_quotation_mod_req_qid_created_idx ON public.honeyflow_quotation_modification_requests USING btree (quotation_request_id, created_at);


--
-- Name: honeyflow_quotation_request_items_product_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_quotation_request_items_product_idx ON public.honeyflow_quotation_request_items USING btree (product_id);


--
-- Name: honeyflow_quotation_request_items_req_product_uq; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX honeyflow_quotation_request_items_req_product_uq ON public.honeyflow_quotation_request_items USING btree (quotation_request_id, product_id);


--
-- Name: honeyflow_quotation_requests_qstatus_created_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_quotation_requests_qstatus_created_idx ON public.honeyflow_quotation_requests USING btree (quotation_status, created_at);


--
-- Name: honeyflow_quotation_requests_qstatus_expiry_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_quotation_requests_qstatus_expiry_idx ON public.honeyflow_quotation_requests USING btree (quotation_status, expires_at);


--
-- Name: honeyflow_quotation_requests_ref_uq; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX honeyflow_quotation_requests_ref_uq ON public.honeyflow_quotation_requests USING btree (reference_number);


--
-- Name: honeyflow_quotation_requests_status_created_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_quotation_requests_status_created_idx ON public.honeyflow_quotation_requests USING btree (status, created_at);


--
-- Name: honeyflow_quotation_requests_user_created_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_quotation_requests_user_created_idx ON public.honeyflow_quotation_requests USING btree (user_id, created_at);


--
-- Name: honeyflow_quotation_requests_user_idempotency_uq; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX honeyflow_quotation_requests_user_idempotency_uq ON public.honeyflow_quotation_requests USING btree (user_id, idempotency_key);


--
-- Name: honeyflow_recent_searches_user_query_uq; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX honeyflow_recent_searches_user_query_uq ON public.honeyflow_recent_searches USING btree (user_id, normalized_query);


--
-- Name: honeyflow_recent_searches_user_time_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_recent_searches_user_time_idx ON public.honeyflow_recent_searches USING btree (user_id, searched_at);


--
-- Name: honeyflow_support_messages_email_created_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_support_messages_email_created_idx ON public.honeyflow_support_messages USING btree (email, created_at);


--
-- Name: honeyflow_support_messages_idempotency_uq; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX honeyflow_support_messages_idempotency_uq ON public.honeyflow_support_messages USING btree (idempotency_key_hash);


--
-- Name: honeyflow_support_messages_order_reference_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_support_messages_order_reference_idx ON public.honeyflow_support_messages USING btree (order_reference);


--
-- Name: honeyflow_support_messages_reference_uq; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX honeyflow_support_messages_reference_uq ON public.honeyflow_support_messages USING btree (reference);


--
-- Name: honeyflow_support_messages_status_created_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_support_messages_status_created_idx ON public.honeyflow_support_messages USING btree (status, created_at);


--
-- Name: honeyflow_support_messages_type_created_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_support_messages_type_created_idx ON public.honeyflow_support_messages USING btree (inquiry_type, created_at);


--
-- Name: honeyflow_support_replies_message_created_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_support_replies_message_created_idx ON public.honeyflow_support_message_replies USING btree (support_message_id, created_at);


--
-- Name: honeyflow_users_email_uq; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX honeyflow_users_email_uq ON public.honeyflow_users USING btree (email);


--
-- Name: honeyflow_users_phone_uq; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX honeyflow_users_phone_uq ON public.honeyflow_users USING btree (phone);


--
-- Name: honeyflow_users_type_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_users_type_status_idx ON public.honeyflow_users USING btree (account_type, status);


--
-- Name: honeyflow_verification_expiry_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_verification_expiry_idx ON public.honeyflow_verification_tokens USING btree (expires_at);


--
-- Name: honeyflow_verification_token_hash_uq; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX honeyflow_verification_token_hash_uq ON public.honeyflow_verification_tokens USING btree (token_hash);


--
-- Name: honeyflow_verification_user_purpose_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_verification_user_purpose_idx ON public.honeyflow_verification_tokens USING btree (user_id, purpose, created_at);


--
-- Name: honeyflow_wishlist_items_user_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX honeyflow_wishlist_items_user_idx ON public.honeyflow_wishlist_items USING btree (user_id, created_at);


--
-- Name: honeyflow_wishlist_items_user_product_uq; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX honeyflow_wishlist_items_user_product_uq ON public.honeyflow_wishlist_items USING btree (user_id, product_id);


--
-- Name: honeyflow_account_approvals honeyflow_account_approvals_reviewed_by_honeyflow_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_account_approvals
    ADD CONSTRAINT honeyflow_account_approvals_reviewed_by_honeyflow_users_id_fk FOREIGN KEY (reviewed_by) REFERENCES public.honeyflow_users(id) ON DELETE SET NULL;


--
-- Name: honeyflow_account_approvals honeyflow_account_approvals_user_id_honeyflow_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_account_approvals
    ADD CONSTRAINT honeyflow_account_approvals_user_id_honeyflow_users_id_fk FOREIGN KEY (user_id) REFERENCES public.honeyflow_users(id) ON DELETE CASCADE;


--
-- Name: honeyflow_account_notifications honeyflow_account_notifications_user_id_honeyflow_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_account_notifications
    ADD CONSTRAINT honeyflow_account_notifications_user_id_honeyflow_users_id_fk FOREIGN KEY (user_id) REFERENCES public.honeyflow_users(id) ON DELETE CASCADE;


--
-- Name: honeyflow_auth_sessions honeyflow_auth_sessions_user_id_honeyflow_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_auth_sessions
    ADD CONSTRAINT honeyflow_auth_sessions_user_id_honeyflow_users_id_fk FOREIGN KEY (user_id) REFERENCES public.honeyflow_users(id) ON DELETE CASCADE;


--
-- Name: honeyflow_cart_items honeyflow_cart_items_product_id_honeyflow_products_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_cart_items
    ADD CONSTRAINT honeyflow_cart_items_product_id_honeyflow_products_id_fk FOREIGN KEY (product_id) REFERENCES public.honeyflow_products(id) ON DELETE CASCADE;


--
-- Name: honeyflow_cart_items honeyflow_cart_items_user_id_honeyflow_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_cart_items
    ADD CONSTRAINT honeyflow_cart_items_user_id_honeyflow_users_id_fk FOREIGN KEY (user_id) REFERENCES public.honeyflow_users(id) ON DELETE CASCADE;


--
-- Name: honeyflow_cart_merge_receipts honeyflow_cart_merge_receipts_user_id_honeyflow_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_cart_merge_receipts
    ADD CONSTRAINT honeyflow_cart_merge_receipts_user_id_honeyflow_users_id_fk FOREIGN KEY (user_id) REFERENCES public.honeyflow_users(id) ON DELETE CASCADE;


--
-- Name: honeyflow_delivery_addresses honeyflow_delivery_addresses_user_id_honeyflow_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_delivery_addresses
    ADD CONSTRAINT honeyflow_delivery_addresses_user_id_honeyflow_users_id_fk FOREIGN KEY (user_id) REFERENCES public.honeyflow_users(id) ON DELETE CASCADE;


--
-- Name: honeyflow_delivery_assignments honeyflow_delivery_assignments_assigned_by_honeyflow_users_id_f; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_delivery_assignments
    ADD CONSTRAINT honeyflow_delivery_assignments_assigned_by_honeyflow_users_id_f FOREIGN KEY (assigned_by) REFERENCES public.honeyflow_users(id) ON DELETE SET NULL;


--
-- Name: honeyflow_delivery_assignments honeyflow_delivery_assignments_delivery_agent_id_honeyflow_user; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_delivery_assignments
    ADD CONSTRAINT honeyflow_delivery_assignments_delivery_agent_id_honeyflow_user FOREIGN KEY (delivery_agent_id) REFERENCES public.honeyflow_users(id) ON DELETE RESTRICT;


--
-- Name: honeyflow_delivery_assignments honeyflow_delivery_assignments_order_id_honeyflow_orders_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_delivery_assignments
    ADD CONSTRAINT honeyflow_delivery_assignments_order_id_honeyflow_orders_id_fk FOREIGN KEY (order_id) REFERENCES public.honeyflow_orders(id) ON DELETE CASCADE;


--
-- Name: honeyflow_delivery_locations honeyflow_delivery_locations_delivery_agent_id_honeyflow_users_; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_delivery_locations
    ADD CONSTRAINT honeyflow_delivery_locations_delivery_agent_id_honeyflow_users_ FOREIGN KEY (delivery_agent_id) REFERENCES public.honeyflow_users(id) ON DELETE CASCADE;


--
-- Name: honeyflow_delivery_locations honeyflow_delivery_locations_delivery_assignment_id_honeyflow_d; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_delivery_locations
    ADD CONSTRAINT honeyflow_delivery_locations_delivery_assignment_id_honeyflow_d FOREIGN KEY (delivery_assignment_id) REFERENCES public.honeyflow_delivery_assignments(id) ON DELETE CASCADE;


--
-- Name: honeyflow_delivery_method_routes honeyflow_delivery_method_routes_delivery_method_id_honeyflow_d; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_delivery_method_routes
    ADD CONSTRAINT honeyflow_delivery_method_routes_delivery_method_id_honeyflow_d FOREIGN KEY (delivery_method_id) REFERENCES public.honeyflow_delivery_methods(id) ON DELETE CASCADE;


--
-- Name: honeyflow_delivery_pickup_locations honeyflow_delivery_pickup_locations_delivery_method_id_honeyflo; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_delivery_pickup_locations
    ADD CONSTRAINT honeyflow_delivery_pickup_locations_delivery_method_id_honeyflo FOREIGN KEY (delivery_method_id) REFERENCES public.honeyflow_delivery_methods(id) ON DELETE CASCADE;


--
-- Name: honeyflow_order_items honeyflow_order_items_order_id_honeyflow_orders_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_order_items
    ADD CONSTRAINT honeyflow_order_items_order_id_honeyflow_orders_id_fk FOREIGN KEY (order_id) REFERENCES public.honeyflow_orders(id) ON DELETE CASCADE;


--
-- Name: honeyflow_order_items honeyflow_order_items_product_id_honeyflow_products_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_order_items
    ADD CONSTRAINT honeyflow_order_items_product_id_honeyflow_products_id_fk FOREIGN KEY (product_id) REFERENCES public.honeyflow_products(id) ON DELETE SET NULL;


--
-- Name: honeyflow_orders honeyflow_orders_address_id_honeyflow_delivery_addresses_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_orders
    ADD CONSTRAINT honeyflow_orders_address_id_honeyflow_delivery_addresses_id_fk FOREIGN KEY (address_id) REFERENCES public.honeyflow_delivery_addresses(id) ON DELETE SET NULL;


--
-- Name: honeyflow_orders honeyflow_orders_pickup_location_id_honeyflow_delivery_pickup_l; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_orders
    ADD CONSTRAINT honeyflow_orders_pickup_location_id_honeyflow_delivery_pickup_l FOREIGN KEY (pickup_location_id) REFERENCES public.honeyflow_delivery_pickup_locations(id) ON DELETE SET NULL;


--
-- Name: honeyflow_orders honeyflow_orders_user_id_honeyflow_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_orders
    ADD CONSTRAINT honeyflow_orders_user_id_honeyflow_users_id_fk FOREIGN KEY (user_id) REFERENCES public.honeyflow_users(id) ON DELETE CASCADE;


--
-- Name: honeyflow_product_categories honeyflow_product_categories_created_by_honeyflow_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_product_categories
    ADD CONSTRAINT honeyflow_product_categories_created_by_honeyflow_users_id_fk FOREIGN KEY (created_by) REFERENCES public.honeyflow_users(id) ON DELETE SET NULL;


--
-- Name: honeyflow_product_categories honeyflow_product_categories_updated_by_honeyflow_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_product_categories
    ADD CONSTRAINT honeyflow_product_categories_updated_by_honeyflow_users_id_fk FOREIGN KEY (updated_by) REFERENCES public.honeyflow_users(id) ON DELETE SET NULL;


--
-- Name: honeyflow_product_images honeyflow_product_images_created_by_honeyflow_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_product_images
    ADD CONSTRAINT honeyflow_product_images_created_by_honeyflow_users_id_fk FOREIGN KEY (created_by) REFERENCES public.honeyflow_users(id) ON DELETE SET NULL;


--
-- Name: honeyflow_product_images honeyflow_product_images_product_id_honeyflow_products_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_product_images
    ADD CONSTRAINT honeyflow_product_images_product_id_honeyflow_products_id_fk FOREIGN KEY (product_id) REFERENCES public.honeyflow_products(id) ON DELETE CASCADE;


--
-- Name: honeyflow_products honeyflow_products_category_id_honeyflow_product_categories_id_; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_products
    ADD CONSTRAINT honeyflow_products_category_id_honeyflow_product_categories_id_ FOREIGN KEY (category_id) REFERENCES public.honeyflow_product_categories(id) ON DELETE RESTRICT;


--
-- Name: honeyflow_products honeyflow_products_created_by_honeyflow_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_products
    ADD CONSTRAINT honeyflow_products_created_by_honeyflow_users_id_fk FOREIGN KEY (created_by) REFERENCES public.honeyflow_users(id) ON DELETE SET NULL;


--
-- Name: honeyflow_products honeyflow_products_updated_by_honeyflow_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_products
    ADD CONSTRAINT honeyflow_products_updated_by_honeyflow_users_id_fk FOREIGN KEY (updated_by) REFERENCES public.honeyflow_users(id) ON DELETE SET NULL;


--
-- Name: honeyflow_professional_application_reviews honeyflow_professional_application_reviews_approval_id_honeyflo; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_professional_application_reviews
    ADD CONSTRAINT honeyflow_professional_application_reviews_approval_id_honeyflo FOREIGN KEY (approval_id) REFERENCES public.honeyflow_account_approvals(id) ON DELETE CASCADE;


--
-- Name: honeyflow_professional_application_reviews honeyflow_professional_application_reviews_reviewer_id_honeyflo; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_professional_application_reviews
    ADD CONSTRAINT honeyflow_professional_application_reviews_reviewer_id_honeyflo FOREIGN KEY (reviewer_id) REFERENCES public.honeyflow_users(id) ON DELETE SET NULL;


--
-- Name: honeyflow_professional_application_reviews honeyflow_professional_application_reviews_user_id_honeyflow_us; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_professional_application_reviews
    ADD CONSTRAINT honeyflow_professional_application_reviews_user_id_honeyflow_us FOREIGN KEY (user_id) REFERENCES public.honeyflow_users(id) ON DELETE CASCADE;


--
-- Name: honeyflow_professional_documents honeyflow_professional_documents_approval_id_honeyflow_account_; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_professional_documents
    ADD CONSTRAINT honeyflow_professional_documents_approval_id_honeyflow_account_ FOREIGN KEY (approval_id) REFERENCES public.honeyflow_account_approvals(id) ON DELETE CASCADE;


--
-- Name: honeyflow_professional_documents honeyflow_professional_documents_reviewed_by_honeyflow_users_id; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_professional_documents
    ADD CONSTRAINT honeyflow_professional_documents_reviewed_by_honeyflow_users_id FOREIGN KEY (reviewed_by) REFERENCES public.honeyflow_users(id) ON DELETE SET NULL;


--
-- Name: honeyflow_professional_documents honeyflow_professional_documents_user_id_honeyflow_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_professional_documents
    ADD CONSTRAINT honeyflow_professional_documents_user_id_honeyflow_users_id_fk FOREIGN KEY (user_id) REFERENCES public.honeyflow_users(id) ON DELETE CASCADE;


--
-- Name: honeyflow_quotation_modification_requests honeyflow_quotation_modification_requests_quotation_request_id_; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_quotation_modification_requests
    ADD CONSTRAINT honeyflow_quotation_modification_requests_quotation_request_id_ FOREIGN KEY (quotation_request_id) REFERENCES public.honeyflow_quotation_requests(id) ON DELETE CASCADE;


--
-- Name: honeyflow_quotation_modification_requests honeyflow_quotation_modification_requests_user_id_honeyflow_use; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_quotation_modification_requests
    ADD CONSTRAINT honeyflow_quotation_modification_requests_user_id_honeyflow_use FOREIGN KEY (user_id) REFERENCES public.honeyflow_users(id) ON DELETE CASCADE;


--
-- Name: honeyflow_quotation_request_items honeyflow_quotation_request_items_product_id_honeyflow_products; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_quotation_request_items
    ADD CONSTRAINT honeyflow_quotation_request_items_product_id_honeyflow_products FOREIGN KEY (product_id) REFERENCES public.honeyflow_products(id) ON DELETE RESTRICT;


--
-- Name: honeyflow_quotation_request_items honeyflow_quotation_request_items_quotation_request_id_honeyflo; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_quotation_request_items
    ADD CONSTRAINT honeyflow_quotation_request_items_quotation_request_id_honeyflo FOREIGN KEY (quotation_request_id) REFERENCES public.honeyflow_quotation_requests(id) ON DELETE CASCADE;


--
-- Name: honeyflow_quotation_requests honeyflow_quotation_requests_accepted_by_honeyflow_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_quotation_requests
    ADD CONSTRAINT honeyflow_quotation_requests_accepted_by_honeyflow_users_id_fk FOREIGN KEY (accepted_by) REFERENCES public.honeyflow_users(id) ON DELETE SET NULL;


--
-- Name: honeyflow_quotation_requests honeyflow_quotation_requests_priced_by_honeyflow_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_quotation_requests
    ADD CONSTRAINT honeyflow_quotation_requests_priced_by_honeyflow_users_id_fk FOREIGN KEY (priced_by) REFERENCES public.honeyflow_users(id) ON DELETE SET NULL;


--
-- Name: honeyflow_quotation_requests honeyflow_quotation_requests_rejected_by_honeyflow_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_quotation_requests
    ADD CONSTRAINT honeyflow_quotation_requests_rejected_by_honeyflow_users_id_fk FOREIGN KEY (rejected_by) REFERENCES public.honeyflow_users(id) ON DELETE SET NULL;


--
-- Name: honeyflow_quotation_requests honeyflow_quotation_requests_user_id_honeyflow_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_quotation_requests
    ADD CONSTRAINT honeyflow_quotation_requests_user_id_honeyflow_users_id_fk FOREIGN KEY (user_id) REFERENCES public.honeyflow_users(id) ON DELETE CASCADE;


--
-- Name: honeyflow_quotation_status_history honeyflow_quotation_status_history_actor_user_id_honeyflow_user; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_quotation_status_history
    ADD CONSTRAINT honeyflow_quotation_status_history_actor_user_id_honeyflow_user FOREIGN KEY (actor_user_id) REFERENCES public.honeyflow_users(id) ON DELETE SET NULL;


--
-- Name: honeyflow_quotation_status_history honeyflow_quotation_status_history_quotation_request_id_honeyfl; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_quotation_status_history
    ADD CONSTRAINT honeyflow_quotation_status_history_quotation_request_id_honeyfl FOREIGN KEY (quotation_request_id) REFERENCES public.honeyflow_quotation_requests(id) ON DELETE CASCADE;


--
-- Name: honeyflow_recent_searches honeyflow_recent_searches_user_id_honeyflow_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_recent_searches
    ADD CONSTRAINT honeyflow_recent_searches_user_id_honeyflow_users_id_fk FOREIGN KEY (user_id) REFERENCES public.honeyflow_users(id) ON DELETE CASCADE;


--
-- Name: honeyflow_support_contact_settings honeyflow_support_contact_settings_updated_by_honeyflow_users_i; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_support_contact_settings
    ADD CONSTRAINT honeyflow_support_contact_settings_updated_by_honeyflow_users_i FOREIGN KEY (updated_by) REFERENCES public.honeyflow_users(id) ON DELETE SET NULL;


--
-- Name: honeyflow_support_message_replies honeyflow_support_message_replies_staff_user_id_honeyflow_users; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_support_message_replies
    ADD CONSTRAINT honeyflow_support_message_replies_staff_user_id_honeyflow_users FOREIGN KEY (staff_user_id) REFERENCES public.honeyflow_users(id) ON DELETE SET NULL;


--
-- Name: honeyflow_support_message_replies honeyflow_support_message_replies_support_message_id_honeyflow_; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_support_message_replies
    ADD CONSTRAINT honeyflow_support_message_replies_support_message_id_honeyflow_ FOREIGN KEY (support_message_id) REFERENCES public.honeyflow_support_messages(id) ON DELETE CASCADE;


--
-- Name: honeyflow_support_messages honeyflow_support_messages_user_id_honeyflow_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_support_messages
    ADD CONSTRAINT honeyflow_support_messages_user_id_honeyflow_users_id_fk FOREIGN KEY (user_id) REFERENCES public.honeyflow_users(id) ON DELETE SET NULL;


--
-- Name: honeyflow_user_profiles honeyflow_user_profiles_user_id_honeyflow_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_user_profiles
    ADD CONSTRAINT honeyflow_user_profiles_user_id_honeyflow_users_id_fk FOREIGN KEY (user_id) REFERENCES public.honeyflow_users(id) ON DELETE CASCADE;


--
-- Name: honeyflow_verification_tokens honeyflow_verification_tokens_user_id_honeyflow_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_verification_tokens
    ADD CONSTRAINT honeyflow_verification_tokens_user_id_honeyflow_users_id_fk FOREIGN KEY (user_id) REFERENCES public.honeyflow_users(id) ON DELETE CASCADE;


--
-- Name: honeyflow_wishlist_items honeyflow_wishlist_items_product_id_honeyflow_products_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_wishlist_items
    ADD CONSTRAINT honeyflow_wishlist_items_product_id_honeyflow_products_id_fk FOREIGN KEY (product_id) REFERENCES public.honeyflow_products(id) ON DELETE CASCADE;


--
-- Name: honeyflow_wishlist_items honeyflow_wishlist_items_user_id_honeyflow_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.honeyflow_wishlist_items
    ADD CONSTRAINT honeyflow_wishlist_items_user_id_honeyflow_users_id_fk FOREIGN KEY (user_id) REFERENCES public.honeyflow_users(id) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--

\unrestrict ZtO9LyACiNkYaHbxS4qDeELhGdD9KCP4ttvKFZ5UmosnPHUMdOJtbBpXlgkWu1T

