import { and, desc, eq, gte, inArray, like, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { customers, orderCheckpoints, productBatches, products, saleItems, sales } from "@/db/schema";
import { fieldAppUserByPhone, fieldOfficerSeesOwnFarmers } from "@/lib/field-officer-scope";
import { activeSale, createSale, istDayRange } from "@/lib/queries/sales";
import { getBatchBillingRate } from "@/lib/gst";
import { withFieldPrices } from "@/lib/field-price";
import { toNumber } from "@/lib/utils";
import { shippingInvoiceLines } from "@/lib/field-shipping";
import { couponForBilling, recordRedemption } from "@/lib/field-coupons";
import { splitCouponDiscount } from "@/lib/field-coupon-rules";

export const FIELD_ORDER_PREFIXES = ["SW-", "FO-"] as const;

export function isFieldExternalId(id: string) {
  const v = id.trim().toUpperCase();
  return FIELD_ORDER_PREFIXES.some((p) => v.startsWith(p));
}

export function fieldSaleWhere() {
  return or(
    like(sales.externalOrderId, "SW-%"),
    like(sales.externalOrderId, "FO-%"),
    like(sales.operatorName, "Field · %")
  );
}

/** Operator name billing gives orders that come in from QwicksApp (lib/queries/qwicks.ts). */
export const QWICKS_OPERATOR = "QwicksApp API";

/** Orders placed in QwicksApp. The Field dashboard lists them beside Field app orders. */
export function qwicksSaleWhere() {
  return eq(sales.operatorName, QWICKS_OPERATOR);
}

function digitsPhone(phone: string) {
  const d = phone.replace(/\D/g, "");
  return d.length > 10 ? d.slice(-10) : d;
}

async function findOrCreateFarmerCustomer(name: string, phone: string) {
  const trimmedName = name.trim() || (phone ? `Farmer-${phone}` : "Field farmer");
  if (phone) {
    const [existing] = await db
      .select()
      .from(customers)
      .where(sql`regexp_replace(coalesce(${customers.phone}, ''), '\\D', '', 'g') = ${phone}`)
      .limit(1);
    if (existing) {
      if (existing.type !== "farmer") {
        await db
          .update(customers)
          .set({ type: "farmer" })
          .where(eq(customers.id, existing.id));
      }
      return existing;
    }
  }
  const [created] = await db
    .insert(customers)
    .values({
      name: trimmedName,
      phone: phone || null,
      type: "farmer",
      creditLimit: "0.00",
    })
    .returning();
  return created;
}

export type FieldOrderLineIn = {
  productId: number;
  batchId?: number | null;
  qty: number;
  rate?: number;
  gstRate?: number;
};

export type FieldOrderIn = {
  orderId: string;
  farmerName: string;
  farmerPhone: string;
  officerName: string;
  officerPhone?: string;
  deliveryDate?: string;
  note?: string;
  placedGps?: string;
  paidAmount: number;
  razorpayPaymentId?: string;
  razorpayOrderId?: string;
  items: FieldOrderLineIn[];
  /** GST-inclusive delivery charge the server priced; billed as lines at the goods' GST rates. */
  shippingAmount?: number;
  /** Delivery the customer picked, e.g. "Standard Delivery (1 to 2 Days)" (apps from Dec 2026). */
  deliveryLabel?: string;
  /** Coupon the customer paid with (priced by the server at payment start); GST-inclusive rupees. */
  coupon?: { code: string; discount: number } | null;
};

export async function placeFieldOrder(input: FieldOrderIn) {
  const orderId = input.orderId.trim();
  if (!orderId) throw new Error("orderId is required");
  if (!input.items.length) throw new Error("No items provided");

  const [already] = await db
    .select({ id: sales.id, invoiceNo: sales.invoiceNo })
    .from(sales)
    .where(eq(sales.externalOrderId, orderId))
    .limit(1);
  if (already) {
    return {
      success: true as const,
      duplicate: true,
      orderId,
      saleId: already.id,
      invoiceNo: already.invoiceNo,
    };
  }

  const productIds = [...new Set(input.items.map((i) => i.productId))];
  // Lines normally arrive priced; any without a rate fall back to the Field app price.
  const catalog = await withFieldPrices(
    (await db.select().from(products).where(inArray(products.id, productIds))).map((p) => ({ ...p, productId: p.id }))
  );
  const byId = new Map(catalog.map((p) => [p.id, p]));

  const phone = digitsPhone(input.farmerPhone);
  const viewer = input.officerPhone ? await fieldAppUserByPhone(input.officerPhone) : null;
  const owner = viewer && fieldOfficerSeesOwnFarmers(viewer.role) ? viewer : null;
  if (owner && phone) {
    const [existing] = await db
      .select({ id: customers.id, assignedOfficerId: customers.assignedOfficerId })
      .from(customers)
      .where(sql`regexp_replace(coalesce(${customers.phone}, ''), '\\D', '', 'g') = ${phone}`)
      .limit(1);
    if (existing?.assignedOfficerId && existing.assignedOfficerId !== owner.id) {
      throw new Error("This farmer is assigned to another field officer.");
    }
  }
  const farmer = await findOrCreateFarmerCustomer(
    input.farmerName,
    phone
  );
  if (owner && farmer.assignedOfficerId !== owner.id) {
    await db
      .update(customers)
      .set({ assignedOfficerId: owner.id, fieldOfficerName: owner.name, type: "farmer" })
      .where(eq(customers.id, farmer.id));
  }
  const notes = [
    `Field order ${orderId}`,
    input.officerName ? `Officer ${input.officerName}` : null,
    input.deliveryDate ? `Deliver ${input.deliveryDate}` : null,
    input.placedGps ? `GPS ${input.placedGps}` : null,
    input.razorpayPaymentId ? `Razorpay ${input.razorpayPaymentId}` : null,
    input.deliveryLabel ? `Delivery: ${input.deliveryLabel.slice(0, 60)}` : null,
    input.coupon ? `Coupon ${input.coupon.code} −₹${input.coupon.discount}` : null,
    input.note || null,
  ]
    .filter(Boolean)
    .join(" · ");

  const goods = input.items.map((item) => {
    const p = byId.get(item.productId);
    if (!p) throw new Error(`Product ${item.productId} not found`);
    const rate =
      item.rate && item.rate > 0
        ? item.rate
        : getBatchBillingRate(
            { saleRate: p.saleRate, batchSaleRate: null },
            "retail"
          );
    return { productId: item.productId, qty: item.qty, rate, gstRate: item.gstRate ?? toNumber(p.gstRate), batchId: item.batchId ?? null };
  });
  // A coupon comes off the products in its categories, as a before-GST amount on each line.
  const couponInfo = input.coupon ? await couponForBilling(input.coupon.code, productIds) : null;
  const couponOff =
    input.coupon && couponInfo ? splitCouponDiscount(input.coupon.discount, goods, couponInfo.eligible) : goods.map(() => 0);

  let sale: { id: number; invoiceNo: string };
  try {
    sale = await createSale({
      billType: "retail",
      customerId: farmer.id,
      customerName: farmer.name,
      customerPhone: farmer.phone || phone || undefined,
      paymentMode: "upi",
      operatorName: `Field · ${input.officerName.trim() || "Officer"}`,
      notes,
      deliveryNote: input.deliveryDate || undefined,
      destination: input.placedGps || undefined,
      externalOrderId: orderId,
      items: [...goods.map((line, i) => ({
        productId: line.productId,
        qty: line.qty,
        rate: line.rate,
        gstRate: line.gstRate,
        discountType: couponOff[i] > 0 ? ("value" as const) : ("percent" as const),
        discountValue: couponOff[i] > 0 ? couponOff[i] : 0,
        batchId: line.batchId,
      })),
      // Delivery charge as invoice lines at the goods' GST rates.
      ...shippingInvoiceLines(
        input.shippingAmount ?? 0,
        input.items.map((item) => ({
          rate: item.rate ?? toNumber(byId.get(item.productId)?.saleRate),
          qty: item.qty,
          gstRate: item.gstRate ?? toNumber(byId.get(item.productId)?.gstRate),
        }))
      )],
    });
  } catch (err) {
    // The app's save and the Razorpay webhook can bill the same order at once; the unique
    // order id lets only one through. The other is a duplicate, not a failure.
    const [existing] = await db
      .select({ id: sales.id, invoiceNo: sales.invoiceNo })
      .from(sales)
      .where(eq(sales.externalOrderId, orderId))
      .limit(1);
    if (!existing) throw err;
    return { success: true as const, duplicate: true, orderId, saleId: existing.id, invoiceNo: existing.invoiceNo };
  }

  if (input.coupon && couponInfo?.coupon) {
    await recordRedemption({ couponId: couponInfo.coupon.id, orderId, phone, discount: input.coupon.discount }).catch((err) =>
      console.error("[field-orders] could not record coupon use", orderId, err)
    );
  }

  // Who placed it, by phone: the officer when one ordered for the farmer, else the farmer.
  // The officer's Orders page lists it even if the farmer later moves to another officer.
  const placedBy = digitsPhone(input.officerPhone || "") || phone;
  if (placedBy.length === 10) {
    await db.update(sales).set({ placedByPhone: placedBy }).where(eq(sales.id, sale.id));
  }

  return {
    success: true as const,
    duplicate: false,
    orderId,
    saleId: sale.id,
    invoiceNo: sale.invoiceNo,
  };
}

/**
 * An officer's orders, matched by phone as everyone is identified by it: orders for any farmer
 * whose phone belongs to a farmer assigned to this officer (so a farmer's own orders show even
 * when saved on a second record with the same number), plus every order the officer placed.
 */
function officerOrders(officerId: number, officerTail: string) {
  const assigned = sql`${sales.customerId} in (
    select c.id from customers c
    where c.assigned_officer_id = ${officerId}
       or (
         length(right(regexp_replace(coalesce(c.phone, ''), '\\D', '', 'g'), 10)) = 10
         and right(regexp_replace(coalesce(c.phone, ''), '\\D', '', 'g'), 10) in (
           select right(regexp_replace(coalesce(a.phone, ''), '\\D', '', 'g'), 10)
           from customers a
           where a.assigned_officer_id = ${officerId}
         )
       )
  )`;
  return officerTail.length === 10 ? sql`(${assigned} or ${sales.placedByPhone} = ${officerTail})` : assigned;
}

/**
 * Field app orders, newest first, with their lines and delivery steps.
 * `includeQwicks` (Field dashboard only) adds QwicksApp orders, marked source "qwicks".
 * The app's own order list never includes them.
 */
export async function listFieldOrders(scope?: {
  officerId?: number;
  /** With officerId: also list orders this officer placed, for any farmer. */
  officerPhone?: string;
  farmerPhone?: string;
  includeQwicks?: boolean;
}) {
  const farmerTail = scope?.farmerPhone !== undefined ? digitsPhone(scope.farmerPhone) : undefined;
  const narrowed = scope?.officerId !== undefined || farmerTail !== undefined;
  const ordersWhere = scope?.includeQwicks && !narrowed ? or(fieldSaleWhere(), qwicksSaleWhere()) : fieldSaleWhere();
  // Whose orders these are: an officer's assigned farmers, or one farmer (matched on the
  // last 10 digits of the phone, however the number was saved).
  const owner =
    farmerTail !== undefined
      ? farmerTail.length === 10
        ? sql`${sales.customerId} in (select ${customers.id} from ${customers} where right(regexp_replace(coalesce(${customers.phone}, ''), '\\D', '', 'g'), 10) = ${farmerTail})`
        : sql`false`
      : scope?.officerId !== undefined
        ? officerOrders(scope.officerId, digitsPhone(scope.officerPhone || ""))
        : undefined;
  const rows = await db
    .select({
      id: sales.id,
      invoiceNo: sales.invoiceNo,
      date: sales.date,
      customerId: sales.customerId,
      externalOrderId: sales.externalOrderId,
      operatorName: sales.operatorName,
      customerName: sales.customerName,
      customerPhone: customers.phone,
      paymentMode: sales.paymentMode,
      grandTotal: sales.grandTotal,
      paidAmount: sales.paidAmount,
      upiAmount: sales.upiAmount,
      refundedAmount: sales.refundedAmount,
      status: sales.status,
      notes: sales.notes,
      deliveryNote: sales.deliveryNote,
      transporterName: sales.transporterName,
      destination: sales.destination,
    })
    .from(sales)
    .leftJoin(customers, eq(customers.id, sales.customerId))
    .where(and(ordersWhere, owner))
    .orderBy(desc(sales.date));

  const ids = rows.map((r) => r.id);
  const items =
    ids.length === 0
      ? []
      : await db
          .select({
            saleId: saleItems.saleId,
            name: products.name,
            customName: saleItems.customName,
            productId: saleItems.productId,
            qty: saleItems.qty,
            batchNumber: saleItems.batchNumber,
            expiry: productBatches.expiryDate,
            amount: saleItems.amount,
          })
          .from(saleItems)
          .leftJoin(products, eq(products.id, saleItems.productId))
          .leftJoin(productBatches, eq(productBatches.id, saleItems.batchId))
          .where(inArray(saleItems.saleId, ids));

  // Delivery steps per order (Order Received, Dispatched, Delivered, ...), newest first.
  // Orders without an external id (old ones) are tracked under their invoice number.
  const trackingId = (r: { externalOrderId: string | null; invoiceNo: string }) => r.externalOrderId || r.invoiceNo;
  const orderIds = [...new Set(rows.map(trackingId).filter(Boolean))];
  const stages = orderIds.length
    ? await db
        .select({
          orderId: orderCheckpoints.orderId,
          checkpoint: orderCheckpoints.checkpoint,
          at: orderCheckpoints.createdAt,
          note: orderCheckpoints.note,
          by: orderCheckpoints.updatedBy,
        })
        .from(orderCheckpoints)
        .where(inArray(orderCheckpoints.orderId, orderIds))
        .orderBy(desc(orderCheckpoints.createdAt), desc(orderCheckpoints.id))
    : [];
  const historyById = new Map<string, typeof stages>();
  for (const s of stages) historyById.set(s.orderId, [...(historyById.get(s.orderId) ?? []), s]);

  const bySale = new Map<number, typeof items>();
  for (const it of items) {
    const list = bySale.get(it.saleId) ?? [];
    list.push(it);
    bySale.set(it.saleId, list);
  }

  const todayKey = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const startOfToday = istDayRange(todayKey)?.from ?? new Date();
  const startOfMonth = istDayRange(`${todayKey.slice(0, 8)}01`)?.from ?? startOfToday;

  const ownedByOfficer = owner;

  const [todayAgg] = await db
    .select({
      count: sql<number>`count(*)::int`,
      total: sql<string>`coalesce(sum(${sales.grandTotal}::numeric), 0)`,
    })
    .from(sales)
    .where(and(activeSale, ordersWhere, gte(sales.date, startOfToday), ownedByOfficer));

  const [monthAgg] = await db
    .select({
      count: sql<number>`count(*)::int`,
      total: sql<string>`coalesce(sum(${sales.grandTotal}::numeric), 0)`,
    })
    .from(sales)
    .where(and(activeSale, ordersWhere, gte(sales.date, startOfMonth), ownedByOfficer));

  return {
    todayCount: Number(todayAgg?.count ?? 0),
    todayTotal: toNumber(todayAgg?.total ?? 0),
    monthCount: Number(monthAgg?.count ?? 0),
    monthTotal: toNumber(monthAgg?.total ?? 0),
    orders: rows.map((r) => {
      const paid = toNumber(r.upiAmount) || toNumber(r.paidAmount) || toNumber(r.grandTotal);
      const refunded = toNumber(r.refundedAmount);
      return {
        ...r,
        paid,
        refunded,
        razorpayPaymentId: razorpayPaymentIdFromNotes(r.notes),
        waybill: waybillFromNotes(r.notes),
        placedGps: placedGpsFromSale(r.destination, r.notes),
        trackingId: trackingId(r),
        source: (r.operatorName === QWICKS_OPERATOR ? "qwicks" : "field") as "qwicks" | "field",
        stage: historyById.get(trackingId(r))?.[0]?.checkpoint ?? null,
        history: (historyById.get(trackingId(r)) ?? []).map((h) => ({
          checkpoint: h.checkpoint,
          at: h.at.toISOString(),
          note: h.note,
          by: h.by,
        })),
        lines: (bySale.get(r.id) ?? []).map((it) => ({
          name: it.customName || it.name || "Item",
          productId: it.productId,
          qty: toNumber(it.qty),
          batchNumber: it.batchNumber,
          expiry: it.expiry,
          amount: toNumber(it.amount),
        })),
      };
    }),
  };
}

/** Coordinate saved when the farmer or officer placed the order. */
export function placedGpsFromSale(destination: string | null | undefined, notes: string | null | undefined) {
  const fromNotes = notes?.match(/GPS\s+(-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?)/)?.[1]?.replace(/\s+/g, " ").trim();
  const dest = destination?.trim().replace(/\s+/g, " ") || "";
  if (/^-?\d+(?:\.\d+)?,\s*-?\d+(?:\.\d+)?$/.test(dest)) return dest.replace(/\s*,\s*/, ", ");
  return fromNotes?.replace(/\s*,\s*/, ", ") || null;
}

export function orderLocationMapsUrl(gps: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(gps)}`;
}

export function razorpayPaymentIdFromNotes(notes: string | null) {
  return notes?.match(/Razorpay\s+(pay_[A-Za-z0-9]+)/)?.[1] ?? null;
}

export function waybillFromNotes(notes: string | null) {
  return notes?.match(/\bAWB\s+([A-Za-z0-9]+)/)?.[1] ?? null;
}

export function delhiveryTrackUrl(waybill: string) {
  return `https://www.delhivery.com/track-v2/package/${encodeURIComponent(waybill)}`;
}

/** Remember the Delhivery waybill on the field invoice so Orders can link to tracking. */
export async function attachFieldWaybill(orderId: string, waybill: string) {
  const id = orderId.trim();
  const awb = waybill.trim();
  if (!id || !awb) return { ok: false as const };
  const [sale] = await db
    .select({ id: sales.id, notes: sales.notes })
    .from(sales)
    .where(eq(sales.externalOrderId, id))
    .limit(1);
  if (!sale) return { ok: false as const };
  if (waybillFromNotes(sale.notes) === awb) return { ok: true as const };
  const notes = [sale.notes?.trim(), `AWB ${awb}`].filter(Boolean).join(" · ");
  await db
    .update(sales)
    .set({ notes, transporterName: "Delhivery" })
    .where(eq(sales.id, sale.id));
  return { ok: true as const };
}
