import { useEffect, useState } from 'react';
import { ApiFailure } from '../../api';
import { formatVnd, providerApi } from '../api';
import { fixtureProviderProfile, fixtureServiceListings } from '../fixtures';
import { useI18n } from '../../i18n/useI18n';
import {
  translateListingStatus,
  translateProviderStatus,
  translateServiceKind,
  translateVisibility,
  tx,
} from '../../i18n/sprint3Translations';
import type {
  MenuItem,
  ProviderProfile,
  ServiceDraft,
  ServiceKind,
  ServiceListing,
} from '../types';
import './provider-admin.css';

type Props = {
  ownerUserId?: string;
  useLiveApi?: boolean;
  embeddedInProfile?: boolean;
  initialProfile?: ProviderProfile | null;
  initialServices?: ServiceListing[];
  simulateConflict?: boolean;
  onProfileSubmitted?: (profile: ProviderProfile) => void;
  onExpired?: () => void;
};

function isValidOptionalHttps(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function parseHttpsPhotoList(
  raw: string,
  language: 'en' | 'vi',
): { urls: string[] } | { error: string } {
  const parts = raw
    .split(/[\n,]+/)
    .map((item) => item.trim())
    .filter(Boolean);
  for (const url of parts) {
    if (!isValidOptionalHttps(url)) {
      return {
        error: tx(
          language,
          `Invalid photo URL (HTTPS is required): ${url}`,
          `Link ảnh không hợp lệ (bắt buộc dùng HTTPS): ${url}`,
        ),
      };
    }
  }
  return { urls: parts };
}

export function ProviderWorkspace({
  ownerUserId = fixtureProviderProfile.ownerUserId,
  useLiveApi = false,
  embeddedInProfile = false,
  initialProfile = useLiveApi ? null : fixtureProviderProfile,
  initialServices = useLiveApi ? [] : fixtureServiceListings,
  simulateConflict = false,
  onProfileSubmitted,
  onExpired,
}: Props) {
  const { language } = useI18n();
  const [profile, setProfile] = useState<ProviderProfile | null>(initialProfile);
  const [services, setServices] = useState<ServiceListing[]>(() =>
    initialProfile
      ? initialServices.filter((item) => item.providerProfileId === initialProfile.id)
      : [],
  );

  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [conflictNotice, setConflictNotice] = useState('');
  const [busy, setBusy] = useState(false);

  // Profile form fields
  const [businessName, setBusinessName] = useState(initialProfile?.businessName ?? '');
  const [businessAddress, setBusinessAddress] = useState(initialProfile?.address ?? '');
  const [contactEmail, setContactEmail] = useState(initialProfile?.contactEmail ?? '');
  const [websiteUrl, setWebsiteUrl] = useState(initialProfile?.websiteUrl ?? '');
  const [phone, setPhone] = useState(initialProfile?.phone ?? '');
  const [profilePhotosRaw, setProfilePhotosRaw] = useState(
    (initialProfile?.photoUrls ?? []).join('\n'),
  );

  // Service listing form fields
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null);
  const [svcName, setSvcName] = useState('');
  const [svcKind, setSvcKind] = useState<ServiceKind>('RESTAURANT');
  const [svcRegion, setSvcRegion] = useState('Đà Nẵng');
  const [svcAddress, setSvcAddress] = useState('');
  const [svcDescription, setSvcDescription] = useState('');
  const [svcWebsite, setSvcWebsite] = useState('');
  const [svcPhone, setSvcPhone] = useState('');
  const [svcPhotosRaw, setSvcPhotosRaw] = useState('');
  const [svcNightlyPrice, setSvcNightlyPrice] = useState('');
  const [svcMenuItems, setSvcMenuItems] = useState<MenuItem[]>([{ name: '', priceVnd: 0 }]);

  useEffect(() => {
    if (!useLiveApi) return;
    let active = true;
    void providerApi
      .getProfile()
      .then((loaded) => {
        if (
          !active ||
          !loaded ||
          typeof loaded.id !== 'string' ||
          typeof loaded.status !== 'string'
        )
          return;
        setProfile(loaded);
        setBusinessName(loaded.businessName);
        setBusinessAddress(loaded.address);
        setContactEmail(loaded.contactEmail);
        setWebsiteUrl(loaded.websiteUrl ?? '');
        setPhone(loaded.phone ?? '');
        setProfilePhotosRaw((loaded.photoUrls ?? []).join('\n'));
      })
      .catch((error) => {
        if (!active) return;
        if (error instanceof ApiFailure && error.status === 401) {
          onExpired?.();
        }
      });
    return () => {
      active = false;
    };
  }, [useLiveApi, onExpired]);

  function handleApiError(error: unknown, fallback: string) {
    if (error instanceof ApiFailure && error.status === 401) {
      onExpired?.();
      return;
    }
    if (error instanceof ApiFailure && error.status === 409) {
      setConflictNotice(
        tx(
          language,
          'Data was updated to a newer version. The current version has been reloaded — please review unsaved changes before submitting again.',
          'Dữ liệu đã được cập nhật ở phiên bản mới hơn. Đã tải lại phiên bản hiện tại — hãy kiểm tra các thay đổi chưa lưu trước khi gửi lại.',
        ),
      );
      return;
    }
    setErrorMessage(error instanceof Error ? error.message : fallback);
  }

  async function handleSaveProfile(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setErrorMessage('');
    setStatusMessage('');
    setConflictNotice('');

    if (!businessName.trim() || !businessAddress.trim() || !contactEmail.trim()) {
      setErrorMessage(
        tx(
          language,
          'Business name, address, and contact email are required.',
          'Tên cơ sở, địa chỉ kinh doanh và email liên hệ là bắt buộc.',
        ),
      );
      return;
    }
    if (!isValidOptionalHttps(websiteUrl)) {
      setErrorMessage(
        tx(language, 'Website must start with https://', 'Website phải bắt đầu bằng https://'),
      );
      return;
    }
    const parsedPhotos = parseHttpsPhotoList(profilePhotosRaw, language);
    if ('error' in parsedPhotos) {
      setErrorMessage(parsedPhotos.error);
      return;
    }

    setBusy(true);
    try {
      if (simulateConflict && profile) {
        const refreshed: ProviderProfile = {
          ...profile,
          version: profile.version + 1,
          updatedAt: new Date().toISOString(),
        };
        setProfile(refreshed);
        setConflictNotice(
          tx(
            language,
            `Version conflict detected (profile is now v${refreshed.version}). Your entered details were kept — please review and save again.`,
            `Phát hiện xung đột phiên bản (hồ sơ đã lên v${refreshed.version}). Dữ liệu bạn đang nhập vẫn được giữ lại — vui lòng kiểm tra và lưu lại.`,
          ),
        );
        return;
      }

      const payload = {
        businessName: businessName.trim(),
        address: businessAddress.trim(),
        contactEmail: contactEmail.trim(),
        ...(websiteUrl.trim() ? { websiteUrl: websiteUrl.trim() } : {}),
        ...(phone.trim() ? { phone: phone.trim() } : {}),
        photoUrls: parsedPhotos.urls,
      };

      const wasApproved = profile?.status === 'APPROVED';
      const saved: ProviderProfile = useLiveApi
        ? profile
          ? await providerApi.updateProfile({ ...payload, expectedVersion: profile.version })
          : await providerApi.createProfile(payload)
        : {
            id: profile?.id ?? `prof-${Date.now()}`,
            ownerUserId,
            businessName: payload.businessName,
            address: payload.address,
            contactEmail: payload.contactEmail,
            websiteUrl: payload.websiteUrl ?? null,
            phone: payload.phone ?? null,
            status: 'DRAFT',
            version: (profile?.version ?? 0) + 1,
            lastDecisionReason: null,
            updatedAt: new Date().toISOString(),
            photoUrls: payload.photoUrls,
          };

      setProfile(saved);
      setStatusMessage(
        wasApproved
          ? tx(
              language,
              'Business profile draft saved. Because it was edited, please submit for review again to apply public changes.',
              'Đã lưu bản nháp hồ sơ. Vì hồ sơ đã được chỉnh sửa, bạn cần gửi duyệt lại để áp dụng thay đổi công khai.',
            )
          : tx(language, 'Business profile draft saved.', 'Đã lưu bản nháp hồ sơ Provider.'),
      );
    } catch (error) {
      handleApiError(
        error,
        tx(language, 'Could not save business profile.', 'Không thể lưu hồ sơ Provider.'),
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmitProfile() {
    if (!profile || busy) return;
    setBusy(true);
    setErrorMessage('');
    setStatusMessage('');
    setConflictNotice('');
    try {
      const submitted: ProviderProfile = useLiveApi
        ? await providerApi.submitProfile({ expectedVersion: profile.version })
        : {
            ...profile,
            status: 'PENDING',
            version: profile.version + 1,
            lastDecisionReason: null,
            updatedAt: new Date().toISOString(),
          };
      setProfile(submitted);
      onProfileSubmitted?.(submitted);
      setStatusMessage(
        tx(
          language,
          'Business profile submitted for review.',
          'Đã gửi hồ sơ Provider lên hàng đợi duyệt của Admin.',
        ),
      );
    } catch (error) {
      handleApiError(
        error,
        tx(language, 'Could not submit business profile.', 'Không thể gửi duyệt hồ sơ.'),
      );
    } finally {
      setBusy(false);
    }
  }

  function resetServiceForm() {
    setEditingServiceId(null);
    setSvcName('');
    setSvcKind('RESTAURANT');
    setSvcRegion('Đà Nẵng');
    setSvcAddress('');
    setSvcDescription('');
    setSvcWebsite('');
    setSvcPhone('');
    setSvcPhotosRaw('');
    setSvcNightlyPrice('');
    setSvcMenuItems([{ name: '', priceVnd: 0 }]);
  }

  function startEditService(item: ServiceListing) {
    setEditingServiceId(item.id);
    setSvcName(item.name);
    setSvcKind(item.kind);
    setSvcRegion(item.region);
    setSvcAddress(item.address);
    setSvcDescription(item.description);
    setSvcWebsite(item.websiteUrl ?? '');
    setSvcPhone(item.phone ?? '');
    setSvcPhotosRaw((item.photoUrls ?? []).join('\n'));
    setSvcNightlyPrice(
      typeof item.indicativeNightlyPriceVnd === 'number'
        ? String(item.indicativeNightlyPriceVnd)
        : '',
    );
    setSvcMenuItems(
      item.menuItems && item.menuItems.length > 0 ? item.menuItems : [{ name: '', priceVnd: 0 }],
    );
    setErrorMessage('');
    setConflictNotice('');
  }

  function validateServiceFields(forSubmission: boolean): {
    error?: string;
    cleanMenu?: MenuItem[];
    nightlyVnd?: number;
    photos?: string[];
  } {
    if (!svcName.trim() || !svcRegion.trim() || !svcAddress.trim() || !svcDescription.trim()) {
      return {
        error: tx(
          language,
          'Service name, region, address, and description are required.',
          'Tên dịch vụ, khu vực, địa chỉ và mô tả là bắt buộc.',
        ),
      };
    }
    if (!isValidOptionalHttps(svcWebsite)) {
      return {
        error: tx(
          language,
          'Service website must start with https://',
          'Website dịch vụ phải bắt đầu bằng https://',
        ),
      };
    }
    const parsedPhotos = parseHttpsPhotoList(svcPhotosRaw, language);
    if ('error' in parsedPhotos) return { error: parsedPhotos.error };

    if (svcKind === 'RESTAURANT') {
      const cleanMenu = svcMenuItems
        .map((item) => ({ name: item.name.trim(), priceVnd: Math.trunc(Number(item.priceVnd)) }))
        .filter((item) => item.name.length > 0);
      if (cleanMenu.some((item) => !Number.isFinite(item.priceVnd) || item.priceVnd < 0)) {
        return {
          error: tx(
            language,
            'Menu item prices must be non-negative whole numbers (VND).',
            'Giá món ăn phải là số nguyên không âm (VND).',
          ),
        };
      }
      if (forSubmission && cleanMenu.length === 0) {
        return {
          error: tx(
            language,
            'Restaurants require at least 1 menu item with a VND price before submission.',
            'Nhà hàng bắt buộc có ít nhất 1 món ăn kèm giá VND khi gửi duyệt.',
          ),
        };
      }
      return { cleanMenu, photos: parsedPhotos.urls };
    }

    const numericNightly = Number(svcNightlyPrice.trim().replace(/[.,_\s]/g, ''));
    if (
      (svcNightlyPrice.trim() || forSubmission) &&
      (!Number.isInteger(numericNightly) || numericNightly <= 0)
    ) {
      return {
        error: tx(
          language,
          'Hotels require a positive whole-number indicative nightly rate (VND).',
          'Khách sạn bắt buộc có giá tham khảo mỗi đêm là số nguyên dương (VND).',
        ),
      };
    }
    return {
      nightlyVnd:
        Number.isInteger(numericNightly) && numericNightly > 0 ? numericNightly : undefined,
      photos: parsedPhotos.urls,
    };
  }

  async function handleSaveService(event: React.FormEvent) {
    event.preventDefault();
    if (!profile || busy) return;
    setErrorMessage('');
    setStatusMessage('');
    setConflictNotice('');

    const checked = validateServiceFields(false);
    if (checked.error) {
      setErrorMessage(checked.error);
      return;
    }

    setBusy(true);
    try {
      const existing = editingServiceId
        ? services.find((item) => item.id === editingServiceId)
        : null;
      const payload: ServiceDraft = {
        name: svcName.trim(),
        kind: svcKind,
        region: svcRegion.trim(),
        address: svcAddress.trim(),
        description: svcDescription.trim(),
        ...(svcWebsite.trim() ? { websiteUrl: svcWebsite.trim() } : {}),
        ...(svcPhone.trim() ? { phone: svcPhone.trim() } : {}),
        ...(svcKind === 'RESTAURANT'
          ? { menuItems: checked.cleanMenu ?? [] }
          : { indicativeNightlyPriceVnd: checked.nightlyVnd }),
        photoUrls: checked.photos ?? [],
      };

      const wasApproved = existing?.status === 'APPROVED';
      const saved: ServiceListing = useLiveApi
        ? existing
          ? await providerApi.updateService(existing.id, {
              ...payload,
              expectedVersion: existing.version,
            })
          : await providerApi.createService(payload)
        : {
            id: existing?.id ?? `svc-${Date.now()}`,
            providerProfileId: profile.id,
            discoveryRecordId: existing?.discoveryRecordId ?? null,
            name: payload.name,
            kind: payload.kind,
            region: payload.region,
            address: payload.address,
            description: payload.description,
            websiteUrl: payload.websiteUrl ?? null,
            phone: payload.phone ?? null,
            status: 'DRAFT',
            visibility: existing?.visibility ?? 'VISIBLE',
            version: (existing?.version ?? 0) + 1,
            lastDecisionReason: null,
            updatedAt: new Date().toISOString(),
            menuItems: payload.kind === 'RESTAURANT' ? payload.menuItems : undefined,
            indicativeNightlyPriceVnd:
              payload.kind === 'HOTEL' ? payload.indicativeNightlyPriceVnd : undefined,
            photoUrls: payload.photoUrls,
          };

      setServices((prev) =>
        existing ? prev.map((item) => (item.id === existing.id ? saved : item)) : [saved, ...prev],
      );
      resetServiceForm();
      setStatusMessage(
        wasApproved
          ? tx(
              language,
              `Saved edits for "${saved.name}". The listing returned to Draft and needs re-approval before public updates apply.`,
              `Đã lưu chỉnh sửa "${saved.name}". Dịch vụ chuyển sang bản nháp và cần gửi duyệt lại trước khi cập nhật công khai.`,
            )
          : tx(
              language,
              `Saved service draft "${saved.name}".`,
              `Đã lưu bản nháp dịch vụ "${saved.name}".`,
            ),
      );
    } catch (error) {
      handleApiError(error, tx(language, 'Could not save service.', 'Không thể lưu dịch vụ.'));
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmitService(listing: ServiceListing) {
    if (busy) return;
    setErrorMessage('');
    setStatusMessage('');
    if (listing.kind === 'RESTAURANT' && (!listing.menuItems || listing.menuItems.length === 0)) {
      setErrorMessage(
        tx(
          language,
          'Restaurants need at least 1 menu item with a VND price before submission.',
          'Nhà hàng cần ít nhất 1 món ăn kèm giá VND trước khi gửi duyệt.',
        ),
      );
      return;
    }
    if (
      listing.kind === 'HOTEL' &&
      (!listing.indicativeNightlyPriceVnd || listing.indicativeNightlyPriceVnd <= 0)
    ) {
      setErrorMessage(
        tx(
          language,
          'Hotels need an indicative nightly rate (VND) before submission.',
          'Khách sạn cần giá tham khảo mỗi đêm (VND) trước khi gửi duyệt.',
        ),
      );
      return;
    }
    setBusy(true);
    try {
      const updated: ServiceListing = useLiveApi
        ? await providerApi.submitService(listing.id, { expectedVersion: listing.version })
        : {
            ...listing,
            status: 'PENDING',
            version: listing.version + 1,
            lastDecisionReason: null,
            updatedAt: new Date().toISOString(),
          };
      setServices((prev) => prev.map((item) => (item.id === listing.id ? updated : item)));
      setStatusMessage(
        profile?.status === 'APPROVED'
          ? tx(
              language,
              `Submitted service "${updated.name}" for review.`,
              `Đã gửi dịch vụ "${updated.name}" lên hàng đợi duyệt.`,
            )
          : tx(
              language,
              `Submitted service "${updated.name}" (note: your business profile must be approved before listings can be approved publicly).`,
              `Đã gửi dịch vụ "${updated.name}" (lưu ý: hồ sơ Provider cần được duyệt trước khi dịch vụ được phê duyệt công khai).`,
            ),
      );
    } catch (error) {
      handleApiError(
        error,
        tx(language, 'Could not submit service for review.', 'Không thể gửi duyệt dịch vụ.'),
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleArchiveService(listing: ServiceListing) {
    if (busy) return;
    setBusy(true);
    setErrorMessage('');
    setStatusMessage('');
    try {
      const updated: ServiceListing = useLiveApi
        ? await providerApi.archiveService(listing.id, { expectedVersion: listing.version })
        : {
            ...listing,
            status: 'ARCHIVED',
            version: listing.version + 1,
            updatedAt: new Date().toISOString(),
          };
      setServices((prev) => prev.map((item) => (item.id === listing.id ? updated : item)));
      setStatusMessage(
        tx(
          language,
          `Archived service "${updated.name}".`,
          `Đã lưu trữ dịch vụ "${updated.name}".`,
        ),
      );
    } catch (error) {
      handleApiError(
        error,
        tx(language, 'Could not archive service.', 'Không thể lưu trữ dịch vụ.'),
      );
    } finally {
      setBusy(false);
    }
  }

  const profileSection = (
    <section
      className={embeddedInProfile ? 'planner-surface s3-card' : 's3-card'}
      aria-label={tx(language, 'Business profile', 'Hồ sơ Provider của tôi')}
      style={embeddedInProfile ? { marginTop: '24px' } : undefined}
    >
      <div className="s3-card-top">
        <h2>
          {embeddedInProfile
            ? tx(language, 'Business Profile & Verification', 'Hồ sơ doanh nghiệp & Gửi duyệt')
            : tx(language, '1. Business Profile', '1. Hồ sơ doanh nghiệp')}
        </h2>
        {profile && (
          <span className={`s3-badge s3-badge--${profile.status.toLowerCase()}`}>
            {translateProviderStatus(profile.status, language)}
          </span>
        )}
      </div>

      {embeddedInProfile && statusMessage && (
        <p className="s3-status" role="status">
          {statusMessage}
        </p>
      )}
      {embeddedInProfile && conflictNotice && (
        <p className="s3-warning" role="alert">
          {conflictNotice}
        </p>
      )}
      {embeddedInProfile && errorMessage && (
        <p className="s3-error" role="alert">
          {errorMessage}
        </p>
      )}

      {profile?.status === 'REJECTED' && profile.lastDecisionReason && (
        <div className="s3-error" role="status">
          <strong>{tx(language, 'Latest rejection reason:', 'Lý do từ chối gần nhất:')}</strong>{' '}
          {profile.lastDecisionReason}
        </div>
      )}

      {profile?.status === 'APPROVED' && (
        <p className="s3-warning">
          {tx(
            language,
            'Your profile is approved. Saving new edits will return it to Draft and require re-approval.',
            'Hồ sơ đã được duyệt. Nếu bạn chỉnh sửa và lưu lại, hồ sơ sẽ chuyển sang trạng thái Bản nháp và cần gửi duyệt lại.',
          )}
        </p>
      )}

      <form
        className="s3-form"
        aria-label={tx(language, 'Business profile form', 'Biểu mẫu hồ sơ Provider')}
        onSubmit={(event) => void handleSaveProfile(event)}
      >
        <label>
          {tx(language, 'Business name *', 'Tên cơ sở / doanh nghiệp *')}
          <input
            value={businessName}
            placeholder={tx(language, 'e.g. Hoi An Kitchen', 'VD: Bếp Nhà Hội An')}
            disabled={busy}
            onChange={(event) => setBusinessName(event.target.value)}
          />
        </label>
        <label>
          {tx(language, 'Business address *', 'Địa chỉ kinh doanh *')}
          <input
            value={businessAddress}
            placeholder={tx(
              language,
              'Street, ward, district, city/province',
              'Số nhà, đường, quận/huyện, tỉnh/thành',
            )}
            disabled={busy}
            onChange={(event) => setBusinessAddress(event.target.value)}
          />
        </label>
        <div className="s3-form-row">
          <label>
            {tx(language, 'Contact email *', 'Email liên hệ *')}
            <input
              type="email"
              value={contactEmail}
              placeholder="contact@co-so.vn"
              disabled={busy}
              onChange={(event) => setContactEmail(event.target.value)}
            />
          </label>
          <label>
            {tx(language, 'Phone', 'Số điện thoại')}
            <input
              value={phone}
              placeholder="+84 ..."
              disabled={busy}
              onChange={(event) => setPhone(event.target.value)}
            />
          </label>
        </div>
        <label>
          {tx(language, 'Website (optional, HTTPS)', 'Website (tùy chọn, bắt buộc HTTPS)')}
          <input
            value={websiteUrl}
            placeholder="https://example.com"
            disabled={busy}
            onChange={(event) => setWebsiteUrl(event.target.value)}
          />
        </label>
        <label>
          {tx(
            language,
            'Photos (optional, 1 HTTPS URL per line)',
            'Ảnh giới thiệu (tùy chọn, mỗi dòng 1 URL HTTPS)',
          )}
          <textarea
            rows={2}
            value={profilePhotosRaw}
            placeholder="https://cdn.example.com/photo-1.jpg"
            disabled={busy}
            onChange={(event) => setProfilePhotosRaw(event.target.value)}
          />
        </label>

        <div className="s3-actions">
          <button type="submit" className="s3-btn-primary" disabled={busy}>
            {busy
              ? tx(language, 'Saving…', 'Đang lưu…')
              : tx(language, 'Save business profile', 'Lưu bản nháp hồ sơ')}
          </button>
          {profile && (profile.status === 'DRAFT' || profile.status === 'REJECTED') && (
            <button
              type="button"
              className="s3-btn-secondary"
              disabled={busy}
              onClick={() => void handleSubmitProfile()}
            >
              {tx(language, 'Submit for review', 'Gửi duyệt hồ sơ')}
            </button>
          )}
        </div>
      </form>
    </section>
  );

  if (embeddedInProfile) {
    return profileSection;
  }

  return (
    <main
      className="planner-page s3-page"
      aria-label={tx(language, 'Provider workspace', 'Không gian quản lý nhà cung cấp')}
    >
      <div className="s3-header">
        <div>
          <h1>{tx(language, 'Provider Workspace', 'Không gian Nhà cung cấp (Provider)')}</h1>
          <p className="s3-subtitle">
            {tx(
              language,
              'Manage your business profile & service listings (address, indicative VND menu/rates & HTTPS photos — no internal booking).',
              'Quản lý hồ sơ doanh nghiệp & danh sách dịch vụ của riêng bạn (chỉ thông tin địa chỉ, thực đơn/giá tham khảo VND & ảnh HTTPS — không đặt chỗ nội bộ).',
            )}
          </p>
        </div>
        {profile && (
          <span className={`s3-badge s3-badge--${profile.status.toLowerCase()}`}>
            {tx(language, 'Profile:', 'Hồ sơ:')} {translateProviderStatus(profile.status, language)}{' '}
            · v{profile.version}
          </span>
        )}
      </div>

      {statusMessage && (
        <p className="s3-status" role="status">
          {statusMessage}
        </p>
      )}
      {conflictNotice && (
        <p className="s3-warning" role="alert">
          {conflictNotice}
        </p>
      )}
      {errorMessage && (
        <p className="s3-error" role="alert">
          {errorMessage}
        </p>
      )}

      <div className="s3-grid">
        {/* LEFT: Owned Provider Profile */}
        {profileSection}

        {/* RIGHT: Owned Service Listings */}
        <section
          className="s3-card"
          aria-label={tx(language, 'My service listings', 'Danh sách dịch vụ của tôi')}
        >
          <div className="s3-card-top">
            <h2>
              {tx(
                language,
                `2. Owned Service Listings (${services.length})`,
                `2. Dịch vụ thuộc sở hữu (${services.length})`,
              )}
            </h2>
          </div>

          {!profile ? (
            <p className="s3-warning">
              {tx(
                language,
                'Please save your business profile before creating service listings.',
                'Vui lòng lưu hồ sơ doanh nghiệp trước khi tạo danh sách dịch vụ.',
              )}
            </p>
          ) : (
            <form
              className="s3-form"
              aria-label={
                editingServiceId
                  ? tx(language, 'Edit service', 'Chỉnh sửa dịch vụ')
                  : tx(language, 'Create new service', 'Tạo dịch vụ mới')
              }
              onSubmit={(event) => void handleSaveService(event)}
            >
              <h3>
                {editingServiceId
                  ? tx(language, 'Edit service', 'Chỉnh sửa dịch vụ')
                  : tx(language, 'Add new service', 'Thêm dịch vụ mới')}
              </h3>
              <div className="s3-form-row">
                <label>
                  {tx(language, 'Service name *', 'Tên dịch vụ *')}
                  <input
                    value={svcName}
                    placeholder={tx(language, 'e.g. Hoi An Kitchen', 'VD: Quán Cao Lầu Bếp Nhà')}
                    disabled={busy}
                    onChange={(event) => setSvcName(event.target.value)}
                  />
                </label>
                <label>
                  {tx(language, 'Service type *', 'Loại hình *')}
                  <select
                    value={svcKind}
                    disabled={busy}
                    onChange={(event) => setSvcKind(event.target.value as ServiceKind)}
                  >
                    <option value="RESTAURANT">
                      {tx(
                        language,
                        'Restaurant / Eatery (RESTAURANT)',
                        'Nhà hàng / Quán ăn (RESTAURANT)',
                      )}
                    </option>
                    <option value="HOTEL">
                      {tx(language, 'Hotel / Stay (HOTEL)', 'Khách sạn / Lưu trú (HOTEL)')}
                    </option>
                  </select>
                </label>
              </div>

              <div className="s3-form-row">
                <label>
                  {tx(language, 'Region *', 'Khu vực *')}
                  <input
                    value={svcRegion}
                    placeholder={tx(language, 'e.g. Da Nang, Hoi An', 'VD: Đà Nẵng, Hội An')}
                    disabled={busy}
                    onChange={(event) => setSvcRegion(event.target.value)}
                  />
                </label>
                <label>
                  {tx(language, 'Service address *', 'Địa chỉ dịch vụ *')}
                  <input
                    value={svcAddress}
                    placeholder={tx(language, 'Street address', 'Địa chỉ cụ thể')}
                    disabled={busy}
                    onChange={(event) => setSvcAddress(event.target.value)}
                  />
                </label>
              </div>

              <label>
                {tx(language, 'Service description *', 'Mô tả dịch vụ *')}
                <textarea
                  rows={2}
                  value={svcDescription}
                  placeholder={tx(
                    language,
                    'Highlights, opening hours, menu or room notes...',
                    'Mô tả nổi bật, khung giờ hoạt động, lưu ý món ăn/phòng...',
                  )}
                  disabled={busy}
                  onChange={(event) => setSvcDescription(event.target.value)}
                />
              </label>

              {svcKind === 'RESTAURANT' ? (
                <div className="s3-menu-editor">
                  <strong>
                    {tx(
                      language,
                      'Restaurant menu & VND prices *',
                      'Thực đơn nhà hàng & giá VND *',
                    )}
                  </strong>
                  {svcMenuItems.map((item, idx) => (
                    <div key={idx} className="s3-menu-row">
                      <input
                        aria-label={tx(language, `Item ${idx + 1} name`, `Tên món ${idx + 1}`)}
                        placeholder={tx(
                          language,
                          'Dish name (e.g. Special Cao Lau)',
                          'Tên món (VD: Cao lầu đặc biệt)',
                        )}
                        value={item.name}
                        disabled={busy}
                        onChange={(event) =>
                          setSvcMenuItems((prev) =>
                            prev.map((m, i) =>
                              i === idx ? { ...m, name: event.target.value } : m,
                            ),
                          )
                        }
                      />
                      <input
                        aria-label={tx(
                          language,
                          `Item ${idx + 1} price (VND)`,
                          `Giá món ${idx + 1} (VND)`,
                        )}
                        inputMode="numeric"
                        placeholder={tx(language, 'VND price (e.g. 55000)', 'Giá VND (VD: 55000)')}
                        value={item.priceVnd || ''}
                        disabled={busy}
                        onChange={(event) =>
                          setSvcMenuItems((prev) =>
                            prev.map((m, i) =>
                              i === idx ? { ...m, priceVnd: Number(event.target.value) || 0 } : m,
                            ),
                          )
                        }
                      />
                      {svcMenuItems.length > 1 && (
                        <button
                          type="button"
                          className="s3-btn-secondary"
                          onClick={() =>
                            setSvcMenuItems((prev) => prev.filter((_, i) => i !== idx))
                          }
                        >
                          {tx(language, 'Remove', 'Xóa')}
                        </button>
                      )}
                    </div>
                  ))}
                  <button
                    type="button"
                    className="s3-btn-secondary"
                    onClick={() => setSvcMenuItems((prev) => [...prev, { name: '', priceVnd: 0 }])}
                  >
                    {tx(language, '+ Add item', '+ Thêm món')}
                  </button>
                </div>
              ) : (
                <label>
                  {tx(
                    language,
                    'Indicative nightly rate (VND) *',
                    'Giá phòng tham khảo mỗi đêm (VND) *',
                  )}
                  <input
                    inputMode="numeric"
                    value={svcNightlyPrice}
                    placeholder={tx(language, 'e.g. 1450000', 'VD: 1450000')}
                    disabled={busy}
                    onChange={(event) => setSvcNightlyPrice(event.target.value)}
                  />
                </label>
              )}

              <div className="s3-form-row">
                <label>
                  Website (HTTPS)
                  <input
                    value={svcWebsite}
                    placeholder="https://..."
                    disabled={busy}
                    onChange={(event) => setSvcWebsite(event.target.value)}
                  />
                </label>
                <label>
                  {tx(language, 'Phone', 'Điện thoại')}
                  <input
                    value={svcPhone}
                    placeholder="+84 ..."
                    disabled={busy}
                    onChange={(event) => setSvcPhone(event.target.value)}
                  />
                </label>
              </div>

              <label>
                {tx(language, 'Service photos (HTTPS, optional)', 'Ảnh dịch vụ (HTTPS, tùy chọn)')}
                <input
                  value={svcPhotosRaw}
                  placeholder="https://cdn.example.com/service.jpg"
                  disabled={busy}
                  onChange={(event) => setSvcPhotosRaw(event.target.value)}
                />
              </label>

              <div className="s3-actions">
                <button type="submit" className="s3-btn-primary" disabled={busy}>
                  {editingServiceId
                    ? tx(language, 'Save edits (draft)', 'Lưu chỉnh sửa (bản nháp)')
                    : tx(language, 'Save service draft', 'Lưu bản nháp dịch vụ')}
                </button>
                {editingServiceId && (
                  <button type="button" className="s3-btn-secondary" onClick={resetServiceForm}>
                    {tx(language, 'Cancel edit', 'Hủy sửa')}
                  </button>
                )}
              </div>
            </form>
          )}

          <ul
            className="s3-list"
            aria-label={tx(language, 'Created service listings', 'Danh sách dịch vụ đã tạo')}
          >
            {services.map((item) => (
              <li key={item.id} className="s3-item">
                <div className="s3-card-top">
                  <div>
                    <strong>{item.name}</strong> ·{' '}
                    <span>{translateServiceKind(item.kind, language)}</span>
                  </div>
                  <div className="s3-actions">
                    <span className={`s3-badge s3-badge--${item.status.toLowerCase()}`}>
                      {translateListingStatus(item.status, language)} · v{item.version}
                    </span>
                    <span className={`s3-badge s3-badge--${item.visibility.toLowerCase()}`}>
                      {translateVisibility(item.visibility, language)}
                    </span>
                  </div>
                </div>
                <p className="s3-item-meta">
                  {item.region} · {item.address}
                </p>
                {item.kind === 'RESTAURANT' && item.menuItems && item.menuItems.length > 0 && (
                  <p className="s3-item-meta">
                    {tx(language, 'Menu:', 'Thực đơn:')}{' '}
                    {item.menuItems.map((m) => `${m.name} (${formatVnd(m.priceVnd)})`).join(', ')}
                  </p>
                )}
                {item.kind === 'HOTEL' && typeof item.indicativeNightlyPriceVnd === 'number' && (
                  <p className="s3-item-meta">
                    {tx(language, 'Indicative rate:', 'Giá tham khảo:')}{' '}
                    {formatVnd(item.indicativeNightlyPriceVnd)} {tx(language, '/ night', '/ đêm')}
                  </p>
                )}
                {item.status === 'REJECTED' && item.lastDecisionReason && (
                  <p className="s3-error">
                    {tx(language, 'Rejection reason:', 'Lý do từ chối:')} {item.lastDecisionReason}
                  </p>
                )}
                {item.status !== 'ARCHIVED' && (
                  <div className="s3-actions">
                    <button
                      type="button"
                      className="s3-btn-secondary"
                      onClick={() => startEditService(item)}
                    >
                      {tx(language, 'Edit', 'Sửa')}
                    </button>
                    {(item.status === 'DRAFT' || item.status === 'REJECTED') && (
                      <button
                        type="button"
                        className="s3-btn-primary"
                        disabled={busy}
                        onClick={() => void handleSubmitService(item)}
                      >
                        {tx(language, 'Submit for review', 'Gửi duyệt')}
                      </button>
                    )}
                    <button
                      type="button"
                      className="s3-btn-danger"
                      disabled={busy}
                      onClick={() => void handleArchiveService(item)}
                    >
                      {tx(language, 'Archive', 'Lưu trữ')}
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
