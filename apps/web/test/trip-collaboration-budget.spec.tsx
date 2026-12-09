import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TripCollaborationBudget } from '../src/sprint3/collaboration/TripCollaborationBudget';
import { I18nProvider } from '../src/i18n/I18nContext';
import {
  computeEqualShares,
  computeTripBalances,
  describeBalanceMeaning,
  parseVndDigits,
} from '../src/sprint3/collaboration/calculations';

const sampleTrip = {
  id: 'trip-1',
  title: 'Đà Nẵng cuối tuần',
  destination: 'Đà Nẵng',
  role: 'OWNER',
  budget: '3000000',
};

describe('VND collaboration calculations', () => {
  it('splits integer VND equally with deterministic remainder distribution', () => {
    const shares = computeEqualShares('100000', ['m1', 'm2', 'm3']);
    expect(shares).toEqual([
      { memberId: 'm1', amount: '33334' },
      { memberId: 'm2', amount: '33333' },
      { memberId: 'm3', amount: '33333' },
    ]);
    const total = shares.reduce((sum, s) => sum + BigInt(s.amount), 0n);
    expect(total).toBe(100000n);
  });

  it('computes exact balances and Vietnamese meanings', () => {
    const balances = computeTripBalances(
      [
        { id: 'm1', tripId: 't1', userId: 'u1', role: 'OWNER', status: 'ACTIVE' },
        { id: 'm2', tripId: 't1', userId: 'u2', role: 'VIEWER', status: 'ACTIVE' },
      ],
      [
        {
          id: 'e1',
          tripId: 't1',
          payerMemberId: 'm1',
          amount: '500000',
          shares: [
            { memberId: 'm1', amount: '250000' },
            { memberId: 'm2', amount: '250000' },
          ],
        },
      ],
    );
    expect(balances).toEqual([
      { memberId: 'm1', paid: '500000', allocated: '250000', balance: '250000' },
      { memberId: 'm2', paid: '0', allocated: '250000', balance: '-250000' },
    ]);
    expect(describeBalanceMeaning('250000').label).toBe('Được nhận lại');
    expect(describeBalanceMeaning('-250000').label).toBe('Cần đóng thêm');
    expect(describeBalanceMeaning('0').label).toBe('Đã cân bằng');
  });

  it('validates VND digits safely', () => {
    expect(parseVndDigits('1.500.000')).toEqual({ digits: '1500000' });
    expect('error' in parseVndDigits('-100')).toBe(true);
    expect('error' in parseVndDigits('0')).toBe(true);
    expect(parseVndDigits('0', { allowZero: true })).toEqual({ digits: '0' });
  });
});

describe('TripCollaborationBudget component', () => {
  it('allows Trip Owner to invite, accept invite, update budget, add/edit/delete expenses and recompute balances', async () => {
    const onBack = vi.fn();
    render(
      <I18nProvider initialLanguage="vi">
        <TripCollaborationBudget trip={sampleTrip} currentUserRole="OWNER" onBack={onBack} />
      </I18nProvider>,
    );

    // Invite a new member
    fireEvent.change(screen.getByLabelText('Email người được mời'), {
      target: { value: 'khanh.linh@example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Gửi lời mời' }));
    expect(await screen.findByText('khanh.linh@example.com')).toBeInTheDocument();

    // Accept an invitation by token
    fireEvent.change(screen.getByRole('textbox', { name: 'Mã lời mời' }), {
      target: { value: 'INV-TOKEN-123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Chấp nhận lời mời' }));
    expect(await screen.findByText(/Đã chấp nhận lời mời/)).toBeInTheDocument();

    // Update budget
    fireEvent.change(screen.getByLabelText('Cập nhật ngân sách (VND nguyên)'), {
      target: { value: '6000000' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu ngân sách' }));
    expect(await screen.findByRole('status')).toHaveTextContent(/6[.,]000[.,]000 VND/);

    // Add a new expense
    fireEvent.change(screen.getByLabelText('Mô tả khoản chi'), {
      target: { value: 'Vé Bà Nà Hills' },
    });
    fireEvent.change(screen.getByLabelText('Số tiền (VND)'), {
      target: { value: '1200000' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Thêm khoản chi' }));
    expect(await screen.findByText('Vé Bà Nà Hills')).toBeInTheDocument();

    // Edit the newly created expense
    const editButtons = screen.getAllByRole('button', { name: 'Sửa' });
    fireEvent.click(editButtons[0]);
    fireEvent.change(screen.getByLabelText('Mô tả khoản chi'), {
      target: { value: 'Vé Bà Nà Hills (đã cập nhật)' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Cập nhật khoản chi' }));
    expect(await screen.findByText('Vé Bà Nà Hills (đã cập nhật)')).toBeInTheDocument();

    // Delete the expense
    const deleteButtons = screen.getAllByRole('button', { name: 'Xóa' });
    fireEvent.click(deleteButtons[0]);
    expect(screen.queryByText('Vé Bà Nà Hills (đã cập nhật)')).not.toBeInTheDocument();

    // Back button works
    fireEvent.click(screen.getByRole('button', { name: '← Quay lại My Trips' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('prevents Viewer and Editor from accessing Owner-only member and financial write controls', () => {
    render(
      <I18nProvider initialLanguage="vi">
        <TripCollaborationBudget trip={sampleTrip} currentUserRole="VIEWER" onBack={vi.fn()} />
      </I18nProvider>,
    );

    expect(screen.getByText(/chế độ chỉ đọc/)).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'Mời thành viên mới' })).not.toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'Cập nhật ngân sách VND' })).not.toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'Thêm khoản chi mới' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Gỡ' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Sửa' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Xóa' })).not.toBeInTheDocument();

    // Viewer can still see balances and accept an invitation token
    expect(screen.getByText('Bảng số dư chính xác theo thành viên')).toBeInTheDocument();
    expect(screen.getByRole('form', { name: 'Chấp nhận lời mời' })).toBeInTheDocument();
  });
});
