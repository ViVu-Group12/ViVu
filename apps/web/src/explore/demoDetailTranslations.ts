import type { ReviewClaim } from './demoReviewData';
export type Language = 'en' | 'vi';
export type BilingualText = {
  en: string;
  vi: string;
};

export function tx(language: Language, en: string, vi: string): string {
  return language === 'vi' ? vi : en;
}

export function t(language: Language, entry: BilingualText): string {
  return language === 'vi' ? entry.vi : entry.en;
}

export const exploreKindTranslations = {
  DESTINATION: { en: 'Destination', vi: 'Điểm tham quan' },
  FOOD: { en: 'Local food', vi: 'Ẩm thực địa phương' },
  RESTAURANT: { en: 'Restaurant', vi: 'Nhà hàng' },
  HOTEL: { en: 'Hotel', vi: 'Khách sạn' },
} as const;

export const exploreTranslations = {
  panelAria: { en: 'Explore places panel', vi: 'Bảng khám phá địa điểm' },
  back: { en: '← Back', vi: '← Quay lại' },
  noPhoto: { en: 'No photo yet', vi: 'Chưa có ảnh' },
  basicInfoHeading: {
    en: 'Basic Information & Indicative Price',
    vi: 'Thông tin cơ bản & Giá tham khảo',
  },
  placeType: { en: 'Place type', vi: 'Loại địa điểm' },
  address: { en: 'Address', vi: 'Địa chỉ' },
  indicativePrice: { en: 'Indicative price', vi: 'Giá tham khảo' },
  dataSource: { en: 'Data source', vi: 'Nguồn dữ liệu' },
  safetyHeading: { en: 'Ingredients & Allergy Safety', vi: 'Thành phần & An toàn dị ứng' },
  ingredients: { en: 'Ingredients', vi: 'Thành phần' },
  crossContact: { en: 'Cross-contact risk', vi: 'Nguy cơ tiếp xúc chéo' },
  unknownInfo: { en: 'No information available', vi: 'Chưa có thông tin' },
  partialIngredientNote: {
    en: 'incomplete information — confirm directly with the venue',
    vi: 'thông tin chưa đầy đủ — nên xác nhận trực tiếp',
  },
  crossContactKnownNote: {
    en: 'The kitchen notes separate preparation practices (does not replace direct confirmation).',
    vi: 'Bếp có ghi nhận thông tin tách biệt chế biến (không thay thế xác nhận trực tiếp).',
  },
  menuHeading: { en: 'Indicative Menu', vi: 'Thực đơn tham khảo' },
  contactHeading: { en: 'Contact Information', vi: 'Thông tin liên hệ' },
  openWebsite: { en: 'Open website ↗', vi: 'Mở website ↗' },
  callPrefix: { en: 'Call', vi: 'Gọi' },
  noDirectContact: {
    en: 'No direct contact information available yet.',
    vi: 'Chưa có thông tin liên hệ trực tiếp.',
  },
  directContactDisclaimer: {
    en: 'Contact the venue directly. ViVu does not provide internal booking or payment.',
    vi: 'Liên hệ trực tiếp với cơ sở. ViVu không thực hiện đặt chỗ hay thanh toán nội bộ.',
  },
  nlSearchFormAria: { en: 'Natural language place search', vi: 'Tìm kiếm địa điểm tự nhiên' },
  searchInputAria: { en: 'Search Vietnam places', vi: 'Tìm kiếm địa điểm Việt Nam' },
  searchPlaceholder: {
    en: 'Search places or describe dietary needs (e.g. Da Nang restaurant, seafood allergy)…',
    vi: 'Tìm địa điểm hoặc nhập nhu cầu ăn uống (VD: Nhà hàng Đà Nẵng, dị ứng hải sản)…',
  },
  searchButton: { en: 'Search', vi: 'Tìm kiếm' },
  inferredRegionAria: { en: 'System-inferred filters', vi: 'Bộ lọc hệ thống suy ra' },
  inferredHint: {
    en: 'Review and edit before applying',
    vi: 'Kiểm tra và chỉnh sửa trước khi áp dụng',
  },
  removeInferredPrefix: { en: 'Remove inferred filter', vi: 'Bỏ bộ lọc suy ra' },
  removeInferredKeywordPrefix: { en: 'Remove inferred keyword', vi: 'Bỏ từ khóa suy ra' },
  regionPrefix: { en: 'Region:', vi: 'Khu vực:' },
  applyFilters: { en: 'Apply filters', vi: 'Áp dụng bộ lọc' },
  cancel: { en: 'Cancel', vi: 'Hủy' },
  activeFiltersAria: { en: 'Active filters', vi: 'Bộ lọc đang chọn' },
  keywordPrefix: { en: 'Keyword:', vi: 'Từ khóa:' },
  clearFilters: { en: 'Clear filters', vi: 'Xóa bộ lọc' },
  filtersAsideAria: { en: 'Explore filters', vi: 'Bộ lọc khám phá' },
  dietaryHeading: { en: 'Dietary & Allergies', vi: 'Ăn uống & Dị ứng' },
  dietaryGroupAria: { en: 'Dietary and allergies', vi: 'Ăn uống và dị ứng' },
  loadingTitle: { en: 'Loading places…', vi: 'Đang tải danh sách địa điểm…' },
  loadingBody: { en: 'Please wait a moment.', vi: 'Vui lòng chờ trong giây lát.' },
  errorTitle: { en: 'Unable to load discovery data', vi: 'Không thể tải dữ liệu khám phá' },
  errorFallback: {
    en: 'A connection error occurred. You can try reloading.',
    vi: 'Đã xảy ra lỗi kết nối. Bạn có thể thử tải lại.',
  },
  retry: { en: 'Retry', vi: 'Thử lại' },
  emptyTitle: { en: 'No matching places', vi: 'Không có địa điểm phù hợp' },
  emptyBody: {
    en: 'Try removing some filters or changing your keyword to see more results.',
    vi: 'Hãy bỏ bớt bộ lọc hoặc đổi từ khóa để xem thêm kết quả.',
  },
  placeListAria: { en: 'Places list', vi: 'Danh sách địa điểm' },
  unknownSafetyWarning: {
    en: 'Ingredients / cross-contact: No information available',
    vi: 'Thành phần / tiếp xúc chéo: Chưa có thông tin',
  },
  detailsButton: { en: 'Details', vi: 'Chi tiết' },
  collapsePanelAria: { en: 'Collapse Explore panel', vi: 'Thu gọn panel Explore' },
  expandPanelAria: { en: 'Expand Explore panel', vi: 'Mở rộng panel Explore' },
  collapsePanelTitle: { en: 'Collapse panel', vi: 'Thu gọn panel' },
  expandPanelTitle: { en: 'Expand filter panel', vi: 'Mở rộng panel bộ lọc' },
  expandFiltersButton: { en: 'Expand filters', vi: 'Mở rộng bộ lọc' },
} as const;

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
  evidenceLabel: {
    en: 'Private evidence file (optional — JPG, PNG, WebP, PDF up to 5 MB)',
    vi: 'Tệp minh chứng riêng tư (không bắt buộc — JPG, PNG, WebP, PDF tối đa 5 MB)',
  },
  evidencePrivacyNote: {
    en: 'Evidence files are stored privately, never displayed publicly, excluded from AI summaries, and do not grant a verification badge.',
    vi: 'Tệp minh chứng được lưu riêng tư, không hiển thị công khai, không đưa vào tóm tắt AI và không tạo huy hiệu xác thực.',
  },
  uploadingEvidence: { en: 'Uploading evidence file…', vi: 'Đang tải tệp minh chứng…' },
  attachedPrefix: { en: 'Private file attached:', vi: 'Đã đính kèm tệp riêng tư:' },
  removeFile: { en: 'Remove file', vi: 'Gỡ tệp' },
  unsupportedFileError: {
    en: 'Unsupported file type (JPG, PNG, WebP, or PDF only). You can still submit your review without an attachment.',
    vi: 'Định dạng tệp không được hỗ trợ (chỉ nhận JPG, PNG, WebP hoặc PDF). Bạn vẫn có thể gửi đánh giá mà không cần đính kèm.',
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
  minLengthError: {
    en: 'Please enter at least 10 characters for your review.',
    vi: 'Vui lòng nhập nội dung đánh giá ít nhất 10 ký tự.',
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

export function translatePolarity(polarity: ReviewClaim['polarity'], language: Language): string {
  if (polarity === 'POSITIVE') return tx(language, 'Positive', 'Tích cực');
  if (polarity === 'NEGATIVE') return tx(language, 'Watch out', 'Cần lưu ý');
  return tx(language, 'Mixed', 'Đa chiều');
}
