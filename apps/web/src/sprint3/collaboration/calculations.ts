import type { Expense, ExpenseShare, TripBalance, TripMember } from '../types';
import type { Language } from '../../i18n/useI18n';
import { tx } from '../../i18n/sprint3Translations';

export function canManageTripFinancesAndMembers(role?: string | null): boolean {
  return role === 'OWNER';
}

export function formatMemberRole(role: string, language: Language = 'vi'): string {
  if (role === 'OWNER') return tx(language, 'Trip Owner', 'Chủ chuyến đi (Owner)');
  if (role === 'EDITOR') return tx(language, 'Editor', 'Biên tập viên (Editor)');
  if (role === 'VIEWER') return tx(language, 'Viewer', 'Người xem (Viewer)');
  return tx(language, 'Non-member', 'Không phải thành viên');
}

export function parseVndDigits(
  raw: string,
  options: { allowZero?: boolean; language?: Language } = {},
): { digits: string } | { error: string } {
  const language = options.language ?? 'vi';
  const cleaned = raw.trim().replace(/[.,_\s]/g, '');
  if (!cleaned) {
    return {
      error: tx(language, 'Please enter a VND amount.', 'Vui lòng nhập số tiền VND.'),
    };
  }
  if (!/^\d+$/.test(cleaned)) {
    return {
      error: tx(
        language,
        'VND amount must be a non-negative whole number.',
        'Số tiền VND phải là số nguyên không âm.',
      ),
    };
  }
  const normalized = cleaned.replace(/^0+(?=\d)/, '');
  if (!options.allowZero && BigInt(normalized) <= 0n) {
    return {
      error: tx(language, 'Amount must be greater than 0 VND.', 'Số tiền phải lớn hơn 0 VND.'),
    };
  }
  return { digits: normalized };
}

export function computeEqualShares(
  amountDigits: string,
  participantMemberIds: string[],
): ExpenseShare[] {
  const unique = Array.from(new Set(participantMemberIds));
  if (unique.length === 0) return [];
  const total = BigInt(amountDigits);
  const count = BigInt(unique.length);
  const base = total / count;
  const remainder = total % count;
  return unique.map((memberId, index) => ({
    memberId,
    amount: (base + (BigInt(index) < remainder ? 1n : 0n)).toString(),
  }));
}

export function computeTripBalances(members: TripMember[], expenses: Expense[]): TripBalance[] {
  const paidMap = new Map<string, bigint>();
  const allocMap = new Map<string, bigint>();
  const memberIds = new Set<string>(members.map((m) => m.id));

  for (const expense of expenses) {
    memberIds.add(expense.payerMemberId);
    paidMap.set(
      expense.payerMemberId,
      (paidMap.get(expense.payerMemberId) ?? 0n) + BigInt(expense.amount),
    );
    for (const share of expense.shares) {
      memberIds.add(share.memberId);
      allocMap.set(share.memberId, (allocMap.get(share.memberId) ?? 0n) + BigInt(share.amount));
    }
  }

  return Array.from(memberIds).map((memberId) => {
    const paid = paidMap.get(memberId) ?? 0n;
    const allocated = allocMap.get(memberId) ?? 0n;
    const balance = paid - allocated;
    return {
      memberId,
      paid: paid.toString(),
      allocated: allocated.toString(),
      balance: balance.toString(),
    };
  });
}

export function sumExpenseAmounts(expenses: Expense[]): string {
  return expenses.reduce((sum, item) => sum + BigInt(item.amount), 0n).toString();
}

export function describeBalanceMeaning(
  balanceDigits: string,
  language: Language = 'vi',
): {
  label: string;
  tone: 'positive' | 'negative' | 'settled';
} {
  const value = BigInt(balanceDigits);
  if (value > 0n) {
    return { label: tx(language, 'Owed back', 'Được nhận lại'), tone: 'positive' };
  }
  if (value < 0n) {
    return { label: tx(language, 'Owes', 'Cần đóng thêm'), tone: 'negative' };
  }
  return { label: tx(language, 'Settled', 'Đã cân bằng'), tone: 'settled' };
}
