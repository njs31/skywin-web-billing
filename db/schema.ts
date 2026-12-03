import {
  integer,
  numeric,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  boolean,
  date,
  index,
  uniqueIndex,
  jsonb,
  customType,
} from "drizzle-orm/pg-core";
import { relations, sql } from "drizzle-orm";
import type { CropPest, SpraySection } from "../lib/field-crop-calendar-rules";

export const paymentTypeEnum = pgEnum("payment_type", ["credit", "cash"]);
export const paymentModeEnum = pgEnum("payment_mode", [
  "cash",
  "upi",
  "credit",
  "card",
  "cheque",
  "neft",
]);
export const billTypeEnum = pgEnum("bill_type", ["retail", "wholesale", "others"]);
export const customerTypeEnum = pgEnum("customer_type", [
  "retail",
  "wholesale",
  "farmer",
]);
export const stockMovementTypeEnum = pgEnum("stock_movement_type", [
  "purchase",
  "sale",
  "adjustment",
  "return",
]);
export const partyPaymentTypeEnum = pgEnum("party_payment_type", [
  "receipt",
  "payment",
]);
export const roleEnum = pgEnum("role", [
  "admin",
  "regional_manager",
  "sales_officer",
  "sales_manager",
  "dealer",
  "cashier",
  "store_manager",
  "manager",
]);

export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const suppliers = pgTable("suppliers", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  contact: text("contact"),
  phone: text("phone"),
  gstin: text("gstin"),
  pan: text("pan"),
  address: text("address"),
  city: text("city"),
  state: text("state"),
  pinCode: text("pin_code"),
  totalPurchased: numeric("total_purchased", { precision: 14, scale: 2 })
    .default("0")
    .notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const customers = pgTable(
  "customers",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    phone: text("phone"),
    gstin: text("gstin"),
    address: text("address"),
    membershipNo: text("membership_no"),
    acre: text("acre"),
    crop: text("crop"),
    pinCode: text("pin_code"),
    village: text("village"),
    taluk: text("taluk"),
    district: text("district"),
    type: customerTypeEnum("type").default("retail").notNull(),
    creditLimit: numeric("credit_limit", { precision: 14, scale: 2 }).default(
      "0"
    ),
    altPhone: text("alt_phone"),
    language: text("language").default("en"),
    approval: text("approval").default("pending"),
    rewardPoints: integer("reward_points").default(0).notNull(),
    source: text("source").default("imported"),
    assignedOfficerId: integer("assigned_officer_id"),
    fieldOfficerName: text("field_officer_name"),
    fieldExternalId: text("field_external_id"),
    photoUrl: text("photo_url"),
    paymentMode: text("payment_mode").default("upi"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    gstinUnique: uniqueIndex("customers_gstin_unique")
      .on(table.gstin)
      .where(sql`gstin is not null and char_length(btrim(gstin)) = 15`),
    phoneIdx: index("customers_phone_idx").on(table.phone),
    nameIdx: index("customers_name_idx").on(table.name),
  })
);

export const products = pgTable(
  "products",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    sku: text("sku"),
    barcode: text("barcode"),
    categoryId: integer("category_id").references(() => categories.id),
    unit: text("unit").default("pcs").notNull(),
    purchaseRate: numeric("purchase_rate", { precision: 14, scale: 2 }).notNull(),
    saleRate: numeric("sale_rate", { precision: 14, scale: 2 }).notNull(),
    wholesaleRate: numeric("wholesale_rate", { precision: 14, scale: 2 }),
    mrp: numeric("mrp", { precision: 14, scale: 2 }),
    discountPercent: numeric("discount_percent", { precision: 5, scale: 2 })
      .default("0")
      .notNull(),
    stockQty: numeric("stock_qty", { precision: 14, scale: 2 })
      .default("0")
      .notNull(),
    reorderLevel: numeric("reorder_level", { precision: 14, scale: 2 }).default(
      "10"
    ),
    hsnCode: text("hsn_code"),
    gstRate: numeric("gst_rate", { precision: 5, scale: 2 }).default("18").notNull(),
    expiryDate: date("expiry_date"),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    // Trigram indexes accelerate the %query% ILIKE searches used by POS.
    nameTrgmIdx: index("products_name_trgm_idx").using(
      "gin",
      table.name.op("gin_trgm_ops")
    ),
    skuTrgmIdx: index("products_sku_trgm_idx").using(
      "gin",
      table.sku.op("gin_trgm_ops")
    ),
    barcodeIdx: index("products_barcode_idx").on(table.barcode),
    skuIdx: index("products_sku_idx").on(table.sku),
  })
);

export const productBatches = pgTable(
  "product_batches",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id")
      .references(() => products.id, { onDelete: "cascade" })
      .notNull(),
    batchNumber: text("batch_number").notNull(),
    qty: numeric("qty", { precision: 14, scale: 2 }).default("0").notNull(),
    purchaseRate: numeric("purchase_rate", { precision: 14, scale: 2 }),
    saleRate: numeric("sale_rate", { precision: 14, scale: 2 }),
    expiryDate: date("expiry_date"),
    notes: text("notes"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
    /** Set when a batch's sale rate was hand-edited, so a product-level
     *  sale-rate change no longer overwrites it. */
    saleRateOverridden: boolean("sale_rate_overridden").default(false).notNull(),
  },
  (table) => ({
    productBatchUnique: uniqueIndex("product_batches_product_batch_unique").on(
      table.productId,
      table.batchNumber
    ),
    productIdIdx: index("product_batches_product_id_idx").on(table.productId),
    batchNumberTrgmIdx: index("product_batches_batch_number_trgm_idx").using(
      "gin",
      table.batchNumber.op("gin_trgm_ops")
    ),
  })
);

export const purchases = pgTable("purchases", {
  id: serial("id").primaryKey(),
  supplierId: integer("supplier_id")
    .references(() => suppliers.id)
    .notNull(),
  invoiceNo: text("invoice_no"),
  date: timestamp("date").defaultNow().notNull(),
  paymentType: paymentTypeEnum("payment_type").default("credit").notNull(),
  subtotal: numeric("subtotal", { precision: 14, scale: 2 }).notNull(),
  gstTotal: numeric("gst_total", { precision: 14, scale: 2 }).default("0").notNull(),
  grandTotal: numeric("grand_total", { precision: 14, scale: 2 }).notNull(),
  paidAmount: numeric("paid_amount", { precision: 14, scale: 2 }).default("0"),
  /** Handling in rupees, before its GST (what gets spread into landed cost). */
  handlingCharges: numeric("handling_charges", { precision: 14, scale: 2 }).default("0").notNull(),
  /** How handling was entered: "value" (₹) or "percent" (of items' taxable value). */
  handlingChargeType: text("handling_charge_type").default("value").notNull(),
  /** The number as entered — rupees or a percentage, per handlingChargeType. */
  handlingChargeValue: numeric("handling_charge_value", { precision: 14, scale: 2 }).default("0").notNull(),
  handlingGstRate: numeric("handling_gst_rate", { precision: 5, scale: 2 }).default("0").notNull(),
  /** GST on handling; already included in gstTotal. */
  handlingGst: numeric("handling_gst", { precision: 14, scale: 2 }).default("0").notNull(),
  /** Delta applied to round grandTotal to the rupee (can be negative). */
  roundOff: numeric("round_off", { precision: 14, scale: 2 }).default("0").notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const purchaseItems = pgTable("purchase_items", {
  id: serial("id").primaryKey(),
  purchaseId: integer("purchase_id")
    .references(() => purchases.id, { onDelete: "cascade" })
    .notNull(),
  productId: integer("product_id")
    .references(() => products.id),
  customName: text("custom_name"),
  qty: numeric("qty", { precision: 14, scale: 2 }).notNull(),
  rate: numeric("rate", { precision: 14, scale: 2 }).notNull(),
  discountType: text("discount_type").default("percent").notNull(),
  discountValue: numeric("discount_value", { precision: 14, scale: 2 }).default("0").notNull(),
  amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
  hsnCode: text("hsn_code"),
  gstRate: numeric("gst_rate", { precision: 5, scale: 2 }).default("0").notNull(),
  batchNumber: text("batch_number"),
  expiryDate: date("expiry_date"),
});

export const sales = pgTable(
  "sales",
  {
    id: serial("id").primaryKey(),
    invoiceNo: text("invoice_no").notNull().unique(),
    date: timestamp("date").defaultNow().notNull(),
    billType: billTypeEnum("bill_type").default("retail").notNull(),
    customerId: integer("customer_id").references(() => customers.id),
    customerName: text("customer_name"),
    paymentMode: paymentModeEnum("payment_mode").default("cash").notNull(),
    operatorName: text("operator_name"),
    subtotal: numeric("subtotal", { precision: 14, scale: 2 }).notNull(),
    discountAmount: numeric("discount_amount", { precision: 14, scale: 2 })
      .default("0")
      .notNull(),
    cgst: numeric("cgst", { precision: 14, scale: 2 }).default("0").notNull(),
    sgst: numeric("sgst", { precision: 14, scale: 2 }).default("0").notNull(),
    igst: numeric("igst", { precision: 14, scale: 2 }).default("0").notNull(),
    grandTotal: numeric("grand_total", { precision: 14, scale: 2 }).notNull(),
    roundOff: numeric("round_off", { precision: 14, scale: 2 })
      .default("0")
      .notNull(),
    paidAmount: numeric("paid_amount", { precision: 14, scale: 2 }).default("0"),
    cashAmount: numeric("cash_amount", { precision: 14, scale: 2 })
      .default("0")
      .notNull(),
    upiAmount: numeric("upi_amount", { precision: 14, scale: 2 })
      .default("0")
      .notNull(),
    /** Sum of Razorpay refunds against this invoice, in rupees. */
    refundedAmount: numeric("refunded_amount", { precision: 14, scale: 2 })
      .default("0")
      .notNull(),
    poNumber: text("po_number"),
    purchaseOrderId: integer("purchase_order_id"),
    quotationNumber: text("quotation_number"),
    ewayBillNo: text("eway_bill_no"),
    vehicleNo: text("vehicle_no"),
    dispatchedThrough: text("dispatched_through"),
    destination: text("destination"),
    deliveryNote: text("delivery_note"),
    paymentTerms: text("payment_terms"),
    transporterName: text("transporter_name"),
    /** Sales officer name, required on wholesale bills (Raja, 20 Nov 2026).
     *  Printed as "SO Name" on wholesale invoices and in Tally sales column Z. */
    soName: text("so_name"),
    notes: text("notes"),
    /** External order id for idempotent ingestion (QwicksApp etc.). */
    externalOrderId: text("external_order_id"),
    /** Last 10 digits of the phone that placed a field app order (officer, or the farmer themself). */
    placedByPhone: text("placed_by_phone"),
    /** Whether an e-invoice / QR was requested for this bill. */
    eInvoiceRequested: boolean("e_invoice_requested").default(false).notNull(),
    /** "active" | "cancelled" — cancelled bills keep their number. */
    status: text("status").default("active").notNull(),
    cancelledAt: timestamp("cancelled_at"),
    cancelledBy: text("cancelled_by"),
    cancelReason: text("cancel_reason"),
    createdAt: timestamp("created_at").defaultNow().notNull(),

    // --- e-Invoice/e-Way Bill (all nullable: most sales are B2C and never
    // touch this path; only GSTIN-bearing B2B sales do). Written by the
    // WhiteBooks GSP integration — see lib/actions/einvoice.ts. ---
    /** "none" | "pending" | "pushed" | "failed" | "cancelled". */
    einvoiceStatus: text("einvoice_status").default("none").notNull(),
    irn: text("irn"),
    ackNo: text("ack_no"),
    ackDate: timestamp("ack_date"),
    /** The IRP-signed QR *payload* (signed JSON string, not an image —
     *  the invoice page encodes it into a bitmap at render time). Printed
     *  on the invoice in place of the self-drawn one once an IRN exists. */
    signedQr: text("signed_qr"),
    /** Verbatim IRP/NIC rejection message, for the Failed bucket. */
    einvoiceError: text("einvoice_error"),
    /** The full e-invoice response object from whichever GSP produced it,
     *  as JSON text — kept verbatim as a debugging trail alongside the
     *  typed columns above. */
    einvoiceRaw: text("einvoice_raw"),
    /** "none" | "pending" | "generated" | "failed" | "cancelled". */
    ewbStatus: text("ewb_status").default("none").notNull(),
    /** The GSP's own internal e-way bill id, if it has one distinct from
     *  the government-issued e-way bill number (ewbNo) — needed to
     *  cancel/extend via that GSP's API. */
    ewbId: text("ewb_id"),
    ewbNo: text("ewb_no"),
    /** When the e-way bill was generated — distinct from ewbValidUntil
     *  (transport validity, which can be days out). The 24h cancellation
     *  window is measured from this, not from validity. */
    ewbGeneratedAt: timestamp("ewb_generated_at"),
    ewbValidUntil: timestamp("ewb_valid_until"),
    ewbError: text("ewb_error"),
    /** Full e-way bill response object from whichever GSP produced it, as
     *  JSON text — kept verbatim as a debugging trail alongside the typed
     *  columns above. */
    ewbRaw: text("ewb_raw"),
    /** Dispatch details entered when generating an e-way bill — distinct
     *  from `transporterName`/`vehicleNo` above, which are free-text print
     *  fields a user may have typed for other reasons. */
    transporterGstin: text("transporter_gstin"),
    transportMode: text("transport_mode"),
    distanceKm: numeric("distance_km", { precision: 6, scale: 1 }),
  },
  (table) => ({
    customerIdIdx: index("sales_customer_id_idx").on(table.customerId),
    dateIdx: index("sales_date_idx").on(table.date),
    statusIdx: index("sales_status_idx").on(table.status),
    externalOrderIdUk: uniqueIndex("sales_external_order_id_uk")
      .on(table.externalOrderId)
      .where(sql`external_order_id is not null`),
    // Supports the prefix LIKE scan used to compute the next invoice number.
    invoiceNoPatternIdx: index("sales_invoice_no_pattern_idx").using(
      "btree",
      table.invoiceNo.op("text_pattern_ops")
    ),
  })
);

export const saleItems = pgTable(
  "sale_items",
  {
    id: serial("id").primaryKey(),
    saleId: integer("sale_id")
      .references(() => sales.id, { onDelete: "cascade" })
      .notNull(),
    productId: integer("product_id")
      .references(() => products.id),
    customName: text("custom_name"),
    qty: numeric("qty", { precision: 14, scale: 2 }).notNull(),
    rate: numeric("rate", { precision: 14, scale: 2 }).notNull(),
    discountPercent: numeric("discount_percent", { precision: 5, scale: 2 })
      .default("0")
      .notNull(),
    discountType: text("discount_type").default("percent").notNull(),
    discountValue: numeric("discount_value", { precision: 14, scale: 2 }).default("0").notNull(),
    gstRate: numeric("gst_rate", { precision: 5, scale: 2 }).notNull(),
    amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
    hsnCode: text("hsn_code"),
    /** Cashier-chosen unit for custom lines (product lines use products.unit). */
    unit: text("unit"),
    batchId: integer("batch_id").references(() => productBatches.id),
    batchNumber: text("batch_number"),
  },
  (table) => ({
    saleIdIdx: index("sale_items_sale_id_idx").on(table.saleId),
    productIdIdx: index("sale_items_product_id_idx").on(table.productId),
  })
);

export const saleReturns = pgTable(
  "sale_returns",
  {
    id: serial("id").primaryKey(),
    returnNo: text("return_no").notNull().unique(),
    saleId: integer("sale_id").references(() => sales.id),
    customerId: integer("customer_id").references(() => customers.id),
    customerGstin: text("customer_gstin"),
    date: timestamp("date").defaultNow().notNull(),
    subtotal: numeric("subtotal", { precision: 14, scale: 2 }).notNull(),
    cgst: numeric("cgst", { precision: 14, scale: 2 }).default("0").notNull(),
    sgst: numeric("sgst", { precision: 14, scale: 2 }).default("0").notNull(),
    igst: numeric("igst", { precision: 14, scale: 2 }).default("0").notNull(),
    grandTotal: numeric("grand_total", { precision: 14, scale: 2 }).notNull(),
    reason: text("reason"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    einvoiceStatus: text("einvoice_status").default("none").notNull(),
    irn: text("irn"),
    ackNo: text("ack_no"),
    ackDate: timestamp("ack_date"),
    signedQr: text("signed_qr"),
    einvoiceError: text("einvoice_error"),
    einvoiceRaw: text("einvoice_raw"),
  },
  (table) => ({
    customerIdIdx: index("sale_returns_customer_id_idx").on(table.customerId),
  })
);

export const saleReturnItems = pgTable("sale_return_items", {
  id: serial("id").primaryKey(),
  returnId: integer("return_id")
    .references(() => saleReturns.id, { onDelete: "cascade" })
    .notNull(),
  productId: integer("product_id")
    .references(() => products.id),
  customName: text("custom_name"),
  qty: numeric("qty", { precision: 14, scale: 2 }).notNull(),
  rate: numeric("rate", { precision: 14, scale: 2 }).notNull(),
  discountPercent: numeric("discount_percent", { precision: 5, scale: 2 })
    .default("0")
    .notNull(),
  discountType: text("discount_type").default("percent").notNull(),
  discountValue: numeric("discount_value", { precision: 14, scale: 2 })
    .default("0")
    .notNull(),
  gstRate: numeric("gst_rate", { precision: 5, scale: 2 }).notNull(),
  amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
  hsnCode: text("hsn_code"),
});

export const purchaseReturns = pgTable("purchase_returns", {
  id: serial("id").primaryKey(),
  returnNo: text("return_no").notNull().unique(),
  purchaseId: integer("purchase_id").references(() => purchases.id),
  supplierId: integer("supplier_id").references(() => suppliers.id).notNull(),
  date: timestamp("date").defaultNow().notNull(),
  subtotal: numeric("subtotal", { precision: 14, scale: 2 }).notNull(),
  cgst: numeric("cgst", { precision: 14, scale: 2 }).default("0").notNull(),
  sgst: numeric("sgst", { precision: 14, scale: 2 }).default("0").notNull(),
  igst: numeric("igst", { precision: 14, scale: 2 }).default("0").notNull(),
  grandTotal: numeric("grand_total", { precision: 14, scale: 2 }).notNull(),
  reason: text("reason"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const purchaseReturnItems = pgTable("purchase_return_items", {
  id: serial("id").primaryKey(),
  returnId: integer("return_id")
    .references(() => purchaseReturns.id, { onDelete: "cascade" })
    .notNull(),
  productId: integer("product_id")
    .references(() => products.id),
  customName: text("custom_name"),
  qty: numeric("qty", { precision: 14, scale: 2 }).notNull(),
  rate: numeric("rate", { precision: 14, scale: 2 }).notNull(),
  gstRate: numeric("gst_rate", { precision: 5, scale: 2 }).default("0").notNull(),
  amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
  hsnCode: text("hsn_code"),
});

export const purchaseOrders = pgTable("purchase_orders", {
  id: serial("id").primaryKey(),
  poNumber: text("po_number").notNull().unique(),
  customerId: integer("customer_id").references(() => customers.id),
  customerName: text("customer_name"),
  customerPhone: text("customer_phone"),
  supplierId: integer("supplier_id").references(() => suppliers.id),
  supplierName: text("supplier_name"),
  date: timestamp("date").defaultNow().notNull(),
  notes: text("notes"),
  subtotal: numeric("subtotal", { precision: 14, scale: 2 }).default("0").notNull(),
  grandTotal: numeric("grand_total", { precision: 14, scale: 2 }).default("0").notNull(),
  status: text("status").default("open").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const purchaseOrderItems = pgTable("purchase_order_items", {
  id: serial("id").primaryKey(),
  purchaseOrderId: integer("purchase_order_id")
    .references(() => purchaseOrders.id, { onDelete: "cascade" })
    .notNull(),
  productId: integer("product_id").references(() => products.id),
  customName: text("custom_name"),
  qty: numeric("qty", { precision: 14, scale: 2 }).notNull(),
  rate: numeric("rate", { precision: 14, scale: 2 }).notNull(),
  gstRate: numeric("gst_rate", { precision: 5, scale: 2 }).default("0").notNull(),
  amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
  hsnCode: text("hsn_code"),
});

export const quotations = pgTable("quotations", {
  id: serial("id").primaryKey(),
  quotationNo: text("quotation_no").notNull().unique(),
  customerId: integer("customer_id").references(() => customers.id),
  customerName: text("customer_name"),
  customerPhone: text("customer_phone"),
  date: timestamp("date").defaultNow().notNull(),
  paymentTerms: text("payment_terms"),
  dispatchedThrough: text("dispatched_through"),
  destination: text("destination"),
  notes: text("notes"),
  subtotal: numeric("subtotal", { precision: 14, scale: 2 }).default("0").notNull(),
  cgst: numeric("cgst", { precision: 14, scale: 2 }).default("0").notNull(),
  sgst: numeric("sgst", { precision: 14, scale: 2 }).default("0").notNull(),
  igst: numeric("igst", { precision: 14, scale: 2 }).default("0").notNull(),
  roundOff: numeric("round_off", { precision: 14, scale: 2 }).default("0").notNull(),
  grandTotal: numeric("grand_total", { precision: 14, scale: 2 }).default("0").notNull(),
  status: text("status").default("open").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const quotationItems = pgTable("quotation_items", {
  id: serial("id").primaryKey(),
  quotationId: integer("quotation_id")
    .references(() => quotations.id, { onDelete: "cascade" })
    .notNull(),
  productId: integer("product_id").references(() => products.id),
  customName: text("custom_name"),
  qty: numeric("qty", { precision: 14, scale: 2 }).notNull(),
  rate: numeric("rate", { precision: 14, scale: 2 }).notNull(),
  gstRate: numeric("gst_rate", { precision: 5, scale: 2 }).default("0").notNull(),
  discountPercent: numeric("discount_percent", { precision: 5, scale: 2 })
    .default("0")
    .notNull(),
  amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
  hsnCode: text("hsn_code"),
});

export const partyPayments = pgTable(
  "party_payments",
  {
    id: serial("id").primaryKey(),
    type: partyPaymentTypeEnum("type").notNull(),
    customerId: integer("customer_id").references(() => customers.id),
    supplierId: integer("supplier_id").references(() => suppliers.id),
    amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
    paymentMode: paymentModeEnum("payment_mode").default("cash").notNull(),
    referenceNo: text("reference_no"),
    notes: text("notes"),
    date: timestamp("date").defaultNow().notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    /** FY series for receipts, e.g. RCP/0001/26-27. Null on legacy rows. */
    voucherNo: text("voucher_no"),
  },
  (table) => ({
    customerIdIdx: index("party_payments_customer_id_idx").on(table.customerId),
    voucherNoIdx: uniqueIndex("party_payments_voucher_no_idx").on(table.voucherNo),
  })
);

export const partyPaymentAllocations = pgTable(
  "party_payment_allocations",
  {
    id: serial("id").primaryKey(),
    paymentId: integer("payment_id")
      .references(() => partyPayments.id, { onDelete: "cascade" })
      .notNull(),
    saleId: integer("sale_id").references(() => sales.id),
    purchaseId: integer("purchase_id").references(() => purchases.id),
    amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    paymentIdIdx: index("party_payment_allocations_payment_id_idx").on(
      table.paymentId
    ),
    saleIdIdx: index("party_payment_allocations_sale_id_idx").on(table.saleId),
    purchaseIdIdx: index("party_payment_allocations_purchase_id_idx").on(
      table.purchaseId
    ),
  })
);

export const stockMovements = pgTable(
  "stock_movements",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id")
      .references(() => products.id)
      .notNull(),
    batchId: integer("batch_id").references(() => productBatches.id),
    batchNumber: text("batch_number"),
    type: stockMovementTypeEnum("type").notNull(),
    qtyDelta: numeric("qty_delta", { precision: 14, scale: 2 }).notNull(),
    referenceId: integer("reference_id"),
    notes: text("notes"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    productIdIdx: index("stock_movements_product_id_idx").on(table.productId),
  })
);

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export const categoriesRelations = relations(categories, ({ many }) => ({
  products: many(products),
}));

export const suppliersRelations = relations(suppliers, ({ many }) => ({
  purchases: many(purchases),
  payments: many(partyPayments),
}));

export const customersRelations = relations(customers, ({ many }) => ({
  sales: many(sales),
  payments: many(partyPayments),
  returns: many(saleReturns),
}));

export const productsRelations = relations(products, ({ one, many }) => ({
  category: one(categories, {
    fields: [products.categoryId],
    references: [categories.id],
  }),
  batches: many(productBatches),
  purchaseItems: many(purchaseItems),
  saleItems: many(saleItems),
  stockMovements: many(stockMovements),
}));

export const productBatchesRelations = relations(productBatches, ({ one }) => ({
  product: one(products, {
    fields: [productBatches.productId],
    references: [products.id],
  }),
}));

export const purchasesRelations = relations(purchases, ({ one, many }) => ({
  supplier: one(suppliers, {
    fields: [purchases.supplierId],
    references: [suppliers.id],
  }),
  items: many(purchaseItems),
}));

export const purchaseItemsRelations = relations(purchaseItems, ({ one }) => ({
  purchase: one(purchases, {
    fields: [purchaseItems.purchaseId],
    references: [purchases.id],
  }),
  product: one(products, {
    fields: [purchaseItems.productId],
    references: [products.id],
  }),
}));

export const salesRelations = relations(sales, ({ one, many }) => ({
  customer: one(customers, {
    fields: [sales.customerId],
    references: [customers.id],
  }),
  items: many(saleItems),
}));

export const saleItemsRelations = relations(saleItems, ({ one }) => ({
  sale: one(sales, {
    fields: [saleItems.saleId],
    references: [sales.id],
  }),
  product: one(products, {
    fields: [saleItems.productId],
    references: [products.id],
  }),
}));

export const saleReturnsRelations = relations(saleReturns, ({ one, many }) => ({
  sale: one(sales, {
    fields: [saleReturns.saleId],
    references: [sales.id],
  }),
  customer: one(customers, {
    fields: [saleReturns.customerId],
    references: [customers.id],
  }),
  items: many(saleReturnItems),
}));

export const purchaseReturnsRelations = relations(purchaseReturns, ({ one, many }) => ({
  purchase: one(purchases, {
    fields: [purchaseReturns.purchaseId],
    references: [purchases.id],
  }),
  supplier: one(suppliers, {
    fields: [purchaseReturns.supplierId],
    references: [suppliers.id],
  }),
  items: many(purchaseReturnItems),
}));

export const purchaseReturnItemsRelations = relations(purchaseReturnItems, ({ one }) => ({
  return: one(purchaseReturns, {
    fields: [purchaseReturnItems.returnId],
    references: [purchaseReturns.id],
  }),
  product: one(products, {
    fields: [purchaseReturnItems.productId],
    references: [products.id],
  }),
}));

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  phone: text("phone").notNull().unique(),
  role: roleEnum("role").notNull(),
  customerId: integer("customer_id").references(() => customers.id),
  otp: text("otp"),
  otpExpiry: timestamp("otp_expiry"),
  fieldAppAccess: boolean("field_app_access").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const reportingLines = pgTable("reporting_lines", {
  id: serial("id").primaryKey(),
  managerId: integer("manager_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  officerId: integer("officer_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
});

export const dealerMappings = pgTable("dealer_mappings", {
  id: serial("id").primaryKey(),
  officerId: integer("officer_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  dealerId: integer("dealer_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
});

export const productChangeLogs = pgTable(
  "product_change_logs",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id")
      .references(() => products.id)
      .notNull(),
    userId: integer("user_id").references(() => users.id),
    userName: text("user_name").notNull(),
    changedAt: timestamp("changed_at").defaultNow().notNull(),
    summary: text("summary").notNull(),
  },
  (table) => ({
    productIdIdx: index("product_change_logs_product_id_idx").on(table.productId),
  })
);

/**
 * One row per label print job that actually fed stickers — the source of
 * the "labels printed today" count on the Products page. Browser-direct
 * prints (Products page button) log here via POST /api/labels/log; phone
 * and desktop-app prints log from GET /api/labels/print itself. Test
 * prints are deliberately never logged. productId is null for multi-
 * product API jobs, where one request covers several products.
 */
export const labelPrints = pgTable(
  "label_prints",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id").references(() => products.id),
    labelCount: integer("label_count").notNull(),
    source: text("source").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    createdAtIdx: index("label_prints_created_at_idx").on(table.createdAt),
  })
);

/**
 * Staff activity history — who did what in the app. Written only for
 * logged-in people (not Qwicks/API keys). The Logs page is staff-only.
 */
export const activityLogs = pgTable(
  "activity_logs",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").references(() => users.id),
    userName: text("user_name").notNull(),
    action: text("action").notNull(),
    message: text("message").notNull(),
    entityType: text("entity_type"),
    entityId: integer("entity_id"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    createdAtIdx: index("activity_logs_created_at_idx").on(table.createdAt),
    userIdIdx: index("activity_logs_user_id_idx").on(table.userId),
  })
);

export type Category = typeof categories.$inferSelect;
export type Supplier = typeof suppliers.$inferSelect;
export type Customer = typeof customers.$inferSelect;
export type Product = typeof products.$inferSelect;
export type ProductBatch = typeof productBatches.$inferSelect;
export type Purchase = typeof purchases.$inferSelect;
export type Sale = typeof sales.$inferSelect;
export type SaleReturn = typeof saleReturns.$inferSelect;
export type PartyPayment = typeof partyPayments.$inferSelect;
export type PurchaseReturn = typeof purchaseReturns.$inferSelect;
export type PurchaseReturnItem = typeof purchaseReturnItems.$inferSelect;
export type PurchaseOrder = typeof purchaseOrders.$inferSelect;
export type PurchaseOrderItem = typeof purchaseOrderItems.$inferSelect;
export type User = typeof users.$inferSelect;
export type ReportingLine = typeof reportingLines.$inferSelect;
export type DealerMapping = typeof dealerMappings.$inferSelect;
export type LabelPrint = typeof labelPrints.$inferSelect;
export type ProductChangeLog = typeof productChangeLogs.$inferSelect;
export const fieldCategories = pgTable("field_categories", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  sortOrder: integer("sort_order").default(0).notNull(),
  queries: text("queries").array().notNull(),
  iconKey: text("icon_key").notNull(),
  /** Uploaded icon; when set the app shows it instead of the built-in iconKey. */
  iconUri: text("icon_uri"),
  /** On: the app doesn't show this category, nor products found only in hidden categories. */
  hidden: boolean("hidden").default(false).notNull(),
});

export const fieldSubcategories = pgTable(
  "field_subcategories",
  {
    id: serial("id").primaryKey(),
    categoryId: integer("category_id")
      .references(() => fieldCategories.id, { onDelete: "cascade" })
      .notNull(),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    sortOrder: integer("sort_order").default(0).notNull(),
    queries: text("queries").array().notNull(),
    matchTerms: text("match_terms").array().notNull(),
    iconKey: text("icon_key"),
    iconUri: text("icon_uri"),
    iconTint: boolean("icon_tint").default(true).notNull(),
    /** On: the app doesn't show this subcategory, nor products found only in hidden ones. */
    hidden: boolean("hidden").default(false).notNull(),
  },
  (table) => ({
    categorySlugUnique: uniqueIndex("field_subcategories_category_slug").on(
      table.categoryId,
      table.slug
    ),
    categoryIdIdx: index("field_subcategories_category_id_idx").on(table.categoryId),
  })
);

export const fieldSubcategoryProducts = pgTable(
  "field_subcategory_products",
  {
    id: serial("id").primaryKey(),
    subcategoryId: integer("subcategory_id")
      .references(() => fieldSubcategories.id, { onDelete: "cascade" })
      .notNull(),
    productId: integer("product_id")
      .references(() => products.id, { onDelete: "cascade" })
      .notNull(),
    /** Position in the subcategory, set on the Field dashboard (Catalog → category → ↑ ↓). */
    sortOrder: integer("sort_order").default(0).notNull(),
  },
  (table) => ({
    pairUnique: uniqueIndex("field_subcategory_products_unique").on(
      table.subcategoryId,
      table.productId
    ),
    subcategoryIdIdx: index("field_subcategory_products_sub_idx").on(
      table.subcategoryId
    ),
  })
);

export const farms = pgTable(
  "farms",
  {
    id: serial("id").primaryKey(),
    customerId: integer("customer_id")
      .references(() => customers.id, { onDelete: "cascade" })
      .notNull(),
    name: text("name").notNull(),
    crop: text("crop"),
    acres: numeric("acres", { precision: 10, scale: 2 }).default("0").notNull(),
    gps: text("gps"),
    address: text("address"),
    pin: text("pin"),
    validated: boolean("validated").default(false).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    customerIdIdx: index("farms_customer_id_idx").on(table.customerId),
  })
);

export type FieldUsageRow = {
  crop: string;
  /** Shown in the app as "Description / Benefits / Insect". */
  pest: string;
  /** Crop stage, e.g. "Vegetative" or "30-45 days" (rows saved before Nov 2026 have none). */
  stage?: string;
  perHectare: string;
  perAcre: string;
};
export type FieldVideo = { title: string; url: string; thumbnail?: string };

export const fieldProductDetails = pgTable("field_product_details", {
  productId: integer("product_id")
    .primaryKey()
    .references(() => products.id, { onDelete: "cascade" }),
  displayName: text("display_name"),
  images: jsonb("images").$type<string[]>().default([]).notNull(),
  brochureUrl: text("brochure_url"),
  activeIngredient: text("active_ingredient"),
  packSizes: text("pack_sizes"),
  headline: text("headline"),
  description: text("description"),
  antidote: text("antidote"),
  brand: text("brand"),
  instructions: text("instructions"),
  /** Tamil text for the app when its language is Tamil (English is shown when blank). */
  displayNameTa: text("display_name_ta"),
  activeIngredientTa: text("active_ingredient_ta"),
  packSizesTa: text("pack_sizes_ta"),
  headlineTa: text("headline_ta"),
  descriptionTa: text("description_ta"),
  antidoteTa: text("antidote_ta"),
  instructionsTa: text("instructions_ta"),
  crops: text("crops"),
  minOrderQty: numeric("min_order_qty", { precision: 14, scale: 2 }),
  maxOrderQty: numeric("max_order_qty", { precision: 14, scale: 2 }),
  usage: jsonb("usage").$type<FieldUsageRow[]>().default([]).notNull(),
  videos: jsonb("videos").$type<FieldVideo[]>().default([]).notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type FieldProductDetail = typeof fieldProductDetails.$inferSelect;

/** Recommendations a field officer writes for one of his farmers (on the field site or in the app). */
export const fieldRecommendations = pgTable(
  "field_recommendations",
  {
    id: serial("id").primaryKey(),
    farmerId: integer("farmer_id")
      .references(() => customers.id, { onDelete: "cascade" })
      .notNull(),
    crop: text("crop").notNull(),
    stage: text("stage").default("").notNull(),
    problem: text("problem").notNull(),
    note: text("note").default("").notNull(),
    productIds: jsonb("product_ids").$type<number[]>().default([]).notNull(),
    authorUserId: integer("author_user_id").references(() => users.id, { onDelete: "set null" }),
    authorName: text("author_name").notNull(),
    authorRole: text("author_role").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => ({
    cropIdx: index("field_recommendations_crop_idx").on(table.crop),
    farmerIdx: index("field_recommendations_farmer_idx").on(table.farmerId),
  })
);

export type FieldRecommendationRow = typeof fieldRecommendations.$inferSelect;

/** Products the field app and field admin may sell, with the pack size Delhivery quotes on. */
export const fieldListedProducts = pgTable("field_listed_products", {
  productId: integer("product_id")
    .primaryKey()
    .references(() => products.id, { onDelete: "cascade" }),
  weightGrams: integer("weight_grams"),
  lengthCm: numeric("length_cm", { precision: 8, scale: 2 }),
  widthCm: numeric("width_cm", { precision: 8, scale: 2 }),
  heightCm: numeric("height_cm", { precision: 8, scale: 2 }),
  sourceCode: text("source_code").notNull(),
  /** Off: the product stays listed on the dashboard but farmers and officers don't see it in the app. */
  appVisible: boolean("app_visible").default(true).notNull(),
  /**
   * App selling rate, ex-GST like products.sale_rate. Copied from billing once (Dec 2026) and when
   * a product is listed; after that the Field dashboard sets it and billing's price never moves it.
   */
  fieldPrice: numeric("field_price", { precision: 12, scale: 2 }),
});

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType: () => "bytea",
});

export const fieldMedia = pgTable("field_media", {
  id: text("id").primaryKey(),
  mime: text("mime").notNull(),
  size: integer("size").notNull(),
  data: bytea("data").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/** District and state for a PIN code (from Delhivery), so delivery rates match the right zone. */
export const pinLocations = pgTable("pin_locations", {
  pin: text("pin").primaryKey(),
  district: text("district"),
  state: text("state"),
  source: text("source").notNull().default("delhivery"),
  fetchedAt: timestamp("fetched_at", { withTimezone: true }).defaultNow().notNull(),
});

/** Shipping method switch configuration (manual vs delhivery) */
export const shippingSettings = pgTable("shipping_settings", {
  id: serial("id").primaryKey(),
  provider: text("provider").default("manual").notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  updatedBy: text("updated_by"),
});

/** Configurable shipping rates by weight slab + destination (PINs/districts/states) */
export const shippingRates = pgTable("shipping_rates", {
  id: serial("id").primaryKey(),
  slab: text("slab").notNull(),
  minWeightGrams: integer("min_weight_grams").default(0).notNull(),
  maxWeightGrams: integer("max_weight_grams").default(1000).notNull(),
  zoneName: text("zone_name").notNull(),
  regions: text("regions").notNull(),
  transitDays: text("transit_days").default("3 - 5 Days").notNull(),
  shippingFee: numeric("shipping_fee", { precision: 10, scale: 2 }).default("0").notNull(),
  pincodes: text("pincodes"),
  districts: text("districts"),
  states: text("states"),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

/** Order tracking checkpoints (Order Received, Dispatched, In transit, Delivered, etc.) */
export const orderCheckpoints = pgTable(
  "order_checkpoints",
  {
    id: serial("id").primaryKey(),
    orderId: text("order_id").notNull(),
    saleId: integer("sale_id").references(() => sales.id, { onDelete: "set null" }),
    checkpoint: text("checkpoint").notNull(),
    note: text("note"),
    location: text("location"),
    updatedBy: text("updated_by"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    orderIdIdx: index("order_checkpoints_order_id_idx").on(table.orderId),
    createdAtIdx: index("order_checkpoints_created_at_idx").on(table.createdAt),
  })
);

/** Registered Expo push tokens for devices */
export const pushTokens = pgTable(
  "push_tokens",
  {
    id: serial("id").primaryKey(),
    phone: text("phone").notNull(),
    token: text("token").notNull().unique(),
    platform: text("platform").default("android"),
    /** The app's language on this phone ("en" | "ta"); null for apps that don't send it. */
    language: text("language"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => ({
    phoneIdx: index("push_tokens_phone_idx").on(table.phone),
  })
);

/** Notifications a manager sends to every app user from the Field dashboard (/field/notifications). */
export const fieldBroadcasts = pgTable(
  "field_broadcasts",
  {
    id: text("id").primaryKey(),
    titleEn: text("title_en").notNull(),
    titleTa: text("title_ta"),
    bodyEn: text("body_en").default("").notNull(),
    bodyTa: text("body_ta"),
    imageUrl: text("image_url"),
    linkUrl: text("link_url"),
    videoUrl: text("video_url"),
    /** Product the notification is about: the app shows a "View product" button that opens it. */
    productId: integer("product_id").references(() => products.id, { onDelete: "set null" }),
    audience: text("audience").default("all").notNull(),
    /** sending | sent | failed */
    status: text("status").default("sending").notNull(),
    devices: integer("devices").default(0).notNull(),
    delivered: integer("delivered").default(0).notNull(),
    failed: integer("failed").default(0).notNull(),
    createdBy: text("created_by"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    sentAt: timestamp("sent_at"),
  },
  (table) => ({
    createdAtIdx: index("field_broadcasts_created_at_idx").on(table.createdAt),
  })
);
export type FieldBroadcast = typeof fieldBroadcasts.$inferSelect;

/**
 * Carousel banners in the Field app: on the Products page ("products") or on one category's
 * page ("category" with categoryId). Uploaded on the Field dashboard by admins and managers.
 */
export const fieldBanners = pgTable(
  "field_banners",
  {
    id: serial("id").primaryKey(),
    imageUrl: text("image_url").notNull(),
    placement: text("placement").default("products").notNull(),
    categoryId: integer("category_id").references(() => fieldCategories.id, { onDelete: "cascade" }),
    /** Optional: tapping the banner opens this product. */
    productId: integer("product_id").references(() => products.id, { onDelete: "set null" }),
    title: text("title"),
    sortOrder: integer("sort_order").default(0).notNull(),
    active: boolean("active").default(true).notNull(),
    createdBy: text("created_by"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    placementIdx: index("field_banners_placement_idx").on(table.placement, table.categoryId),
  })
);
export type FieldBanner = typeof fieldBanners.$inferSelect;

/**
 * Crop Calendar in the Field app (Raja, 3 Dec 2026): crops, each with its stages (pests and
 * diseases kept inside the stage) and its Spray guide. Managed on the Field dashboard.
 */
export const fieldCrops = pgTable("field_crops", {
  id: serial("id").primaryKey(),
  /** Address in the app, e.g. "rice". Never changes once made. */
  slug: text("slug").notNull().unique(),
  nameEn: text("name_en").notNull(),
  nameTa: text("name_ta").default("").notNull(),
  imageUrl: text("image_url"),
  sprayGuide: jsonb("spray_guide").$type<SpraySection[]>().default([]).notNull(),
  sortOrder: integer("sort_order").default(0).notNull(),
  active: boolean("active").default(true).notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  sprayUpdatedAt: timestamp("spray_updated_at").defaultNow().notNull(),
  updatedBy: text("updated_by"),
});
export type FieldCrop = typeof fieldCrops.$inferSelect;

export const fieldCropStages = pgTable(
  "field_crop_stages",
  {
    id: serial("id").primaryKey(),
    cropId: integer("crop_id")
      .notNull()
      .references(() => fieldCrops.id, { onDelete: "cascade" }),
    /** Address in the app, e.g. "01-nursery". Never changes once made. */
    key: text("key").notNull(),
    nameEn: text("name_en").notNull(),
    nameTa: text("name_ta").default("").notNull(),
    windowEn: text("window_en").default("").notNull(),
    windowTa: text("window_ta").default("").notNull(),
    bodyEn: jsonb("body_en").$type<string[]>().default([]).notNull(),
    bodyTa: jsonb("body_ta").$type<string[]>().default([]).notNull(),
    imageUrl: text("image_url"),
    pestsTitleEn: text("pests_title_en").default("").notNull(),
    pestsTitleTa: text("pests_title_ta").default("").notNull(),
    pests: jsonb("pests").$type<CropPest[]>().default([]).notNull(),
    sortOrder: integer("sort_order").default(0).notNull(),
    active: boolean("active").default(true).notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
    updatedBy: text("updated_by"),
  },
  (table) => ({
    cropKeyUnique: uniqueIndex("field_crop_stages_crop_key_unique").on(table.cropId, table.key),
  })
);
export type FieldCropStage = typeof fieldCropStages.$inferSelect;

/** Order push notifications history for mobile app */
/**
 * Stock set aside while a Field app customer pays (lib/stock-holds.ts). Every sale (POS,
 * Field app, Qwicks) treats active holds of other orders as unavailable, so a unit someone
 * is paying for cannot be sold at the counter, and vice versa.
 */
export const stockHolds = pgTable(
  "stock_holds",
  {
    id: serial("id").primaryKey(),
    /** The field order id (SW-...), also the sale's external_order_id once billed. */
    holdKey: text("hold_key").notNull(),
    /** Signed-in phone that started the payment; a new checkout releases its older holds. */
    ownerPhone: text("owner_phone"),
    productId: integer("product_id")
      .references(() => products.id, { onDelete: "cascade" })
      .notNull(),
    batchId: integer("batch_id"),
    qty: numeric("qty", { precision: 14, scale: 2 }).notNull(),
    status: text("status").notNull().default("active"), // active | consumed | released
    // With time zone: compared with now() in SQL whatever the server's time zone is.
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    productStatusIdx: index("stock_holds_product_status_idx").on(table.productId, table.status),
    keyIdx: index("stock_holds_key_idx").on(table.holdKey),
    ownerIdx: index("stock_holds_owner_idx").on(table.ownerPhone),
  })
);

/** Paid field orders that could not be billed (stock gone) and were refunded automatically. */
export const fieldUnfilledOrders = pgTable("field_unfilled_orders", {
  orderId: text("order_id").primaryKey(),
  paymentId: text("payment_id").notNull(),
  phone: text("phone"),
  amount: numeric("amount", { precision: 14, scale: 2 }),
  refundId: text("refund_id"),
  reason: text("reason"),
  status: text("status").notNull().default("refunding"), // refunding | refunded | voided | failed
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/** Account deletions farmers ask for in the Field app; an admin approves before anything is erased. */
export const fieldDeletionRequests = pgTable(
  "field_deletion_requests",
  {
    id: serial("id").primaryKey(),
    phone: text("phone").notNull(),
    /** Snapshot at request time, so the admin list still reads after the record is anonymised. */
    name: text("name"),
    village: text("village"),
    customerIds: integer("customer_ids").array().notNull().default(sql`'{}'::integer[]`),
    status: text("status").notNull().default("pending"), // pending | deleted | rejected
    requestedAt: timestamp("requested_at").defaultNow().notNull(),
    decidedAt: timestamp("decided_at"),
    decidedBy: text("decided_by"),
  },
  (table) => ({
    statusIdx: index("field_deletion_requests_status_idx").on(table.status),
    phoneIdx: index("field_deletion_requests_phone_idx").on(table.phone),
  })
);

export const orderNotifications = pgTable(
  "order_notifications",
  {
    id: text("id").primaryKey(),
    /** Null for pushes that are not about an order (advice, new farmer). */
    orderId: text("order_id"),
    phone: text("phone"),
    title: text("title").notNull(),
    /** In-app route the app opens on tap. */
    url: text("url"),
    body: text("body").notNull(),
    checkpoint: text("checkpoint"),
    read: boolean("read").default(false).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    orderIdIdx: index("order_notifications_order_id_idx").on(table.orderId),
    phoneIdx: index("order_notifications_phone_idx").on(table.phone),
  })
);

/** Coupon codes for Field app carts (Raja, 1 Dec 2026). Rules: lib/field-coupon-rules.ts. */
export const fieldCoupons = pgTable("field_coupons", {
  id: serial("id").primaryKey(),
  code: text("code").notNull(),
  label: text("label").notNull(),
  kind: text("kind").notNull().default("percent"), // percent | flat
  value: numeric("value", { precision: 12, scale: 2 }).notNull().default("0"),
  minCart: numeric("min_cart", { precision: 12, scale: 2 }).notNull().default("0"),
  maxDiscount: numeric("max_discount", { precision: 12, scale: 2 }),
  /** Field category slugs whose products the coupon applies to. */
  categorySlugs: text("category_slugs").array().notNull().default(sql`'{}'::text[]`),
  startsAt: timestamp("starts_at"),
  endsAt: timestamp("ends_at"),
  maxUses: integer("max_uses"),
  oncePerCustomer: boolean("once_per_customer").notNull().default(false),
  active: boolean("active").notNull().default(true),
  createdBy: text("created_by"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const fieldCouponRedemptions = pgTable("field_coupon_redemptions", {
  id: serial("id").primaryKey(),
  couponId: integer("coupon_id")
    .notNull()
    .references(() => fieldCoupons.id, { onDelete: "cascade" }),
  orderId: text("order_id").notNull(),
  phone: text("phone"),
  discount: numeric("discount", { precision: 12, scale: 2 }).notNull().default("0"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/** Sizes of one product sold as separate products, shown as one card in the app. */
export const fieldVariantGroups = pgTable("field_variant_groups", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  option1Name: text("option1_name").notNull().default("Pack size"),
  option2Name: text("option2_name"),
  createdBy: text("created_by"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const fieldVariantMembers = pgTable("field_variant_members", {
  id: serial("id").primaryKey(),
  groupId: integer("group_id")
    .notNull()
    .references(() => fieldVariantGroups.id, { onDelete: "cascade" }),
  productId: integer("product_id")
    .notNull()
    .references(() => products.id, { onDelete: "cascade" }),
  value1: text("value1").notNull().default(""),
  value2: text("value2"),
  sortOrder: integer("sort_order").notNull().default(0),
});

/** "Request a callback" from the Field app home screen. */
export const fieldCallbackRequests = pgTable(
  "field_callback_requests",
  {
    id: serial("id").primaryKey(),
    phone: text("phone").notNull(),
    name: text("name"),
    role: text("role").notNull().default("farmer"),
    customerId: integer("customer_id").references(() => customers.id, { onDelete: "set null" }),
    message: text("message"),
    status: text("status").notNull().default("new"), // new | contacted | later | not_reachable | resolved
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => ({
    statusIdx: index("field_callback_requests_status_idx").on(table.status),
    phoneIdx: index("field_callback_requests_phone_idx").on(table.phone),
  })
);

export const fieldCallbackNotes = pgTable("field_callback_notes", {
  id: serial("id").primaryKey(),
  requestId: integer("request_id")
    .notNull()
    .references(() => fieldCallbackRequests.id, { onDelete: "cascade" }),
  authorId: integer("author_id"),
  authorName: text("author_name"),
  note: text("note"),
  statusAfter: text("status_after"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/** "Notify me" on an out-of-stock product; notified_at is set once the push has gone. */
export const fieldStockAlerts = pgTable("field_stock_alerts", {
  id: serial("id").primaryKey(),
  productId: integer("product_id")
    .notNull()
    .references(() => products.id, { onDelete: "cascade" }),
  phone: text("phone").notNull(),
  language: text("language"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  notifiedAt: timestamp("notified_at"),
}, (table) => ({
  // subscribeStockAlert's "on conflict ... where notified_at is null" needs this exact index.
  waitingIdx: uniqueIndex("field_stock_alerts_waiting_idx")
    .on(table.productId, table.phone)
    .where(sql`notified_at is null`),
  pendingIdx: index("field_stock_alerts_pending_idx")
    .on(table.productId)
    .where(sql`notified_at is null`),
}));

export type ShippingSetting = typeof shippingSettings.$inferSelect;
export type ShippingRate = typeof shippingRates.$inferSelect;
export type OrderCheckpoint = typeof orderCheckpoints.$inferSelect;
export type PushToken = typeof pushTokens.$inferSelect;
export type OrderNotification = typeof orderNotifications.$inferSelect;

export type ActivityLog = typeof activityLogs.$inferSelect;
export type FieldCategory = typeof fieldCategories.$inferSelect;
export type FieldSubcategory = typeof fieldSubcategories.$inferSelect;
export type FieldSubcategoryProduct = typeof fieldSubcategoryProducts.$inferSelect;
export type Farm = typeof farms.$inferSelect;
