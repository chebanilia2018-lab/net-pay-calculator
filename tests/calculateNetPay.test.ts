import { describe, expect, it } from "vitest";
import { calculateNetPay } from "../src/calculateNetPay";

describe("calculateNetPay", () => {
  it("calculates the main example from specification", () => {
    const result = calculateNetPay({
      feePercent: 12,
      loads: [
        { name: "Chicago-Dallas", payType: "flat", amount: 2450.0 },
        { name: "Detroit-Atlanta", payType: "flat", amount: 1875.5 },
      ],
      accessorials: [{ name: "Detention (Dallas)", amount: 150.0 }],
      bonuses: [{ name: "Safety bonus", amount: 100.0 }],
      deductions: [{ name: "Escrow", amount: 200.0 }],
      expenses: [
        { name: "Fuel receipt", amount: 84.35, reimbursable: true },
        { name: "Parking", amount: 25.0, reimbursable: false },
      ],
    });

    expect(result).toEqual({
      loadsTotal: 4325.5,
      fee: 519.06,
      accessorialsTotal: 150,
      bonusesTotal: 100,
      deductionsTotal: 200,
      reimbursableExpensesTotal: 84.35,
      deductionsApplied: 200,
      deductionsCarryOver: 0,
      netPay: 3940.79,
    });
  });

  it("handles empty input arrays and returns zeros", () => {
    const result = calculateNetPay({ feePercent: 12 });

    expect(result).toEqual({
      loadsTotal: 0,
      fee: 0,
      accessorialsTotal: 0,
      bonusesTotal: 0,
      deductionsTotal: 0,
      reimbursableExpensesTotal: 0,
      deductionsApplied: 0,
      deductionsCarryOver: 0,
      netPay: 0,
    });
  });

  it("handles 0% fee", () => {
    const result = calculateNetPay({
      feePercent: 0,
      loads: [{ amount: 1000 }],
    });

    expect(result.fee).toBe(0);
    expect(result.netPay).toBe(1000);
  });

  it("handles 100% fee", () => {
    const result = calculateNetPay({
      feePercent: 100,
      loads: [{ amount: 1000 }],
      accessorials: [{ amount: 150 }],
    });

    expect(result.fee).toBe(1000);
    expect(result.netPay).toBe(150);
  });

  it("rounds fractional cents accurately (12% of 100.05)", () => {
    const result = calculateNetPay({
      feePercent: 12,
      loads: [{ amount: 100.05 }],
    });

    expect(result.fee).toBe(12.01);
    expect(result.netPay).toBe(88.04);
  });

  it("supports all three payTypes (flat, percent, perMile)", () => {
    const result = calculateNetPay({
      feePercent: 10,
      loads: [
        { payType: "flat", amount: 1000.0 },
        { payType: "percent", brokerRate: 3000.0, percent: 25 },
        { payType: "perMile", miles: 500, ratePerMile: 1.6 },
      ],
    });

    expect(result.loadsTotal).toBe(2550.0);
    expect(result.fee).toBe(255.0);
    expect(result.netPay).toBe(2295.0);
  });

  it("excludes cancelled load from loadsTotal and adds TONU to accessorials without fee", () => {
    const result = calculateNetPay({
      feePercent: 10,
      loads: [
        { payType: "flat", amount: 1000.0, status: "active" },
        { payType: "flat", amount: 1500.0, status: "cancelled", tonu: 200.0 },
      ],
    });

    expect(result.loadsTotal).toBe(1000.0);
    expect(result.fee).toBe(100.0);
    expect(result.accessorialsTotal).toBe(200.0);
    expect(result.netPay).toBe(1100.0);
  });

  it("handles cancelled load without TONU", () => {
    const result = calculateNetPay({
      feePercent: 10,
      loads: [{ payType: "flat", amount: 1000.0, status: "cancelled" }],
    });

    expect(result.loadsTotal).toBe(0);
    expect(result.fee).toBe(0);
    expect(result.accessorialsTotal).toBe(0);
    expect(result.netPay).toBe(0);
  });

  it("applies full deduction when below 25% limit", () => {
    const result = calculateNetPay({
      feePercent: 10,
      loads: [{ amount: 1000.0 }],
      deductions: [{ amount: 100.0 }],
    });

    expect(result.deductionsApplied).toBe(100.0);
    expect(result.deductionsCarryOver).toBe(0);
    expect(result.netPay).toBe(800.0);
  });

  it("applies full deduction when exactly on 25% limit", () => {
    const result = calculateNetPay({
      feePercent: 10,
      loads: [{ amount: 1000.0 }],
      deductions: [{ amount: 225.0 }],
    });

    expect(result.deductionsApplied).toBe(225.0);
    expect(result.deductionsCarryOver).toBe(0);
    expect(result.netPay).toBe(675.0);
  });

  it("caps deductions at 25% of base earnings and carries over the rest", () => {
    const result = calculateNetPay({
      feePercent: 10,
      loads: [{ amount: 1000.0 }],
      deductions: [{ amount: 400.0 }],
    });

    expect(result.deductionsApplied).toBe(225.0);
    expect(result.deductionsCarryOver).toBe(175.0);
    expect(result.netPay).toBe(675.0);
  });

  it("carries over all deductions when earnings are zero", () => {
    const result = calculateNetPay({
      feePercent: 10,
      loads: [],
      deductions: [{ amount: 100.0 }],
    });

    expect(result.deductionsApplied).toBe(0);
    expect(result.deductionsCarryOver).toBe(100.0);
    expect(result.netPay).toBe(0);
  });

  it("throws on invalid feePercent", () => {
    expect(() => calculateNetPay({ feePercent: -5 })).toThrow();
    expect(() => calculateNetPay({ feePercent: 105 })).toThrow();
    expect(() => calculateNetPay({ feePercent: Number.NaN })).toThrow();
  });

  it("throws on negative amounts", () => {
    expect(() =>
      calculateNetPay({
        feePercent: 10,
        loads: [{ amount: -100 }],
      })
    ).toThrow();
  });
});


