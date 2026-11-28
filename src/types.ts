export type LoadPayType = "flat" | "percent" | "perMile";

export type LoadStatus = "active" | "cancelled";

export interface BaseLoad {
  name?: string;
  status?: LoadStatus;
  tonu?: number;
}

export interface FlatLoad extends BaseLoad {
  payType?: "flat";
  amount: number;
}

export interface PercentLoad extends BaseLoad {
  payType: "percent";
  brokerRate: number;
  percent: number;
}

export interface PerMileLoad extends BaseLoad {
  payType: "perMile";
  miles: number;
  ratePerMile: number;
}

export type Load = FlatLoad | PercentLoad | PerMileLoad;

export interface MonetaryItem {
  name?: string;
  amount: number;
}

export interface ExpenseItem extends MonetaryItem {
  reimbursable: boolean;
}

export interface NetPayInput {
  feePercent: number;
  loads?: Load[];
  accessorials?: MonetaryItem[];
  bonuses?: MonetaryItem[];
  deductions?: MonetaryItem[];
  expenses?: ExpenseItem[];
}

export interface NetPayResult {
  loadsTotal: number;
  fee: number;
  accessorialsTotal: number;
  bonusesTotal: number;
  deductionsTotal: number;
  reimbursableExpensesTotal: number;
  deductionsApplied: number;
  deductionsCarryOver: number;
  netPay: number;
}

