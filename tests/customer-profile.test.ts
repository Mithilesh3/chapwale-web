// "Complete Your Profile": phone input handling and what gets saved (no email required).
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildProfileSaveFields } from "../lib/customer-profile";
import { isValidIndianMobile, sanitizeIndianMobileInput } from "../lib/phone";

describe("phone input", () => {
  it("accepts typed digits up to 10 and ignores anything else", () => {
    assert.equal(sanitizeIndianMobileInput("9"), "9");
    assert.equal(sanitizeIndianMobileInput("98765"), "98765");
    assert.equal(sanitizeIndianMobileInput("98a7-6 5"), "98765");
    assert.equal(sanitizeIndianMobileInput("98765432101"), "9876543210");
    assert.equal(sanitizeIndianMobileInput(""), "");
  });

  it("cleans pasted numbers with +91, 91 or a leading 0", () => {
    assert.equal(sanitizeIndianMobileInput("+91 98765 43210"), "9876543210");
    assert.equal(sanitizeIndianMobileInput("919876543210"), "9876543210");
    assert.equal(sanitizeIndianMobileInput("09876543210"), "9876543210");
  });

  it("keeps real numbers that start with 91 or 0-like digits as typed", () => {
    assert.equal(sanitizeIndianMobileInput("9123456789"), "9123456789");
    assert.equal(sanitizeIndianMobileInput("91234567890"), "9123456789");
  });

  it("validates 10-digit Indian mobile numbers", () => {
    assert.equal(isValidIndianMobile("9876543210"), true);
    assert.equal(isValidIndianMobile("6000000000"), true);
    assert.equal(isValidIndianMobile("5876543210"), false);
    assert.equal(isValidIndianMobile("987654321"), false);
    assert.equal(isValidIndianMobile("98765432100"), false);
    assert.equal(isValidIndianMobile(""), false);
  });
});

describe("profile save fields", () => {
  const input = { uid: "u1", fullName: "  Asha Verma ", phone: "9876543210", authMethod: "phone" as const };

  it("saves name + phone without requiring an email (new profile)", () => {
    const fields = buildProfileSaveFields(null, input);
    assert.equal(fields.fullName, "Asha Verma");
    assert.equal(fields.name, "Asha Verma");
    assert.equal(fields.phone, "9876543210");
    assert.equal(fields.email, "");
    assert.equal(fields.authMethod, "phone");
    assert.equal(fields.isProfileComplete, true);
  });

  it("never erases an email already stored on an existing profile", () => {
    const fields = buildProfileSaveFields({ phone: "9876543210", email: "old@example.com" }, input);
    assert.equal("email" in fields, false, "email key must not be written, so the stored one stays");
  });

  it("saves the phone the customer typed when it is valid", () => {
    const fields = buildProfileSaveFields({ phone: "9876543210" }, { ...input, phone: "8123456789" });
    assert.equal(fields.phone, "8123456789");
  });

  it("keeps the existing phone if the typed one is not valid", () => {
    const fields = buildProfileSaveFields({ phone: "+919876543210" }, { ...input, phone: "123" });
    assert.equal(fields.phone, "9876543210");
  });

  it("preserves blocked status and order totals", () => {
    const fields = buildProfileSaveFields({ phone: "9876543210", isBlocked: true, totalOrders: 7, totalSpent: 2100 }, input);
    assert.equal(fields.isBlocked, true);
    assert.equal(fields.totalOrders, 7);
    assert.equal(fields.totalSpent, 2100);
  });

  it("only writes fields the customer Firestore rules allow", () => {
    const allowed = new Set(["uid", "name", "fullName", "phone", "email", "photoURL", "authMethod", "isBlocked", "totalOrders", "totalSpent", "isProfileComplete"]);
    for (const fields of [buildProfileSaveFields(null, input), buildProfileSaveFields({ phone: "9876543210" }, input)]) {
      for (const key of Object.keys(fields)) {
        assert.ok(allowed.has(key), `unexpected field ${key}`);
      }
    }
  });
});
