export const USER_ROLES = [
  "admin",
  "regional_manager",
  "sales_officer",
  "sales_manager",
  "dealer",
  "cashier",
  "store_manager",
  "manager",
] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const SEED_ADMIN_PHONE = "9999999999";

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: "Admin",
  regional_manager: "Regional Manager",
  sales_officer: "Field officer",
  sales_manager: "Sales officer",
  dealer: "Dealer",
  cashier: "Cashier",
  store_manager: "Store Manager",
  manager: "Manager",
};

export function isUserRole(value: string): value is UserRole {
  return (USER_ROLES as readonly string[]).includes(value);
}

export const FIELD_OFFICER_ROLES = [
  "admin",
  "regional_manager",
  "sales_officer",
  // Sales officers also sign in to the phone app as officers (launch, 5 Dec 2026).
  "sales_manager",
  "store_manager",
  "cashier",
] as const satisfies readonly UserRole[];

export function canSignInAsFieldOfficer(role: string | undefined | null) {
  return !!role && (FIELD_OFFICER_ROLES as readonly string[]).includes(role);
}

/** Roles that see the whole store's customers, sales and reports (no officer/dealer scoping). */
export const STORE_WIDE_ROLES = ["admin", "cashier", "store_manager", "manager"] as const;

export function seesWholeStore(role: string | null | undefined): boolean {
  return !!role && (STORE_WIDE_ROLES as readonly string[]).includes(role);
}

const PURCHASE_ROUTES = ["/purchases", "/suppliers", "/purchase-orders"];
const DEALER_NAV = ["/", "/pos", "/invoices", "/customers", "/accounts/outstanding", "/accounts/credit"];

/** Whether a sidebar link is shown for this role. Shared by the sidebar and its tests. */
export function navItemVisible(
  role: string,
  href: string,
  external = false
): boolean {
  if (external && !canManageField(role)) return false;
  const matrixAccess = matrixCanAccessPath(role, href);
  if (matrixAccess !== null) return matrixAccess;
  if (role === "admin") return true;
  if (role === "regional_manager" || role === "sales_officer") {
    if (href === "/users" || href === "/settings" || href === "/widget") return false;
    if (role === "sales_officer" && PURCHASE_ROUTES.some((p) => href === p || href.startsWith(`${p}/`))) return false;
    return true;
  }
  if (role === "dealer") return DEALER_NAV.includes(href);
  return false;
}

/**
 * Who may open and manage the SkyWin Field dashboard (field site).
 * Managers were added on 20 Nov 2026 (Raja) so they can upload product details.
 * Admin-only parts (refunds, cancelling, all-farmer recommendations) stay admin-only.
 */
export function canManageField(role: string | undefined | null) {
  return role === "admin" || role === "regional_manager" || role === "manager";
}

/** The sales officer who manages field officers (web team pages; may also use the phone app). */
export function isSalesManager(role: string | null | undefined) {
  return role === "sales_manager";
}

export function salesManagerMayOpen(pathname: string) {
  return pathname === "/field/team" || pathname.startsWith("/field/team/") || isCallbacksPath(pathname);
}

/** "Request a callback" from the Field app: every SkyWin staff role may see and answer them. */
export const CALLBACK_ROLES = [
  "admin",
  "regional_manager",
  "manager",
  "sales_manager",
  "sales_officer",
  "store_manager",
  "cashier",
] as const satisfies readonly UserRole[];

export function canHandleCallbacks(role: string | null | undefined) {
  return !!role && (CALLBACK_ROLES as readonly string[]).includes(role);
}

export function isCallbacksPath(pathname: string) {
  return pathname === "/field/callbacks" || pathname.startsWith("/field/callbacks/");
}

export function roleLabel(role: string): string {
  return isUserRole(role) ? ROLE_LABELS[role] : role.replaceAll("_", " ");
}

/**
 * Admin may change anyone's role except the seed administrator.
 * Dealers must be linked to a customer. The last remaining admin cannot
 * be demoted (the seed account counts as an admin).
 */
export function validateRoleChange(input: {
  targetPhone: string;
  currentRole: UserRole;
  newRole: UserRole;
  customerId?: number | null;
  adminCount: number;
}): string | null {
  if (input.targetPhone === SEED_ADMIN_PHONE) {
    return "The primary administrator account cannot be changed.";
  }
  if (!isUserRole(input.newRole)) {
    return "Unknown role.";
  }
  if (input.newRole === "dealer" && !(input.customerId && input.customerId > 0)) {
    return "Dealers must be mapped to a customer record.";
  }
  if (
    input.currentRole === "admin" &&
    input.newRole !== "admin" &&
    input.adminCount <= 1
  ) {
    return "Cannot demote the last administrator.";
  }
  return null;
}

export const ACCESS_FORMS = [
  "dashboard",
  "pos",
  "invoices",
  "quotations",
  "sales_return",
  "einvoice",
  "eway",
  "purchase_book",
  "purchase_entry",
  "purchase_orders",
  "suppliers",
  "products",
  "stock_status",
  "stock_import",
  "near_expiry",
  "receipts",
  "payments",
  "credit",
  "outstanding",
  "reports",
  "logs",
] as const;

export type AccessForm = (typeof ACCESS_FORMS)[number];
export type AccessAction = "view" | "create" | "edit";

type Grants = Partial<Record<AccessAction, true>>;

const ALL: Grants = { view: true, create: true, edit: true };

type MatrixRole = "cashier" | "store_manager" | "manager";

const CV: Grants = { create: true, view: true };

/** Skywin Access Control sheets: Cashier, Store Manager, and Manager (Skywin-Manager-Access.xlsx, 30 Oct 2026). */
const MATRIX: Record<MatrixRole, Record<AccessForm, Grants>> = {
  cashier: {
    dashboard: { view: true },
    pos: { create: true },
    invoices: { view: true },
    quotations: { create: true, view: true },
    sales_return: { create: true },
    einvoice: { create: true },
    eway: { create: true },
    purchase_book: { view: true },
    purchase_entry: {},
    purchase_orders: {},
    suppliers: { create: true },
    products: { view: true },
    stock_status: { view: true },
    stock_import: {},
    near_expiry: { view: true },
    receipts: { create: true, view: true },
    payments: { create: true, view: true },
    credit: { view: true },
    outstanding: { view: true },
    reports: { view: true },
    logs: {},
  },
  store_manager: {
    dashboard: { view: true },
    pos: { create: true },
    invoices: { edit: true, view: true },
    quotations: ALL,
    sales_return: ALL,
    einvoice: { create: true },
    eway: { create: true },
    purchase_book: ALL,
    purchase_entry: ALL,
    purchase_orders: ALL,
    suppliers: ALL,
    products: ALL,
    stock_status: ALL,
    stock_import: ALL,
    near_expiry: ALL,
    receipts: ALL,
    payments: ALL,
    credit: ALL,
    outstanding: ALL,
    reports: { view: true },
    logs: {},
  },
  manager: {
    dashboard: { view: true },
    pos: { create: true },
    invoices: { view: true },
    quotations: CV,
    sales_return: CV,
    einvoice: { create: true },
    eway: { create: true },
    purchase_book: CV,
    purchase_entry: CV,
    purchase_orders: CV,
    suppliers: CV,
    products: CV,
    stock_status: CV,
    stock_import: CV,
    near_expiry: CV,
    receipts: CV,
    payments: CV,
    credit: CV,
    outstanding: CV,
    reports: { view: true },
    logs: {},
  },
};

export function isMatrixRole(role: string): role is MatrixRole {
  return role === "cashier" || role === "store_manager" || role === "manager";
}

/** Null for roles that keep their older rules. */
export function matrixRoleCan(
  role: string,
  form: AccessForm,
  action: AccessAction
): boolean | null {
  if (!isMatrixRole(role)) return null;
  return MATRIX[role][form][action] === true;
}

/** True for admin, regional manager, sales officer, and dealer. Matrix roles use the sheet. */
export function matrixAllows(
  role: string | null | undefined,
  form: AccessForm,
  action: AccessAction
): boolean {
  if (!role || !isMatrixRole(role)) return true;
  return MATRIX[role][form][action] === true;
}

export function canEditInvoices(role: string | null | undefined) {
  if (role === "admin") return true;
  return matrixRoleCan(role ?? "", "invoices", "edit") === true;
}

type PathGate =
  | { form: AccessForm; kind: "any" | AccessAction }
  | "allow"
  | "deny";

function holds(role: MatrixRole, gate: PathGate) {
  if (gate === "deny") return false;
  if (gate === "allow") return true;
  const grants = MATRIX[role][gate.form];
  if (gate.kind === "any") return !!(grants.view || grants.create || grants.edit);
  return grants[gate.kind] === true;
}

function gateForPath(pathname: string): PathGate {
  const path = pathname.split("?")[0].replace(/\/$/, "") || "/";

  if (path === "/") return { form: "dashboard", kind: "view" };
  if (path === "/pos" || path.startsWith("/pos/")) return { form: "pos", kind: "create" };
  if (path === "/logs" || path.startsWith("/logs/")) return { form: "logs", kind: "view" };
  if (
    path === "/users" ||
    path.startsWith("/users/") ||
    path === "/settings" ||
    path.startsWith("/settings/") ||
    path === "/widget" ||
    path.startsWith("/widget/") ||
    path === "/field" ||
    path.startsWith("/field/") ||
    path === "/field-orders" ||
    path.startsWith("/field-orders/")
  ) {
    return "deny";
  }
  // Customers page is open to every role (Raja, 30 Oct 2026). The list
  // itself stays scoped per role by getScopedCustomerIds.
  if (path === "/customers" || path.startsWith("/customers/")) return "allow";
  if (path === "/einvoice" || path.startsWith("/einvoice/")) {
    return { form: "einvoice", kind: "create" };
  }
  if (path === "/eway-bill" || path.startsWith("/eway-bill/")) {
    return { form: "eway", kind: "create" };
  }
  if (path === "/quotations/new") return { form: "quotations", kind: "create" };
  if (path.startsWith("/quotations/") && path.endsWith("/edit")) {
    return { form: "quotations", kind: "edit" };
  }
  if (path === "/quotations" || path.startsWith("/quotations/")) {
    return { form: "quotations", kind: "view" };
  }
  if (path.startsWith("/returns/purchase")) {
    if (path.endsWith("/new")) return { form: "purchase_entry", kind: "create" };
    if (path.endsWith("/edit")) return { form: "purchase_entry", kind: "edit" };
    return { form: "purchase_entry", kind: "any" };
  }
  if (/^\/returns\/[^/]+\/edit$/.test(path)) return { form: "sales_return", kind: "edit" };
  if (path === "/returns" || path.startsWith("/returns/")) {
    return { form: "sales_return", kind: "any" };
  }
  if (/^\/invoices\/[^/]+\/edit$/.test(path)) return { form: "invoices", kind: "edit" };
  if (path === "/invoices" || path.startsWith("/invoices/")) {
    return { form: "invoices", kind: "view" };
  }
  if (path === "/purchases/new") return { form: "purchase_entry", kind: "create" };
  if (/^\/purchases\/[^/]+\/edit$/.test(path)) return { form: "purchase_entry", kind: "edit" };
  if (path === "/purchases" || path.startsWith("/purchases/")) {
    return { form: "purchase_book", kind: "view" };
  }
  if (path === "/purchase-orders/new") return { form: "purchase_orders", kind: "create" };
  if (path.startsWith("/purchase-orders/") && path.endsWith("/edit")) {
    return { form: "purchase_orders", kind: "edit" };
  }
  if (path === "/purchase-orders" || path.startsWith("/purchase-orders/")) {
    return { form: "purchase_orders", kind: "view" };
  }
  if (path === "/suppliers") return { form: "suppliers", kind: "any" };
  if (path.startsWith("/suppliers/")) return { form: "suppliers", kind: "edit" };
  if (path === "/products/new") return { form: "products", kind: "create" };
  if (/^\/products\/[^/]+\/edit$/.test(path)) return { form: "products", kind: "edit" };
  if (path === "/products" || path.startsWith("/products/")) {
    return { form: "products", kind: "view" };
  }
  if (path === "/stock/import" || path.startsWith("/stock/import/")) {
    return { form: "stock_import", kind: "any" };
  }
  if (path === "/stock/expiry" || path.startsWith("/stock/expiry/")) {
    return { form: "near_expiry", kind: "any" };
  }
  if (path === "/stock/adjust" || path.startsWith("/stock/adjust/")) {
    return { form: "stock_status", kind: "create" };
  }
  if (path === "/stock" || path.startsWith("/stock/")) {
    return { form: "stock_status", kind: "view" };
  }
  if (/^\/accounts\/receipts\/[^/]+\/edit$/.test(path)) {
    return { form: "receipts", kind: "edit" };
  }
  if (path === "/accounts/receipts" || path.startsWith("/accounts/receipts/")) {
    return { form: "receipts", kind: "any" };
  }
  if (path.startsWith("/accounts/payments/") && path.endsWith("/edit")) {
    return { form: "payments", kind: "edit" };
  }
  if (path === "/accounts/payments" || path.startsWith("/accounts/payments/")) {
    return { form: "payments", kind: "any" };
  }
  if (path === "/accounts/credit" || path.startsWith("/accounts/credit/")) {
    return { form: "credit", kind: "any" };
  }
  if (path === "/accounts/outstanding" || path.startsWith("/accounts/outstanding/")) {
    return { form: "outstanding", kind: "any" };
  }
  if (path === "/reports" || path.startsWith("/reports/")) {
    return { form: "reports", kind: "view" };
  }
  return "deny";
}

/** Null when this role is not Cashier, Store Manager, or Manager. */
export function matrixCanAccessPath(role: string, pathname: string): boolean | null {
  if (!isMatrixRole(role)) return null;
  return holds(role, gateForPath(pathname));
}
