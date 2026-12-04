import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  SEED_ADMIN_PHONE,
  canEditInvoices,
  canManageField,
  matrixCanAccessPath,
  navItemVisible,
  seesWholeStore,
  roleLabel,
  salesManagerMayOpen,
  validateRoleChange,
  canSignInAsFieldOfficer,
} from "./user-roles";

describe("validateRoleChange", () => {
  it("blocks the seed administrator", () => {
    assert.equal(
      validateRoleChange({
        targetPhone: SEED_ADMIN_PHONE,
        currentRole: "admin",
        newRole: "dealer",
        customerId: 1,
        adminCount: 2,
      }),
      "The primary administrator account cannot be changed."
    );
  });

  it("requires a customer when promoting or demoting to dealer", () => {
    assert.match(
      validateRoleChange({
        targetPhone: "9876543210",
        currentRole: "sales_officer",
        newRole: "dealer",
        customerId: null,
        adminCount: 1,
      }) ?? "",
      /mapped to a customer/
    );
  });

  it("allows promoting a dealer to admin", () => {
    assert.equal(
      validateRoleChange({
        targetPhone: "9876543210",
        currentRole: "dealer",
        newRole: "admin",
        adminCount: 1,
      }),
      null
    );
  });

  it("blocks demoting the last admin", () => {
    assert.match(
      validateRoleChange({
        targetPhone: "9876543210",
        currentRole: "admin",
        newRole: "sales_officer",
        adminCount: 1,
      }) ?? "",
      /last administrator/
    );
  });

  it("allows demoting an admin when another remains", () => {
    assert.equal(
      validateRoleChange({
        targetPhone: "9876543210",
        currentRole: "admin",
        newRole: "regional_manager",
        adminCount: 2,
      }),
      null
    );
  });

  it("labels roles for logs and the users table", () => {
    assert.equal(roleLabel("sales_officer"), "Field officer");
    assert.equal(roleLabel("sales_manager"), "Sales officer");
    assert.equal(salesManagerMayOpen("/field/team"), true);
    assert.equal(salesManagerMayOpen("/field/orders"), false);
    assert.equal(salesManagerMayOpen("/field/callbacks"), true);
    assert.equal(roleLabel("admin"), "Admin");
    assert.equal(roleLabel("cashier"), "Cashier");
    assert.equal(roleLabel("store_manager"), "Store Manager");
  });
});

describe("cashier and store manager access", () => {
  it("lets a cashier bill and view invoices, and blocks purchase entry, logs, and edits", () => {
    assert.equal(matrixCanAccessPath("cashier", "/pos"), true);
    assert.equal(matrixCanAccessPath("cashier", "/invoices"), true);
    assert.equal(matrixCanAccessPath("cashier", "/invoices/12/edit"), false);
    assert.equal(matrixCanAccessPath("cashier", "/quotations/new"), true);
    assert.equal(matrixCanAccessPath("cashier", "/purchases"), true);
    assert.equal(matrixCanAccessPath("cashier", "/purchases/new"), false);
    assert.equal(matrixCanAccessPath("cashier", "/purchase-orders"), false);
    assert.equal(matrixCanAccessPath("cashier", "/stock/import"), false);
    assert.equal(matrixCanAccessPath("cashier", "/stock"), true);
    assert.equal(matrixCanAccessPath("cashier", "/accounts/receipts"), true);
    assert.equal(matrixCanAccessPath("cashier", "/accounts/receipts/4/edit"), false);
    assert.equal(matrixCanAccessPath("cashier", "/suppliers"), true);
    assert.equal(matrixCanAccessPath("cashier", "/logs"), false);
    assert.equal(matrixCanAccessPath("cashier", "/users"), false);
    assert.equal(matrixCanAccessPath("cashier", "/customers"), true);
    assert.equal(canEditInvoices("cashier"), false);
  });

  it("lets a store manager edit stock, purchases, and invoices, and blocks logs", () => {
    assert.equal(matrixCanAccessPath("store_manager", "/purchases/new"), true);
    assert.equal(matrixCanAccessPath("store_manager", "/purchases/9/edit"), true);
    assert.equal(matrixCanAccessPath("store_manager", "/invoices/9/edit"), true);
    assert.equal(matrixCanAccessPath("store_manager", "/products/new"), true);
    assert.equal(matrixCanAccessPath("store_manager", "/stock/import"), true);
    assert.equal(matrixCanAccessPath("store_manager", "/stock/adjust"), true);
    assert.equal(matrixCanAccessPath("store_manager", "/accounts/receipts/4/edit"), true);
    assert.equal(matrixCanAccessPath("store_manager", "/logs"), false);
    assert.equal(matrixCanAccessPath("store_manager", "/settings"), false);
    assert.equal(canEditInvoices("store_manager"), true);
  });

  it("leaves older roles on their existing rules", () => {
    assert.equal(matrixCanAccessPath("admin", "/logs"), null);
    assert.equal(matrixCanAccessPath("sales_officer", "/purchases"), null);
    assert.equal(matrixCanAccessPath("dealer", "/pos"), null);
    assert.equal(canEditInvoices("regional_manager"), false);
    assert.equal(canEditInvoices("admin"), true);
  });

  it("Manager follows Skywin-Manager-Access.xlsx", () => {
    assert.equal(roleLabel("manager"), "Manager");
    assert.equal(matrixCanAccessPath("manager", "/"), true);
    assert.equal(matrixCanAccessPath("manager", "/pos"), true);
    assert.equal(matrixCanAccessPath("manager", "/invoices"), true);
    assert.equal(matrixCanAccessPath("manager", "/invoices/9/edit"), false);
    assert.equal(matrixCanAccessPath("manager", "/quotations/new"), true);
    assert.equal(matrixCanAccessPath("manager", "/returns"), true);
    assert.equal(matrixCanAccessPath("manager", "/einvoice"), true);
    assert.equal(matrixCanAccessPath("manager", "/eway-bill"), true);
    assert.equal(matrixCanAccessPath("manager", "/purchases"), true);
    assert.equal(matrixCanAccessPath("manager", "/purchases/new"), true);
    assert.equal(matrixCanAccessPath("manager", "/purchases/9/edit"), false);
    assert.equal(matrixCanAccessPath("manager", "/purchase-orders/new"), true);
    assert.equal(matrixCanAccessPath("manager", "/suppliers"), true);
    assert.equal(matrixCanAccessPath("manager", "/products/new"), true);
    assert.equal(matrixCanAccessPath("manager", "/stock/import"), true);
    assert.equal(matrixCanAccessPath("manager", "/stock/adjust"), true);
    assert.equal(matrixCanAccessPath("manager", "/stock/expiry"), true);
    assert.equal(matrixCanAccessPath("manager", "/accounts/receipts"), true);
    assert.equal(matrixCanAccessPath("manager", "/accounts/receipts/4/edit"), false);
    assert.equal(matrixCanAccessPath("manager", "/accounts/payments"), true);
    assert.equal(matrixCanAccessPath("manager", "/accounts/credit"), true);
    assert.equal(matrixCanAccessPath("manager", "/accounts/outstanding"), true);
    assert.equal(matrixCanAccessPath("manager", "/reports"), true);
    assert.equal(matrixCanAccessPath("manager", "/logs"), false);
    assert.equal(matrixCanAccessPath("manager", "/users"), false);
    assert.equal(matrixCanAccessPath("manager", "/settings"), false);
    assert.equal(canEditInvoices("manager"), false);
  });

  it("opens the Customers page to every role", () => {
    for (const role of ["cashier", "store_manager", "manager"]) {
      assert.equal(matrixCanAccessPath(role, "/customers"), true);
      assert.equal(matrixCanAccessPath(role, "/customers/12"), true);
    }
  });
});

describe("Manager menu and data scope", () => {
  const MANAGER_NAV = [
    "/", "/pos", "/invoices", "/quotations", "/returns", "/customers", "/einvoice", "/eway-bill",
    "/purchases", "/purchases/new", "/purchase-orders", "/suppliers",
    "/products", "/stock", "/stock/import", "/stock/expiry",
    "/accounts/receipts", "/accounts/payments", "/accounts/credit", "/accounts/outstanding",
    "/reports",
  ];
  it("shows every menu item in Raja's sheet", () => {
    for (const href of MANAGER_NAV) assert.equal(navItemVisible("manager", href), true, href);
  });
  it("hides admin-only and no-access items", () => {
    for (const href of ["/users", "/logs", "/widget", "/settings", "/field-orders"]) {
      assert.equal(navItemVisible("manager", href), false, href);
    }
    assert.equal(navItemVisible("manager", "https://skywin-field.qwicksapp.com", true), false);
  });
  it("keeps other roles' menus as before", () => {
    assert.equal(navItemVisible("admin", "/users"), true);
    assert.equal(navItemVisible("sales_officer", "/purchases"), false);
    assert.equal(navItemVisible("sales_officer", "/invoices"), true);
    assert.equal(navItemVisible("regional_manager", "/settings"), false);
    assert.equal(navItemVisible("dealer", "/pos"), true);
    assert.equal(navItemVisible("dealer", "/products"), false);
    assert.equal(navItemVisible("cashier", "/purchases/new"), false);
  });
  it("sees whole-store sales, dashboard and report data like Store Manager", () => {
    assert.equal(seesWholeStore("manager"), true);
    assert.equal(seesWholeStore("store_manager"), true);
    assert.equal(seesWholeStore("cashier"), true);
    assert.equal(seesWholeStore("admin"), true);
    assert.equal(seesWholeStore("sales_officer"), false);
    assert.equal(seesWholeStore("dealer"), false);
  });
});

describe("SkyWin Field dashboard access", () => {
  it("lets admin, regional manager and manager in, and nobody else", () => {
    assert.equal(canManageField("admin"), true);
    assert.equal(canManageField("regional_manager"), true);
    assert.equal(canManageField("manager"), true);
    for (const role of ["store_manager", "cashier", "dealer", "sales_officer", "sales_manager", "", null, undefined]) {
      assert.equal(canManageField(role as string | null | undefined), false, String(role));
    }
  });
});

describe("SkyWin Field phone app officer sign-in", () => {
  it("lets field officers and sales officers sign in, not dealers or managers", () => {
    for (const role of ["sales_officer", "sales_manager", "admin", "regional_manager", "cashier", "store_manager"]) {
      assert.equal(canSignInAsFieldOfficer(role), true, role);
    }
    for (const role of ["dealer", "manager", "", null, undefined]) {
      assert.equal(canSignInAsFieldOfficer(role), false, String(role));
    }
  });
});
