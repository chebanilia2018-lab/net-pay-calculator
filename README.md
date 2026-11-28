# Калькулятор Net Pay (TMS Settlement)

Функция расчёта итоговой выплаты перевозчику (Net Pay) на TypeScript, набор модульных тестов на Vitest и интерактивная форма на React.

## Установка и запуск

```bash
npm install
npm test
npm run dev
```

Для проверки сборки и типов TypeScript:
```bash
npm run build
```

## Пример вызова функции

```ts
import { calculateNetPay } from "./src/calculateNetPay";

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

console.log(result);
// {
//   loadsTotal: 4325.5,
//   fee: 519.06,
//   accessorialsTotal: 150,
//   bonusesTotal: 100,
//   deductionsTotal: 200,
//   reimbursableExpensesTotal: 84.35,
//   deductionsApplied: 200,
//   deductionsCarryOver: 0,
//   netPay: 3940.79
// }
```

## Принятые решения и предположения

1. **Работа с деньгами (целые центы):** Все денежные значения переводятся в целые центы (`Math.round(amount * 100)`) до начала расчётов и делятся на `100` при возврате. Это исключает ошибки двоичной арифметики с плавающей точкой (`0.1 + 0.2 !== 0.3`).
2. **Правило округления:** Используется стандартное математическое округление до ближайшего цента (`Math.round`) на каждом промежуточном денежном шаге (`fee`, начисления по `percent` и `perMile`, лимит удержаний `25%`). Это гарантирует, что сумма строк разбивки строго совпадает с итоговым `netPay` до цента.
3. **Обработка ошибок:** При некорректных входных данных (отрицательные суммы, `NaN`, `Infinity`, `feePercent` вне диапазона `0–100`) чистая функция `calculateNetPay` выбрасывает `Error` с указанием конкретного поля. Пустые массивы позиций считаются валидным вводом и возвращают нулевые значения.
4. **Отменённые рейсы и TONU:** Рейс со статусом `cancelled` не учитывается в `loadsTotal` и не облагается комиссией `fee`. Если у отменённого рейса указана сумма `tonu > 0`, она добавляется в `accessorialsTotal`.
5. **База для лимита удержаний:** Максимум 25% удерживается от положительной базы заработка (`loadsTotal - fee + accessorialsTotal + bonusesTotal`). Возмещаемые расходы (`reimbursable: true`) в эту базу не входят, так как являются компенсацией затрат водителя.
