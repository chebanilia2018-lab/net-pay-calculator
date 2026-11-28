import type {
  ExpenseItem,
  Load,
  MonetaryItem,
  NetPayInput,
  NetPayResult,
} from "./types";

function assertValidNumber(value: unknown, fieldName: string): asserts value is number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`Invalid number for ${fieldName}`);
  }
}

function assertNonNegativeNumber(value: unknown, fieldName: string): asserts value is number {
  assertValidNumber(value, fieldName);
  if (value < 0) {
    throw new Error(`${fieldName} cannot be negative`);
  }
}

function toCents(amount: number): number {
  return Math.round(amount * 100);
}

function fromCents(cents: number): number {
  return Math.round(cents) / 100;
}

function calculateLoadCents(load: Load, index: number): { loadCents: number; tonuCents: number } {
  if (load.status === "cancelled") {
    if (load.tonu !== undefined) {
      assertNonNegativeNumber(load.tonu, `loads[${index}].tonu`);
      return { loadCents: 0, tonuCents: toCents(load.tonu) };
    }
    return { loadCents: 0, tonuCents: 0 };
  }

  const payType = load.payType ?? "flat";

  if (payType === "flat") {
    if (!("amount" in load)) {
      throw new Error(`loads[${index}].amount is required for flat load`);
    }
    assertNonNegativeNumber(load.amount, `loads[${index}].amount`);
    return { loadCents: toCents(load.amount), tonuCents: 0 };
  }

  if (payType === "percent") {
    if (!("brokerRate" in load) || !("percent" in load)) {
      throw new Error(`loads[${index}] requires brokerRate and percent`);
    }
    assertNonNegativeNumber(load.brokerRate, `loads[${index}].brokerRate`);
    assertNonNegativeNumber(load.percent, `loads[${index}].percent`);
    const rateCents = toCents(load.brokerRate);
    return {
      loadCents: Math.round((rateCents * load.percent) / 100),
      tonuCents: 0,
    };
  }

  if (payType === "perMile") {
    if (!("miles" in load) || !("ratePerMile" in load)) {
      throw new Error(`loads[${index}] requires miles and ratePerMile`);
    }
    assertNonNegativeNumber(load.miles, `loads[${index}].miles`);
    assertNonNegativeNumber(load.ratePerMile, `loads[${index}].ratePerMile`);
    return {
      loadCents: Math.round(load.miles * load.ratePerMile * 100),
      tonuCents: 0,
    };
  }

  throw new Error(`Unsupported payType at loads[${index}]`);
}

function sumMonetaryItemsCents(items: MonetaryItem[] | undefined, listName: string): number {
  if (!items) return 0;
  let total = 0;
  items.forEach((item, index) => {
    assertNonNegativeNumber(item.amount, `${listName}[${index}].amount`);
    total += toCents(item.amount);
  });
  return total;
}

function sumReimbursableExpensesCents(expenses: ExpenseItem[] | undefined): number {
  if (!expenses) return 0;
  let total = 0;
  expenses.forEach((item, index) => {
    assertNonNegativeNumber(item.amount, `expenses[${index}].amount`);
    if (typeof item.reimbursable !== "boolean") {
      throw new Error(`expenses[${index}].reimbursable must be boolean`);
    }
    if (item.reimbursable) {
      total += toCents(item.amount);
    }
  });
  return total;
}

export function calculateNetPay(input: NetPayInput): NetPayResult {
  if (!input || typeof input !== "object") {
    throw new Error("Input must be an object");
  }

  assertValidNumber(input.feePercent, "feePercent");
  if (input.feePercent < 0 || input.feePercent > 100) {
    throw new Error("feePercent must be between 0 and 100");
  }

  let loadsTotalCents = 0;
  let cancelledTonuCents = 0;

  (input.loads ?? []).forEach((load, index) => {
    const { loadCents, tonuCents } = calculateLoadCents(load, index);
    loadsTotalCents += loadCents;
    cancelledTonuCents += tonuCents;
  });

  const feeCents = Math.round((loadsTotalCents * input.feePercent) / 100);
  const accessorialsTotalCents =
    sumMonetaryItemsCents(input.accessorials, "accessorials") + cancelledTonuCents;
  const bonusesTotalCents = sumMonetaryItemsCents(input.bonuses, "bonuses");
  const deductionsTotalCents = sumMonetaryItemsCents(input.deductions, "deductions");
  const reimbursableExpensesTotalCents = sumReimbursableExpensesCents(input.expenses);

  const earningsBaseCents =
    loadsTotalCents - feeCents + accessorialsTotalCents + bonusesTotalCents;

  const maxDeductionCents =
    earningsBaseCents > 0 ? Math.round(earningsBaseCents * 0.25) : 0;

  const deductionsAppliedCents = Math.min(deductionsTotalCents, maxDeductionCents);
  const deductionsCarryOverCents = deductionsTotalCents - deductionsAppliedCents;

  const netPayCents =
    earningsBaseCents - deductionsAppliedCents + reimbursableExpensesTotalCents;

  return {
    loadsTotal: fromCents(loadsTotalCents),
    fee: fromCents(feeCents),
    accessorialsTotal: fromCents(accessorialsTotalCents),
    bonusesTotal: fromCents(bonusesTotalCents),
    deductionsTotal: fromCents(deductionsTotalCents),
    reimbursableExpensesTotal: fromCents(reimbursableExpensesTotalCents),
    deductionsApplied: fromCents(deductionsAppliedCents),
    deductionsCarryOver: fromCents(deductionsCarryOverCents),
    netPay: fromCents(netPayCents),
  };
}

