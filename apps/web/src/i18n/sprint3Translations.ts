import type { Language } from './useI18n';
import type {
  ProviderProfileStatus,
  ReviewClaim,
  ServiceKind,
  ServiceListingStatus,
  TripMemberRole,
} from '../sprint3/types';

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

export const navTranslations = {
  mainNav: { en: 'Main navigation', vi: 'Điều hướng chính' },
  explore: { en: 'Explore', vi: 'Khám phá' },
  destinations: { en: 'Destinations', vi: 'Điểm đến' },
  travelPlanner: { en: 'Travel Planner', vi: 'Lịch trình' },
  management: { en: 'Management', vi: 'Quản lý' },
  profileSettings: { en: 'Profile & settings', vi: 'Hồ sơ & cài đặt' },
  accountMenu: { en: 'Account menu', vi: 'Menu tài khoản' },
  yourAccount: { en: 'Your account', vi: 'Tài khoản của bạn' },
  signOut: { en: 'Sign out', vi: 'Đăng xuất' },
  signingOut: { en: 'Signing out…', vi: 'Đang đăng xuất…' },
  yourTravelPlans: { en: 'Your travel plans', vi: 'Kế hoạch du lịch' },
  daysSuffix: { en: 'Days', vi: 'Ngày' },
  languageLabel: { en: 'Language: English', vi: 'Ngôn ngữ: Tiếng Việt' },
  switchLanguageTitle: { en: 'Switch to Tiếng Việt', vi: 'Chuyển sang English' },
} as const;

export const exploreKindTranslations = {
  DESTINATION: { en: 'Destination', vi: 'Điểm tham quan' },
  FOOD: { en: 'Local food', vi: 'Ẩm thực địa phương' },
  RESTAURANT: { en: 'Restaurant', vi: 'Nhà hàng' },
  HOTEL: { en: 'Hotel', vi: 'Khách sạn' },
} as const;

export const exploreAllergenTranslations = {
  peanut: { en: 'Peanut allergy', vi: 'Dị ứng đậu phộng' },
  shellfish: { en: 'Shellfish allergy', vi: 'Dị ứng động vật có vỏ' },
  seafood: { en: 'Seafood allergy', vi: 'Dị ứng hải sản' },
  milk: { en: 'Milk allergy', vi: 'Dị ứng sữa' },
  gluten: { en: 'Gluten intolerance', vi: 'Bất dung nạp gluten' },
  egg: { en: 'Egg allergy', vi: 'Dị ứng trứng' },
  soy: { en: 'Soy allergy', vi: 'Dị ứng đậu nành' },
  sesame: { en: 'Sesame allergy', vi: 'Dị ứng mè' },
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

export const collabTranslations = {
  mainAria: {
    en: 'Trip members, proposals, and VND budget',
    vi: 'Quản lý thành viên và chi tiêu chuyến đi',
  },
  backToTrips: { en: '← Back to My Trips', vi: '← Quay lại My Trips' },
  titleSuffix: { en: 'Members & VND Budget', vi: 'Thành viên & Chi tiêu VND' },
  yourCurrentRole: { en: 'Your current role:', vi: 'Vai trò hiện tại của bạn:' },
  readOnlyBanner: {
    en: 'You have read-only access to group and finance settings. Only the Trip Owner can invite members, change roles, update the budget, or add/edit/delete expenses.',
    vi: 'Bạn đang xem ở chế độ chỉ đọc phần quản trị nhóm & tài chính. Chỉ Chủ chuyến đi (Owner) mới có thể mời thành viên, thay đổi vai trò, chỉnh ngân sách hoặc thêm/sửa/xóa chi tiêu.',
  },
  membersCardAria: { en: 'Members and invitations', vi: 'Thành viên và lời mời' },
  statusActive: { en: 'Active', vi: 'Đang hoạt động' },
  statusInactive: { en: 'Inactive', vi: 'Đã ngừng hoạt động' },
  removeButton: { en: 'Remove', vi: 'Gỡ' },
  inviteFormAria: { en: 'Invite a new member', vi: 'Mời thành viên mới' },
  inviteEmailLabel: { en: 'Invitee email', vi: 'Email người được mời' },
  inviteEmailPlaceholder: { en: 'companion@example.com', vi: 'ban.dong.hanh@example.com' },
  roleLabel: { en: 'Role', vi: 'Vai trò' },
  editorOption: { en: 'Editor (edit itinerary)', vi: 'Editor (chỉnh lịch trình)' },
  viewerOption: { en: 'Viewer (view only)', vi: 'Viewer (chỉ xem)' },
  sendingInvite: { en: 'Sending invite…', vi: 'Đang gửi lời mời…' },
  sendInvite: { en: 'Send invitation', vi: 'Gửi lời mời' },
  revokeButton: { en: 'Revoke', vi: 'Thu hồi' },
  acceptFormAria: { en: 'Accept invitation', vi: 'Chấp nhận lời mời' },
  acceptHeading: { en: 'Accept invitation by code', vi: 'Chấp nhận lời mời bằng mã' },
  inviteTokenAria: { en: 'Invitation code', vi: 'Mã lời mời' },
  inviteTokenPlaceholder: { en: 'Paste invitation token…', vi: 'Dán mã lời mời (token)...' },
  processing: { en: 'Processing…', vi: 'Đang xử lý…' },
  acceptButton: { en: 'Accept invitation', vi: 'Chấp nhận lời mời' },
  budgetCardAria: { en: 'VND budget and expenses', vi: 'Ngân sách và chi tiêu VND' },
  budgetCardHeading: { en: 'Budget & VND Balances', vi: 'Ngân sách & Số dư VND' },
  groupBudget: { en: 'Group budget', vi: 'Ngân sách nhóm' },
  notSet: { en: 'Not set', vi: 'Chưa đặt' },
  totalSpent: { en: 'Total spent', vi: 'Tổng đã chi' },
  remaining: { en: 'Remaining', vi: 'Còn lại' },
  overByPrefix: { en: 'Over by', vi: 'Vượt' },
  updateBudgetFormAria: { en: 'Update VND budget', vi: 'Cập nhật ngân sách VND' },
  updateBudgetLabel: { en: 'Update budget (whole VND)', vi: 'Cập nhật ngân sách (VND nguyên)' },
  saving: { en: 'Saving…', vi: 'Đang lưu…' },
  saveBudget: { en: 'Save budget', vi: 'Lưu ngân sách' },
  balancesHeading: { en: 'Exact Member Balances', vi: 'Bảng số dư chính xác theo thành viên' },
  colMember: { en: 'Member', vi: 'Thành viên' },
  colPaid: { en: 'Paid', vi: 'Đã trả' },
  colShare: { en: 'Share', vi: 'Phần chia' },
  colBalance: { en: 'Balance', vi: 'Số dư' },
  colMeaning: { en: 'Meaning', vi: 'Ý nghĩa' },
  editExpenseAria: { en: 'Edit expense', vi: 'Chỉnh sửa khoản chi' },
  addExpenseAria: { en: 'Add new expense', vi: 'Thêm khoản chi mới' },
  addExpenseHeading: {
    en: 'Add new expense (equal VND split)',
    vi: 'Thêm khoản chi mới (chia đều VND)',
  },
  expenseDescLabel: { en: 'Expense description', vi: 'Mô tả khoản chi' },
  expenseDescPlaceholder: {
    en: 'e.g. Seafood dinner, cable car tickets…',
    vi: 'VD: Bữa tối hải sản, vé cáp treo...',
  },
  amountVndLabel: { en: 'Amount (VND)', vi: 'Số tiền (VND)' },
  amountVndPlaceholder: { en: 'e.g. 900000', vi: 'VD: 900000' },
  payerLabel: { en: 'Paid by', vi: 'Người chi trả' },
  dateLabel: { en: 'Date', vi: 'Ngày chi' },
  participantsLegend: { en: 'Split among members', vi: 'Thành viên chia chi phí' },
  estimatedSplitPrefix: { en: 'Estimated equal split:', vi: 'Chia đều dự kiến:' },
  updateExpenseButton: { en: 'Update expense', vi: 'Cập nhật khoản chi' },
  addExpenseButton: { en: 'Add expense', vi: 'Thêm khoản chi' },
  cancelEdit: { en: 'Cancel edit', vi: 'Hủy sửa' },
  noExpenses: {
    en: 'No expenses recorded in this trip yet.',
    vi: 'Chưa có khoản chi nào trong chuyến đi này.',
  },
  untitledExpense: { en: 'Untitled expense', vi: 'Khoản chi không tên' },
  paidByPrefix: { en: 'Paid by:', vi: 'Người trả:' },
  sharesPrefix: { en: 'Shares:', vi: 'Phần chia:' },
  editButton: { en: 'Edit', vi: 'Sửa' },
  deleteButton: { en: 'Delete', vi: 'Xóa' },
  invalidEmailError: {
    en: 'Please enter a valid email address to send an invitation.',
    vi: 'Vui lòng nhập địa chỉ email hợp lệ để gửi lời mời.',
  },
  createInviteError: {
    en: 'Could not create invitation. Please try again.',
    vi: 'Không thể tạo lời mời. Vui lòng thử lại.',
  },
  revokeInviteSuccess: { en: 'Invitation revoked.', vi: 'Đã thu hồi lời mời.' },
  revokeInviteError: { en: 'Could not revoke invitation.', vi: 'Không thể thu hồi lời mời.' },
  missingTokenError: {
    en: 'Please enter an invitation code to join the trip.',
    vi: 'Vui lòng nhập mã lời mời để tham gia chuyến đi.',
  },
  invalidTokenError: {
    en: 'Invitation code is invalid or expired.',
    vi: 'Mã lời mời không hợp lệ hoặc đã hết hạn.',
  },
  changeRoleError: { en: 'Could not change member role.', vi: 'Không thể đổi vai trò thành viên.' },
  deactivateError: { en: 'Could not remove member.', vi: 'Không thể gỡ thành viên.' },
  updateBudgetError: { en: 'Could not update budget.', vi: 'Không thể cập nhật ngân sách.' },
  missingDescriptionError: {
    en: 'Please enter an expense description.',
    vi: 'Vui lòng nhập mô tả khoản chi.',
  },
  missingPayerError: {
    en: 'Please select an active member as payer.',
    vi: 'Vui lòng chọn thành viên chi trả hợp lệ.',
  },
  missingParticipantError: {
    en: 'Please select at least 1 active member to split the expense.',
    vi: 'Vui lòng chọn ít nhất 1 thành viên tham gia chia chi phí.',
  },
  saveExpenseError: {
    en: 'Could not save expense. Your entered data was preserved.',
    vi: 'Không thể lưu khoản chi. Dữ liệu bạn nhập vẫn được giữ lại.',
  },
  deleteExpenseError: { en: 'Could not delete expense.', vi: 'Không thể xóa khoản chi.' },
  liveApiUnavailable: {
    en: 'Live collaboration and budget APIs are not available yet. Changes will not be confirmed until the backend endpoints are active.',
    vi: 'API cộng tác và ngân sách trực tuyến hiện chưa khả dụng. Hệ thống sẽ không xác nhận lưu cho tới khi backend hoạt động.',
  },
  proposalLiveApiError: {
    en: 'Group itinerary proposals require the live proposal API before saving.',
    vi: 'Đề xuất lịch trình nhóm cần API lưu trữ trực tuyến trước khi xác nhận.',
  },
  proposalMissingPlace: {
    en: 'Please enter a place name to propose.',
    vi: 'Vui lòng nhập tên địa điểm muốn đề xuất.',
  },
  proposalApprovedStatus: {
    en: 'Recorded your approval. Approvals alone do not modify the shared itinerary.',
    vi: 'Đã ghi nhận lượt duyệt của bạn. Lượt duyệt không tự động thay đổi lịch trình chung.',
  },
} as const;

export const adminTranslations = {
  accessDeniedAria: { en: 'Admin access denied', vi: 'Từ chối truy cập Admin' },
  accessDeniedTitle: { en: 'Access Denied', vi: 'Không có quyền truy cập' },
  accessDeniedBody: {
    en: 'Only Admin accounts can access the Management approval and moderation console. Non-Admin API requests are also rejected by the server (403).',
    vi: 'Chỉ tài khoản quản trị viên (Admin) mới được phép truy cập bảng điều khiển duyệt và kiểm duyệt nội dung. Các yêu cầu API không phải Admin cũng bị máy chủ từ chối (403).',
  },
  serverForbiddenError: {
    en: 'The server rejected this request (403 Forbidden). Admin authorization is enforced on the server for reads and decisions.',
    vi: 'Máy chủ đã từ chối yêu cầu này (403 Forbidden). Quyền Admin được kiểm tra ở phía máy chủ cho cả thao tác xem và quyết định.',
  },
  loadQueueError: {
    en: 'Could not load moderation queues from the server right now.',
    vi: 'Hiện không thể tải hàng đợi kiểm duyệt từ máy chủ.',
  },
  dashboardAria: { en: 'Admin Management Dashboard', vi: 'Bảng điều khiển quản trị Admin' },
  title: {
    en: 'Management — Approvals & Content Moderation',
    vi: 'Quản lý — Duyệt hồ sơ & Kiểm duyệt nội dung',
  },
  subtitle: {
    en: 'Review submitted business profiles and listings, hide or restore content with required reasons, and track audit history.',
    vi: 'Phê duyệt hồ sơ/dịch vụ nhà cung cấp, ẩn hoặc khôi phục nội dung kèm lý do bắt buộc và nhật ký kiểm toán đầy đủ.',
  },
  kpiAria: { en: 'Pending queue summary', vi: 'Thống kê hàng đợi chờ xử lý' },
  kpiPendingProfiles: { en: 'Profiles pending review', vi: 'Hồ sơ Provider chờ duyệt' },
  kpiPendingServices: { en: 'Services pending review', vi: 'Dịch vụ chờ duyệt' },
  kpiHiddenServices: { en: 'Hidden services', vi: 'Dịch vụ đang ẩn' },
  kpiHiddenReviews: { en: 'Hidden reviews', vi: 'Đánh giá đang ẩn' },
  queuesAria: { en: 'Management queues', vi: 'Hàng đợi quản trị' },
  providerQueueAria: { en: 'Business profile approval queue', vi: 'Hàng đợi duyệt hồ sơ Provider' },
  providerQueueTitle: { en: 'Business Profile Queue', vi: 'Hàng đợi hồ sơ Provider' },
  emptyProviders: {
    en: 'No business profiles in the queue.',
    vi: 'Chưa có hồ sơ doanh nghiệp nào trong hàng đợi.',
  },
  details: { en: 'Details', vi: 'Chi tiết' },
  hideDetails: { en: 'Hide details', vi: 'Ẩn chi tiết' },
  businessName: { en: 'Business name', vi: 'Tên cơ sở' },
  address: { en: 'Address', vi: 'Địa chỉ' },
  phone: { en: 'Phone', vi: 'Số điện thoại' },
  phoneShort: { en: 'Phone:', vi: 'ĐT:' },
  notProvided: { en: 'Not provided', vi: 'Chưa cung cấp' },
  noPhotosSubmitted: { en: 'No photos submitted.', vi: 'Chưa có ảnh gửi kèm.' },
  profileReasonLabel: {
    en: 'Decision reason (required when rejecting)',
    vi: 'Lý do quyết định (bắt buộc nếu Từ chối)',
  },
  profileReasonPlaceholder: {
    en: 'Enter approval or rejection reason...',
    vi: 'Nhập lý do duyệt hoặc từ chối...',
  },
  approveProfile: { en: 'Approve profile', vi: 'Duyệt hồ sơ' },
  rejectProfile: { en: 'Reject profile', vi: 'Từ chối hồ sơ' },
  rejectProfileReasonError: {
    en: 'A reason is required when rejecting a business profile.',
    vi: 'Bắt buộc nhập lý do khi từ chối hồ sơ Provider.',
  },
  serviceQueueAria: {
    en: 'Service approval and moderation queue',
    vi: 'Hàng đợi duyệt và kiểm duyệt dịch vụ',
  },
  serviceQueueTitle: { en: 'Service Listing Queue', vi: 'Hàng đợi dịch vụ nhà cung cấp' },
  emptyServices: {
    en: 'No service listings in the queue.',
    vi: 'Chưa có dịch vụ nào trong hàng đợi.',
  },
  menuPrefix: { en: 'Menu:', vi: 'Thực đơn:' },
  indicativePricePrefix: { en: 'Indicative price:', vi: 'Giá tham khảo:' },
  perNight: { en: '/ night', vi: '/ đêm' },
  serviceReasonLabel: {
    en: 'Reason (required for Reject / Hide / Restore)',
    vi: 'Lý do (bắt buộc cho Từ chối / Ẩn / Khôi phục)',
  },
  serviceReasonPlaceholder: {
    en: 'Enter decision or moderation reason...',
    vi: 'Ghi rõ lý do xử lý...',
  },
  approveService: { en: 'Approve service', vi: 'Duyệt dịch vụ' },
  rejectService: { en: 'Reject service', vi: 'Từ chối dịch vụ' },
  hideService: { en: 'Hide service', vi: 'Ẩn dịch vụ' },
  restoreService: { en: 'Restore service', vi: 'Khôi phục dịch vụ' },
  rejectServiceReasonError: {
    en: 'A reason is required when rejecting a service.',
    vi: 'Bắt buộc nhập lý do khi từ chối dịch vụ.',
  },
  archivedRestoreError: {
    en: 'Cannot restore an archived (ARCHIVED) service.',
    vi: 'Không thể khôi phục dịch vụ đã lưu trữ (ARCHIVED).',
  },
  reviewQueueAria: { en: 'Review moderation queue', vi: 'Hàng đợi kiểm duyệt đánh giá' },
  reviewQueueTitle: { en: 'Public Review Moderation', vi: 'Kiểm duyệt đánh giá công khai' },
  reviewModerationNote: {
    en: 'Note: Only public review content is shown (no access to private evidence files). Hiding or restoring automatically recalculates the public rating and invalidates stale summaries.',
    vi: 'Lưu ý: Chỉ hiển thị nội dung đánh giá công khai (không cấp quyền xem tệp minh chứng riêng tư). Ẩn hoặc khôi phục sẽ tự động tính lại điểm trung bình và vô hiệu hóa tóm tắt cũ.',
  },
  emptyReviews: {
    en: 'No public reviews in the moderation queue.',
    vi: 'Chưa có đánh giá nào trong hàng đợi kiểm duyệt.',
  },
  reviewReasonLabel: {
    en: 'Hide / restore reason (required)',
    vi: 'Lý do ẩn / khôi phục (bắt buộc)',
  },
  reviewReasonPlaceholder: {
    en: 'Enter moderation reason...',
    vi: 'Nhập lý do kiểm duyệt...',
  },
  hideReview: { en: 'Hide review', vi: 'Ẩn đánh giá' },
  restoreReview: { en: 'Restore review', vi: 'Khôi phục đánh giá' },
  historyAria: { en: 'Moderation decision history', vi: 'Lịch sử quyết định kiểm duyệt' },
  emptyHistory: {
    en: 'No decisions recorded in this session yet.',
    vi: 'Chưa có quyết định nào được ghi nhận trong phiên này.',
  },
  statePrefix: { en: 'State:', vi: 'Trạng thái:' },
  reasonPrefix: { en: 'Reason:', vi: 'Lý do:' },
} as const;

export function translateMemberRole(role: TripMemberRole | string, language: Language): string {
  const normalized = role.toUpperCase();
  if (normalized === 'OWNER') return tx(language, 'Owner', 'Chủ nhóm');
  if (normalized === 'EDITOR') return tx(language, 'Editor', 'Biên tập viên');
  if (normalized === 'VIEWER') return tx(language, 'Viewer', 'Người xem');
  return tx(language, 'Non-member', 'Không phải thành viên');
}

export function translateProviderStatus(
  status: ProviderProfileStatus,
  language: Language,
): string {
  switch (status) {
    case 'DRAFT':
      return tx(language, 'Draft', 'Bản nháp');
    case 'PENDING':
      return tx(language, 'Pending review', 'Đang chờ duyệt');
    case 'APPROVED':
      return tx(language, 'Approved', 'Đã duyệt');
    case 'REJECTED':
      return tx(language, 'Rejected', 'Bị từ chối');
  }
}

export function translateListingStatus(status: ServiceListingStatus, language: Language): string {
  switch (status) {
    case 'DRAFT':
      return tx(language, 'Draft', 'Bản nháp');
    case 'PENDING':
      return tx(language, 'Pending review', 'Đang chờ duyệt');
    case 'APPROVED':
      return tx(language, 'Approved', 'Đã duyệt');
    case 'REJECTED':
      return tx(language, 'Rejected', 'Bị từ chối');
    case 'ARCHIVED':
      return tx(language, 'Archived', 'Đã lưu trữ');
  }
}

export function translateServiceKind(kind: ServiceKind, language: Language): string {
  return kind === 'RESTAURANT'
    ? tx(language, 'Restaurant', 'Nhà hàng')
    : tx(language, 'Hotel', 'Khách sạn');
}

export function translateVisibility(visibility: 'VISIBLE' | 'HIDDEN', language: Language): string {
  return visibility === 'VISIBLE'
    ? tx(language, 'Visible', 'Đang hiện')
    : tx(language, 'Hidden', 'Đang ẩn');
}

export function translatePolarity(polarity: ReviewClaim['polarity'], language: Language): string {
  if (polarity === 'POSITIVE') return tx(language, 'Positive', 'Tích cực');
  if (polarity === 'NEGATIVE') return tx(language, 'Watch out', 'Cần lưu ý');
  return tx(language, 'Mixed', 'Đa chiều');
}
