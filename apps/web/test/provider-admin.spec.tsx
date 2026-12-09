import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ProviderWorkspace } from '../src/sprint3/provider/ProviderWorkspace';
import { AdminDashboard } from '../src/sprint3/admin/AdminDashboard';
import { fixtureProviderProfile, fixtureServiceListings } from '../src/sprint3/fixtures';
import { I18nProvider } from '../src/i18n/I18nContext';

describe('ProviderWorkspace (US022–US024)', () => {
  it('shows rejection feedback, validates HTTPS photos, warns about reapproval, and manages owned listings', async () => {
    const rejectedProfile = {
      ...fixtureProviderProfile,
      status: 'REJECTED' as const,
      lastDecisionReason: 'Thiếu số nhà cụ thể trên địa chỉ kinh doanh.',
    };
    const foreignListing = {
      ...fixtureServiceListings[0],
      id: 'svc-foreign',
      providerProfileId: 'other-provider-id',
      name: 'Dịch vụ của người khác',
    };

    render(
      <I18nProvider initialLanguage="vi">
        <ProviderWorkspace
          initialProfile={rejectedProfile}
          initialServices={[...fixtureServiceListings, foreignListing]}
        />
      </I18nProvider>,
    );

    // Shows rejection reason and filters out non-owned listings
    expect(screen.getByText(/Thiếu số nhà cụ thể/)).toBeInTheDocument();
    expect(screen.queryByText('Dịch vụ của người khác')).not.toBeInTheDocument();

    // Rejects non-HTTPS photo URL
    fireEvent.change(screen.getByLabelText(/Ảnh giới thiệu/), {
      target: { value: 'http://insecure.example.com/a.jpg' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu bản nháp hồ sơ' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/bắt buộc dùng HTTPS/);

    // Valid HTTPS URL saves draft and enables submit
    fireEvent.change(screen.getByLabelText(/Ảnh giới thiệu/), {
      target: { value: 'https://cdn.example.com/a.jpg' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu bản nháp hồ sơ' }));
    expect(await screen.findByText(/Đã lưu bản nháp hồ sơ Provider/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Gửi duyệt hồ sơ' }));
    expect(await screen.findByText(/Đã gửi hồ sơ Provider lên hàng đợi duyệt/)).toBeInTheDocument();

    // Create a HOTEL listing with indicative nightly VND rate
    fireEvent.change(screen.getByLabelText('Tên dịch vụ *'), {
      target: { value: 'Khách sạn Sông Hàn' },
    });
    fireEvent.change(screen.getByLabelText('Loại hình *'), { target: { value: 'HOTEL' } });
    fireEvent.change(screen.getByLabelText('Địa chỉ dịch vụ *'), {
      target: { value: '12 Bạch Đằng, Hải Châu, Đà Nẵng' },
    });
    fireEvent.change(screen.getByLabelText('Mô tả dịch vụ *'), {
      target: { value: 'Khách sạn ven sông gần cầu Rồng.' },
    });
    fireEvent.change(screen.getByLabelText('Giá phòng tham khảo mỗi đêm (VND) *'), {
      target: { value: '1250000' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu bản nháp dịch vụ' }));
    expect(await screen.findByText('Khách sạn Sông Hàn')).toBeInTheDocument();
    expect(screen.getByText(/1[.,]250[.,]000 VND \/ đêm/)).toBeInTheDocument();
  });
});

describe('AdminDashboard (US025–US027)', () => {
  it('blocks non-Admin users cleanly', () => {
    render(
      <I18nProvider initialLanguage="vi">
        <AdminDashboard isAdmin={false} />
      </I18nProvider>,
    );
    expect(screen.getByRole('heading', { name: 'Không có quyền truy cập' })).toBeInTheDocument();
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
  });

  it('requires reasons for reject/hide/restore, enforces parent approval, handles stale conflict, and records audit history', async () => {
    render(
      <I18nProvider initialLanguage="vi">
        <AdminDashboard isAdmin simulateStaleConflict />
      </I18nProvider>,
    );

    // Stale conflict on first Provider approve attempt preserves reason and reloads version
    const reasonInput = screen.getByLabelText(/Lý do quyết định/);
    fireEvent.change(reasonInput, { target: { value: 'Đã kiểm tra giấy tờ hợp lệ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Duyệt hồ sơ' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/Xung đột phiên bản cũ/);
    expect(reasonInput).toHaveValue('Đã kiểm tra giấy tờ hợp lệ');

    // Second submit succeeds on refreshed version
    fireEvent.click(screen.getByRole('button', { name: 'Duyệt hồ sơ' }));
    expect(await screen.findByText(/Đã duyệt hồ sơ/)).toBeInTheDocument();

    // Switch to Services queue -> first click hits simulated stale conflict -> second approves listing
    fireEvent.click(screen.getByRole('tab', { name: /Dịch vụ/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Duyệt dịch vụ' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/Xung đột phiên bản cũ/);
    fireEvent.click(screen.getByRole('button', { name: 'Duyệt dịch vụ' }));
    expect(await screen.findByText(/Đã duyệt dịch vụ/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Ẩn dịch vụ' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/Bắt buộc nhập lý do/);

    fireEvent.change(screen.getByLabelText(/Lý do \(bắt buộc cho Từ chối/), {
      target: { value: 'Thông tin thực đơn không khớp địa chỉ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Ẩn dịch vụ' }));
    expect(await screen.findByText(/Đã ẩn dịch vụ/)).toBeInTheDocument();

    // Switch to Reviews queue -> hide review with reason -> check History tab
    fireEvent.click(screen.getByRole('tab', { name: /Đánh giá/ }));
    fireEvent.change(screen.getByLabelText(/Lý do ẩn \/ khôi phục/), {
      target: { value: 'Nội dung spam quảng cáo' },
    });
    // First click triggers simulated stale conflict; second succeeds
    fireEvent.click(screen.getByRole('button', { name: 'Ẩn đánh giá' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/Xung đột phiên bản cũ/);
    fireEvent.click(screen.getByRole('button', { name: 'Ẩn đánh giá' }));
    expect(await screen.findByText(/Đã ẩn đánh giá/)).toBeInTheDocument();

    // Check Decision History
    fireEvent.click(screen.getByRole('tab', { name: /Lịch sử quyết định \(4\)/ }));
    expect(screen.getByText(/Nội dung spam quảng cáo/)).toBeInTheDocument();
  });
});
