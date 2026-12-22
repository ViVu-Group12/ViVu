import type { Language } from '../i18n/useI18n';
import type { ClaimPolarity } from '../sprint3/types';

export type BiText = { en: string; vi: string };

export function t(language: Language, entry: BiText): string {
  return language === 'vi' ? entry.vi : entry.en;
}

export function tx(language: Language, en: string, vi: string): string {
  return language === 'vi' ? vi : en;
}

export function translatePolarity(polarity: ClaimPolarity, language: Language): string {
  if (polarity === 'POSITIVE') return tx(language, 'Positive', 'Tích cực');
  if (polarity === 'NEGATIVE') return tx(language, 'Watch out', 'Cần lưu ý');
  return tx(language, 'Mixed', 'Đa chiều');
}

export const reviewTranslations = {
  heading: { en: 'Public Reviews & Summary', vi: 'Đánh giá công khai & Tóm tắt' },
  noPublicReviewsCount: {
    en: 'No public reviews yet (0 reviews)',
    vi: 'Chưa có đánh giá công khai (0 đánh giá)',
  },
  closeForm: { en: 'Close form', vi: 'Đóng biểu mẫu' },
  writeReview: { en: '+ Write a review (optional)', vi: '+ Viết đánh giá (tùy chọn)' },
  optionalNotice: {
    en: 'Writing a review is completely optional — you do not need to leave a review or attach a receipt to explore or plan trips.',
    vi: 'Việc gửi đánh giá là hoàn toàn tùy chọn — bạn không cần đánh giá hay đính kèm hóa đơn để tiếp tục khám phá và lập lịch trình.',
  },
  formAria: { en: 'Submit optional review', vi: 'Gửi đánh giá tùy chọn' },
  ratingLabel: { en: 'Rating (1–5 stars)', vi: 'Mức đánh giá (1–5 sao)' },
  starsUnit: { en: 'stars', vi: 'sao' },
  contentLabel: { en: 'Your experience', vi: 'Nội dung trải nghiệm' },
  contentPlaceholder: {
    en: 'Share your real experience (no booking or receipt required)…',
    vi: 'Chia sẻ trải nghiệm thực tế (không yêu cầu đặt chỗ hay hóa đơn)…',
  },
  evidenceKindLabel: {
    en: 'Attachment type',
    vi: 'Loại tệp đính kèm',
  },
  evidenceKindPhoto: {
    en: 'Photo (JPG, PNG, WebP)',
    vi: 'Ảnh chụp (JPG, PNG, WebP)',
  },
  evidenceKindReceipt: {
    en: 'Receipt / Invoice (PDF, JPG, PNG, WebP — always private)',
    vi: 'Hóa đơn / Biên lai (PDF, JPG, PNG, WebP — luôn riêng tư)',
  },
  evidenceLabel: {
    en: 'Optional attachment file (JPG, PNG, WebP, or PDF receipt up to 5 MB)',
    vi: 'Tệp đính kèm tùy chọn (JPG, PNG, WebP hoặc hóa đơn PDF tối đa 5 MB)',
  },
  evidencePrivacyNote: {
    en: 'Receipts and PDFs are always stored privately and never shown publicly. Photos stay private by default unless you opt in to share them publicly with your review. Attachments are excluded from AI summaries and do not grant a verification badge.',
    vi: 'Hóa đơn và tệp PDF luôn được lưu riêng tư và không bao giờ hiển thị công khai. Ảnh chụp mặc định riêng tư trừ khi bạn chủ động đồng ý công khai cùng đánh giá. Tệp đính kèm không được đưa vào tóm tắt AI và không tạo huy hiệu xác thực.',
  },
  receiptAlwaysPrivateNote: {
    en: 'Receipts and PDF files are always kept private and cannot be published.',
    vi: 'Hóa đơn và tệp PDF luôn được giữ riêng tư và không thể công khai.',
  },
  loadingReviews: { en: 'Loading reviews…', vi: 'Đang tải đánh giá…' },
  loadReviewsError: {
    en: 'Could not load public reviews right now. Please try again later.',
    vi: 'Không thể tải danh sách đánh giá công khai lúc này. Vui lòng thử lại sau.',
  },
  uploadingEvidence: { en: 'Uploading evidence file…', vi: 'Đang tải tệp minh chứng…' },
  attachedPrefix: { en: 'File attached:', vi: 'Đã đính kèm tệp:' },
  removeFile: { en: 'Remove file', vi: 'Gỡ tệp' },
  publicConsentLabel: {
    en: 'Agree to make this photo public with my review',
    vi: 'Đồng ý công khai ảnh này cùng đánh giá của tôi',
  },
  publicConsentNote: {
    en: 'If unchecked, this photo stays private and is never shown publicly.',
    vi: 'Nếu không chọn, ảnh này sẽ được giữ riêng tư và không hiển thị công khai.',
  },
  viewPublicAttachment: { en: 'View attached file', vi: 'Xem tệp đính kèm' },
  publicAttachmentAlt: { en: 'Review attachment', vi: 'Tệp đính kèm đánh giá' },
  unsupportedFileError: {
    en: 'Unsupported file type (JPG, PNG, WebP, or PDF receipt only). You can still submit your review without an attachment.',
    vi: 'Định dạng tệp không được hỗ trợ (chỉ nhận JPG, PNG, WebP hoặc hóa đơn PDF). Bạn vẫn có thể gửi đánh giá mà không cần đính kèm.',
  },
  pdfRequiresReceiptError: {
    en: 'PDF files are only accepted as Receipt attachments. Switch attachment type to Receipt or submit without an attachment.',
    vi: 'Tệp PDF chỉ được chấp nhận cho loại Hóa đơn. Hãy chọn loại Hóa đơn hoặc gửi đánh giá không đính kèm.',
  },
  emptyFileError: {
    en: 'The selected file is empty. You can still submit your review without an attachment.',
    vi: 'Tệp đã chọn đang trống. Bạn vẫn có thể gửi đánh giá mà không cần đính kèm.',
  },
  fileTooLargeError: {
    en: 'File exceeds the 5 MB limit. You can still submit a valid review without an attachment.',
    vi: 'Tệp vượt quá giới hạn 5 MB. Bạn vẫn có thể gửi đánh giá hợp lệ mà không cần tệp đính kèm.',
  },
  simulatedUploadError: {
    en: 'Temporary evidence upload failure. You can still submit your rating and text review normally.',
    vi: 'Tải tệp minh chứng thất bại tạm thời. Bạn vẫn có thể gửi đánh giá văn bản và số sao bình thường.',
  },
  uploadFallbackError: {
    en: 'Could not upload evidence file. You can still submit your review without an attachment.',
    vi: 'Không thể tải tệp minh chứng. Bạn vẫn có thể gửi đánh giá không đính kèm.',
  },
  emptyContentError: {
    en: 'Please enter your review text before submitting.',
    vi: 'Vui lòng nhập nội dung đánh giá trước khi gửi.',
  },
  submitSuccess: {
    en: 'Your review has been recorded for this place.',
    vi: 'Đã ghi nhận đánh giá của bạn cho địa điểm này.',
  },
  submitErrorFallback: {
    en: 'Could not submit your review right now. Your text was preserved.',
    vi: 'Không thể gửi đánh giá lúc này. Nội dung bạn viết vẫn được giữ lại.',
  },
  submitting: { en: 'Submitting…', vi: 'Đang gửi…' },
  submitButton: { en: 'Submit review', vi: 'Gửi đánh giá' },
  cancelButton: { en: 'Cancel', vi: 'Bỏ qua' },
  summaryTitle: { en: 'Evidence-linked review summary', vi: 'Tóm tắt đánh giá có dẫn chứng' },
  updatedPrefix: { en: 'Updated', vi: 'Cập nhật' },
  noReviewsSummaryNote: {
    en: 'Not enough public reviews yet to generate a summary for this place.',
    vi: 'Chưa có đủ đánh giá công khai để tạo bản tóm tắt cho địa điểm này.',
  },
  unavailableSummaryNote: {
    en: 'Review summary is temporarily unavailable. You can still read all public reviews below.',
    vi: 'Bản tóm tắt tạm thời chưa khả dụng. Bạn vẫn có thể xem toàn bộ đánh giá công khai bên dưới.',
  },
  overviewTitle: { en: 'Overview', vi: 'Tổng quan' },
  prosTitle: { en: 'Common pros', vi: 'Điểm cộng phổ biến' },
  consTitle: { en: 'Common cons', vi: 'Điểm trừ thường gặp' },
  notableTitle: { en: 'Notable details', vi: 'Chi tiết đáng chú ý' },
  viewEvidencePrefix: { en: 'View evidence #', vi: 'Xem dẫn chứng #' },
  emptyReviewsList: {
    en: 'No public reviews yet. Be the first to share your experience (optional).',
    vi: 'Chưa có đánh giá công khai nào. Hãy là người đầu tiên chia sẻ trải nghiệm (tùy chọn).',
  },
} as const;
