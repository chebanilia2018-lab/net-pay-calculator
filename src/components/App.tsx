import { useMemo, useState } from "react";
import { calculateNetPay } from "../calculateNetPay";
import type { Load, LoadPayType, NetPayInput } from "../types";

type Category = "load" | "accessorial" | "bonus" | "deduction" | "expense";

interface DraftItem {
  id: string;
  category: Category;
  name: string;
  amount: string;
  payType: LoadPayType;
  brokerRate: string;
  percent: string;
  miles: string;
  ratePerMile: string;
  status: "active" | "cancelled";
  tonu: string;
  reimbursable: boolean;
}

const LABELS: Record<Category, string> = {
  load: "Load — перевозка",
  accessorial: "Accessorial — доплата",
  bonus: "Bonus — премия",
  deduction: "Deduction — удержание",
  expense: "Expense — расход",
};

const createItem = (category: Category): DraftItem => ({
  id: `${Date.now()}-${Math.random()}`,
  category,
  name: "",
  amount: "",
  payType: "flat",
  brokerRate: "",
  percent: "",
  miles: "",
  ratePerMile: "",
  status: "active",
  tonu: "",
  reimbursable: true,
});

function validateNum(value: string, required = true): { num: number; err: string } {
  if (!value.trim()) {
    return required ? { num: 0, err: "Обязательное поле" } : { num: 0, err: "" };
  }
  const num = Number(value);
  if (!Number.isFinite(num)) return { num: 0, err: "Введите корректное число" };
  if (num < 0) return { num: 0, err: "Не может быть отрицательным" };
  return { num, err: "" };
}

const usd = (v: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(v);

const errStyle = { color: "#dc2626", fontSize: 12, marginTop: 4 };

export function App() {
  const [feePercent, setFeePercent] = useState("12");
  const [items, setItems] = useState<DraftItem[]>([createItem("load")]);

  const addItem = (cat: Category) => setItems((p) => [...p, createItem(cat)]);
  const removeItem = (id: string) => setItems((p) => p.filter((x) => x.id !== id));
  const updateItem = (id: string, patch: Partial<DraftItem>) =>
    setItems((p) => p.map((x) => (x.id === id ? { ...x, ...patch } : x)));

  const { result, feeError, itemErrors } = useMemo(() => {
    const errors: Record<string, Record<string, string>> = {};
    let hasErrors = false;

    const feeCheck = validateNum(feePercent, true);
    let fErr = feeCheck.err;
    if (!fErr && (feeCheck.num < 0 || feeCheck.num > 100)) {
      fErr = "От 0 до 100%";
    }
    if (fErr) hasErrors = true;

    const loads: Load[] = [];
    const accessorials: { name: string; amount: number }[] = [];
    const bonuses: { name: string; amount: number }[] = [];
    const deductions: { name: string; amount: number }[] = [];
    const expenses: { name: string; amount: number; reimbursable: boolean }[] = [];

    for (const item of items) {
      const e: Record<string, string> = {};
      if (!item.name.trim()) e.name = "Введите название";

      if (item.category === "load") {
        if (item.status === "cancelled") {
          const tonu = validateNum(item.tonu, false);
          if (tonu.err) e.tonu = tonu.err;
          if (Object.keys(e).length === 0) {
            loads.push({ name: item.name.trim(), status: "cancelled", payType: "flat", amount: 0, tonu: tonu.num });
          }
        } else if (item.payType === "flat") {
          const amt = validateNum(item.amount, true);
          if (amt.err) e.amount = amt.err;
          if (Object.keys(e).length === 0) {
            loads.push({ name: item.name.trim(), status: "active", payType: "flat", amount: amt.num });
          }
        } else if (item.payType === "percent") {
          const br = validateNum(item.brokerRate, true);
          const pr = validateNum(item.percent, true);
          if (br.err) e.brokerRate = br.err;
          if (pr.err) e.percent = pr.err;
          if (!pr.err && pr.num > 100) e.percent = "Не больше 100%";
          if (Object.keys(e).length === 0) {
            loads.push({ name: item.name.trim(), status: "active", payType: "percent", brokerRate: br.num, percent: pr.num });
          }
        } else {
          const mi = validateNum(item.miles, true);
          const rpm = validateNum(item.ratePerMile, true);
          if (mi.err) e.miles = mi.err;
          if (rpm.err) e.ratePerMile = rpm.err;
          if (Object.keys(e).length === 0) {
            loads.push({ name: item.name.trim(), status: "active", payType: "perMile", miles: mi.num, ratePerMile: rpm.num });
          }
        }
      } else {
        const amt = validateNum(item.amount, true);
        if (amt.err) e.amount = amt.err;
        if (Object.keys(e).length === 0) {
          const base = { name: item.name.trim(), amount: amt.num };
          if (item.category === "accessorial") accessorials.push(base);
          if (item.category === "bonus") bonuses.push(base);
          if (item.category === "deduction") deductions.push(base);
          if (item.category === "expense") expenses.push({ ...base, reimbursable: item.reimbursable });
        }
      }

      if (Object.keys(e).length > 0) {
        errors[item.id] = e;
        hasErrors = true;
      }
    }

    if (hasErrors) {
      return { result: null, feeError: fErr, itemErrors: errors };
    }

    const input: NetPayInput = {
      feePercent: feeCheck.num,
      loads,
      accessorials,
      bonuses,
      deductions,
      expenses,
    };

       return {
      result: calculateNetPay(input),
      feeError: "",
      itemErrors: {} as Record<string, Record<string, string>>,
    };

  }, [feePercent, items]);
  return (
    <div style={{ maxWidth: 960, margin: "0 auto", padding: 24, fontFamily: "Arial, sans-serif" }}>
      <h1>Калькулятор Net Pay</h1>

      <section style={{ marginBottom: 20, padding: 16, border: "1px solid #ddd", borderRadius: 8 }}>
        <label style={{ display: "block", fontWeight: 600, marginBottom: 6 }}>
          Комиссия компании (feePercent, %)
        </label>
        <input
          type="number"
          step="0.01"
          value={feePercent}
          onChange={(e) => setFeePercent(e.target.value)}
          style={{ padding: 8, width: 200 }}
        />
        {feeError && <div style={errStyle}>{feeError}</div>}
      </section>

      <section style={{ marginBottom: 20, padding: 16, border: "1px solid #ddd", borderRadius: 8 }}>
        <h2>Позиции</h2>
        {items.map((item) => {
          const e = itemErrors[item.id] ?? {};
          return (
            <div key={item.id} style={{ border: "1px solid #e5e7eb", padding: 12, borderRadius: 8, marginBottom: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                <strong>{LABELS[item.category]}</strong>
                <button type="button" onClick={() => removeItem(item.id)}>Удалить</button>
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "flex-start" }}>
                <div>
                  <input
                    placeholder="Название"
                    value={item.name}
                    onChange={(ev) => updateItem(item.id, { name: ev.target.value })}
                    style={{ padding: 8 }}
                  />
                  {e.name && <div style={errStyle}>{e.name}</div>}
                </div>

                {item.category === "load" && (
                  <>
                    <select
                      value={item.status}
                      onChange={(ev) => updateItem(item.id, { status: ev.target.value as "active" | "cancelled" })}
                      style={{ padding: 8 }}
                    >
                      <option value="active">active</option>
                      <option value="cancelled">cancelled</option>
                    </select>

                    {item.status === "cancelled" ? (
                      <div>
                        <input
                          type="number"
                          step="0.01"
                          placeholder="TONU ($)"
                          value={item.tonu}
                          onChange={(ev) => updateItem(item.id, { tonu: ev.target.value })}
                          style={{ padding: 8 }}
                        />
                        {e.tonu && <div style={errStyle}>{e.tonu}</div>}
                      </div>
                    ) : (
                      <>
                        <select
                          value={item.payType}
                          onChange={(ev) => updateItem(item.id, { payType: ev.target.value as LoadPayType })}
                          style={{ padding: 8 }}
                        >
                          <option value="flat">flat</option>
                          <option value="percent">percent</option>
                          <option value="perMile">perMile</option>
                        </select>

                        {item.payType === "flat" && (
                          <div>
                            <input
                              type="number"
                              step="0.01"
                              placeholder="Сумма ($)"
                              value={item.amount}
                              onChange={(ev) => updateItem(item.id, { amount: ev.target.value })}
                              style={{ padding: 8 }}
                            />
                            {e.amount && <div style={errStyle}>{e.amount}</div>}
                          </div>
                        )}

                        {item.payType === "percent" && (
                          <>
                            <div>
                              <input
                                type="number"
                                step="0.01"
                                placeholder="Ставка брокера ($)"
                                value={item.brokerRate}
                                onChange={(ev) => updateItem(item.id, { brokerRate: ev.target.value })}
                                style={{ padding: 8 }}
                              />
                              {e.brokerRate && <div style={errStyle}>{e.brokerRate}</div>}
                            </div>
                            <div>
                              <input
                                type="number"
                                step="0.01"
                                placeholder="Процент (%)"
                                value={item.percent}
                                onChange={(ev) => updateItem(item.id, { percent: ev.target.value })}
                                style={{ padding: 8 }}
                              />
                              {e.percent && <div style={errStyle}>{e.percent}</div>}
                            </div>
                          </>
                        )}

                        {item.payType === "perMile" && (
                          <>
                            <div>
                              <input
                                type="number"
                                step="0.1"
                                placeholder="Мили"
                                value={item.miles}
                                onChange={(ev) => updateItem(item.id, { miles: ev.target.value })}
                                style={{ padding: 8 }}
                              />
                              {e.miles && <div style={errStyle}>{e.miles}</div>}
                            </div>
                            <div>
                              <input
                                type="number"
                                step="0.01"
                                placeholder="Ставка за милю ($)"
                                value={item.ratePerMile}
                                onChange={(ev) => updateItem(item.id, { ratePerMile: ev.target.value })}
                                style={{ padding: 8 }}
                              />
                              {e.ratePerMile && <div style={errStyle}>{e.ratePerMile}</div>}
                            </div>
                          </>
                        )}
                      </>
                    )}
                  </>
                )}

                {item.category !== "load" && (
                  <div>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="Сумма ($)"
                      value={item.amount}
                      onChange={(ev) => updateItem(item.id, { amount: ev.target.value })}
                      style={{ padding: 8 }}
                    />
                    {e.amount && <div style={errStyle}>{e.amount}</div>}
                  </div>
                )}

                {item.category === "expense" && (
                  <label style={{ display: "flex", alignItems: "center", gap: 6, paddingTop: 8 }}>
                    <input
                      type="checkbox"
                      checked={item.reimbursable}
                      onChange={(ev) => updateItem(item.id, { reimbursable: ev.target.checked })}
                    />
                    reimbursable
                  </label>
                )}
              </div>
            </div>
          );
        })}

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {(["load", "accessorial", "bonus", "deduction", "expense"] as Category[]).map((cat) => (
            <button key={cat} type="button" onClick={() => addItem(cat)} style={{ padding: "8px 12px" }}>
              + {cat}
            </button>
          ))}
        </div>
      </section>

      <section style={{ padding: 16, border: "1px solid #ddd", borderRadius: 8 }}>
        <h2>Итоговый расчёт</h2>
        {!result ? (
          <div style={{ color: "#64748b" }}>Исправьте ошибки в полях выше для расчёта.</div>
        ) : (
          <div style={{ display: "grid", gap: 8 }}>
            <div>loadsTotal: <strong>{usd(result.loadsTotal)}</strong></div>
            <div>fee: <strong>−{usd(result.fee)}</strong></div>
            <div>accessorialsTotal: <strong>+{usd(result.accessorialsTotal)}</strong></div>
            <div>bonusesTotal: <strong>+{usd(result.bonusesTotal)}</strong></div>
            <div>deductionsTotal: <strong>{usd(result.deductionsTotal)}</strong></div>
            <div>deductionsApplied: <strong>−{usd(result.deductionsApplied)}</strong></div>
            <div>deductionsCarryOver: <strong>{usd(result.deductionsCarryOver)}</strong></div>
            <div>reimbursableExpensesTotal: <strong>+{usd(result.reimbursableExpensesTotal)}</strong></div>
                        <div
              style={{
                marginTop: 8,
                padding: "12px 16px",
                borderRadius: 8,
                fontSize: 20,
                fontWeight: 700,
                backgroundColor: result.netPay < 0 ? "#fef2f2" : "#ecfdf5",
                border: `1px solid ${result.netPay < 0 ? "#fecaca" : "#a7f3d0"}`,
                color: result.netPay < 0 ? "#dc2626" : "#059669",
              }}
            >
              Net Pay: {usd(result.netPay)}
            </div>

          </div>
        )}
      </section>
    </div>
  );
}

export default App;


