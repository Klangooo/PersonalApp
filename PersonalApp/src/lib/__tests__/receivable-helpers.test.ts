import { describe, expect, it } from "vitest";
import { IncomeType } from "../income-helpers";
import {
  buildReceivableIncomePayload,
  buildReceivableInstallments,
  calculateReceivableAgreementSummary,
  getDefaultReceivablePaymentDateInputValue,
  getReceivableInstallmentStatus,
  groupInstallmentsByAgreement,
  isReceivableInstallmentConfirmed,
  normalizeReceivablePaymentDate,
  RECEIVABLE_INCOME_SOURCE,
  type ReceivableInstallment,
} from "../receivable-helpers";

describe("buildReceivableInstallments", () => {
  it("builds N installments from first due date", () => {
    const installments = buildReceivableInstallments({
      agreementId: "agr-1",
      firstDueDate: "2026-08-10",
      totalAmount: 1200,
      totalInstallments: 6,
    });

    expect(installments).toHaveLength(6);
    expect(installments[0]).toEqual({
      agreementId: "agr-1",
      installmentNumber: 1,
      totalInstallments: 6,
      amount: 200,
      dueDate: "2026-08-10",
    });
    expect(installments[5].dueDate).toBe("2027-01-10");
  });

  it("applies deterministic rounding preserving agreement total", () => {
    const installments = buildReceivableInstallments({
      agreementId: "agr-2",
      firstDueDate: "2026-01-31",
      totalAmount: 100,
      totalInstallments: 3,
    });

    expect(installments.map((item) => item.amount)).toEqual([33.34, 33.33, 33.33]);
    expect(installments.reduce((sum, item) => sum + item.amount, 0)).toBe(100);
  });

  it("clamps day when next month has fewer days", () => {
    const installments = buildReceivableInstallments({
      agreementId: "agr-3",
      firstDueDate: "2026-01-31",
      totalAmount: 300,
      totalInstallments: 3,
    });

    expect(installments.map((item) => item.dueDate)).toEqual([
      "2026-01-31",
      "2026-02-28",
      "2026-03-31",
    ]);
  });
});

describe("getReceivableInstallmentStatus", () => {
  const baseInstallment: ReceivableInstallment = {
    agreementId: "agr-status",
    installmentNumber: 1,
    totalInstallments: 2,
    amount: 100,
    dueDate: "2026-09-10",
  };

  it("returns pending for open future installments", () => {
    expect(getReceivableInstallmentStatus(baseInstallment, "2026-09-01")).toBe("pending");
  });

  it("returns overdue when due date passed and installment was not received", () => {
    expect(getReceivableInstallmentStatus(baseInstallment, "2026-09-11")).toBe("overdue");
  });

  it("returns received when real receive date exists", () => {
    expect(
      getReceivableInstallmentStatus(
        {
          ...baseInstallment,
          receivedDate: "2026-10-01",
        },
        "2026-09-11"
      )
    ).toBe("received");
  });
});

describe("calculateReceivableAgreementSummary", () => {
  it("consolidates pending and received totals with remaining and overdue counts", () => {
    const installments: ReceivableInstallment[] = [
      {
        agreementId: "agr-1",
        installmentNumber: 1,
        totalInstallments: 4,
        amount: 100,
        dueDate: "2026-08-10",
        receivedDate: "2026-08-11",
      },
      {
        agreementId: "agr-1",
        installmentNumber: 2,
        totalInstallments: 4,
        amount: 100,
        dueDate: "2026-09-10",
      },
      {
        agreementId: "agr-1",
        installmentNumber: 3,
        totalInstallments: 4,
        amount: 100,
        dueDate: "2026-10-10",
      },
      {
        agreementId: "agr-1",
        installmentNumber: 4,
        totalInstallments: 4,
        amount: 100,
        dueDate: "2026-11-10",
        receivedDate: "2026-11-09",
      },
    ];

    expect(calculateReceivableAgreementSummary(installments, "2026-10-01")).toEqual({
      pendingAmount: 200,
      receivedAmount: 200,
      remainingInstallments: 2,
      overdueCount: 1,
    });
  });
});

describe("groupInstallmentsByAgreement", () => {
  it("groups installments by agreement id", () => {
    const installments: ReceivableInstallment[] = [
      {
        agreementId: "agr-a",
        installmentNumber: 1,
        totalInstallments: 2,
        amount: 50,
        dueDate: "2026-08-01",
      },
      {
        agreementId: "agr-b",
        installmentNumber: 1,
        totalInstallments: 1,
        amount: 75,
        dueDate: "2026-08-05",
      },
      {
        agreementId: "agr-a",
        installmentNumber: 2,
        totalInstallments: 2,
        amount: 50,
        dueDate: "2026-09-01",
      },
    ];

    const grouped = groupInstallmentsByAgreement(installments);

    expect(grouped.get("agr-a")?.map((item) => item.installmentNumber)).toEqual([1, 2]);
    expect(grouped.get("agr-b")?.map((item) => item.installmentNumber)).toEqual([1]);
  });
});

describe("buildReceivableIncomePayload", () => {
  it("builds income payload using real receive date and receivable source marker", () => {
    const payload = buildReceivableIncomePayload({
      agreementName: "Empréstimo João",
      debtorName: "João",
      installmentNumber: 2,
      totalInstallments: 6,
      amount: 200,
      receivedDate: "2026-09-15",
    });

    expect(payload.cr6ca_income_date).toBe("2026-09-15T00:00:00Z");
    expect(payload.cr6ca_income_type).toBe(IncomeType.Outro);
    expect(payload.cr6ca_source).toBe(RECEIVABLE_INCOME_SOURCE);
    expect(payload.cr6ca_name).toBe("Empréstimo João • Parcela 2/6");
    expect(payload.cr6ca_notes).toContain("2026-09");
  });

  it("preserves datetime receive input when time is already provided", () => {
    const payload = buildReceivableIncomePayload({
      agreementName: "Projeto ABC",
      debtorName: "Cliente X",
      installmentNumber: 1,
      totalInstallments: 1,
      amount: 150.5,
      receivedDate: "2026-09-20T15:20:30Z",
    });

    expect(payload.cr6ca_income_date).toBe("2026-09-20T15:20:30Z");
  });
});

describe("receivable payment confirmation helpers", () => {
  it("detects confirmation from received date or linked income id", () => {
    expect(isReceivableInstallmentConfirmed({ receivedDate: "2026-09-15T00:00:00Z" })).toBe(
      true
    );
    expect(isReceivableInstallmentConfirmed({ incomeId: "inc-1" })).toBe(true);
    expect(isReceivableInstallmentConfirmed({})).toBe(false);
  });

  it("normalizes date-only payment input to start of day in UTC", () => {
    expect(normalizeReceivablePaymentDate("2026-10-02", "date")).toBe(
      "2026-10-02T00:00:00Z"
    );
  });

  it("keeps timezone-aware datetime payment input as provided", () => {
    expect(normalizeReceivablePaymentDate("2026-10-02T15:45:00Z", "datetime-local")).toBe(
      "2026-10-02T15:45:00Z"
    );
  });

  it("returns local input values for date and datetime defaults", () => {
    const now = new Date(2026, 10, 5, 9, 8, 7);

    expect(getDefaultReceivablePaymentDateInputValue("date", now)).toBe("2026-11-05");
    expect(getDefaultReceivablePaymentDateInputValue("datetime-local", now)).toBe(
      "2026-11-05T09:08"
    );
  });
});
