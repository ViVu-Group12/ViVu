import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { api, ApiFailure, post } from '../api';
import './provider-profile.css';

type Language = 'English' | 'Tiếng Việt';
type Status = 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED';
type Fields = {
  businessName: string;
  address: string;
  contactEmail: string;
  websiteUrl: string;
  phone: string;
  photos: string;
};
type Profile = Omit<Fields, 'websiteUrl' | 'phone' | 'photos'> & {
  websiteUrl: string | null;
  phone: string | null;
  photoUrls?: string[];
  status: Status;
  version: number;
  lastDecisionReason: string | null;
};
type Notice =
  | 'saved'
  | 'submitted'
  | 'loadError'
  | 'validation'
  | 'requiredFields'
  | 'invalidEmail'
  | 'conflict'
  | 'requestError'
  | 'expired'
  | 'tooLarge';

const path = '/providers/profile';
const emptyFields: Fields = {
  businessName: '',
  address: '',
  contactEmail: '',
  websiteUrl: '',
  phone: '',
  photos: '',
};
const statuses: Record<Status, [string, string]> = {
  DRAFT: ['Draft', 'Bản nháp'],
  PENDING: ['Pending review', 'Đang chờ duyệt'],
  APPROVED: ['Approved', 'Đã duyệt'],
  REJECTED: ['Rejected', 'Bị từ chối'],
};
const notices: Record<Notice, [string, string]> = {
  saved: ['Business profile saved.', 'Đã lưu hồ sơ doanh nghiệp.'],
  submitted: ['Business profile submitted for review.', 'Đã gửi hồ sơ doanh nghiệp để duyệt.'],
  loadError: [
    'Could not load your business profile. Please try again.',
    'Không thể tải hồ sơ doanh nghiệp. Vui lòng thử lại.',
  ],
  requiredFields: [
    'Enter the business name, address, and contact email.',
    'Hãy nhập tên doanh nghiệp, địa chỉ và email liên hệ.',
  ],
  invalidEmail: ['Enter a valid contact email.', 'Hãy nhập email liên hệ hợp lệ.'],
  validation: [
    'Check the contact details and provide up to 20 HTTPS photo links, one per line.',
    'Kiểm tra thông tin liên hệ và nhập tối đa 20 liên kết ảnh HTTPS, mỗi dòng một liên kết.',
  ],
  conflict: [
    'The saved profile has changed. Reload it before saving or submitting again.',
    'Hồ sơ đã thay đổi. Hãy tải lại hồ sơ trước khi lưu hoặc gửi lại.',
  ],
  requestError: [
    'Could not update your business profile. Please try again.',
    'Không thể cập nhật hồ sơ doanh nghiệp. Vui lòng thử lại.',
  ],
  tooLarge: [
    'This profile is too large. Shorten or remove some photo links and save again.',
    'Hồ sơ quá lớn. Hãy rút ngắn hoặc bỏ bớt liên kết ảnh rồi lưu lại.',
  ],
  expired: [
    'Your session has expired. Sign in again to continue.',
    'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại để tiếp tục.',
  ],
};

function fieldsFrom(profile: Profile | null): Fields {
  if (!profile) return emptyFields;
  return {
    businessName: profile.businessName,
    address: profile.address,
    contactEmail: profile.contactEmail,
    websiteUrl: profile.websiteUrl ?? '',
    phone: profile.phone ?? '',
    photos: (profile.photoUrls ?? []).join('\n'),
  };
}

function validUrl(value: string, protocols: string[]) {
  try {
    const url = new URL(value);
    return protocols.includes(url.protocol) && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function ProviderProfileForm({
  language,
  onExpired,
}: {
  language: Language;
  onExpired?: () => void;
}) {
  const vi = language === 'Tiếng Việt';
  const label = (en: string, vietnamese: string) => (vi ? vietnamese : en);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [fields, setFields] = useState<Fields>(emptyFields);
  const [loadVersion, reload] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void api<Profile>(path, { signal: controller.signal })
      .then((result) => {
        if (controller.signal.aborted) return;
        setProfile(result);
        setFields(fieldsFrom(result));
        setLoaded(true);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        if (error instanceof ApiFailure && error.status === 404) {
          setProfile(null);
          setFields(emptyFields);
          setLoaded(true);
        } else if (error instanceof ApiFailure && error.status === 401) {
          setNotice('expired');
          onExpired?.();
        } else {
          setNotice('loadError');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [loadVersion, onExpired]);

  const dirty = Object.entries(fieldsFrom(profile)).some(
    ([key, value]) => fields[key as keyof Fields] !== value,
  );
  const conflict = notice === 'conflict';

  function retry() {
    setLoaded(false);
    setLoading(true);
    setNotice(null);
    reload((current) => current + 1);
  }

  function change(key: keyof Fields, value: string) {
    setFields((current) => ({ ...current, [key]: value }));
    if (!conflict) setNotice(null);
  }

  function handleError(error: unknown) {
    if (error instanceof ApiFailure) {
      if (error.status === 401) {
        setNotice('expired');
        onExpired?.();
        return;
      }
      if (error.status === 409 || error.status === 404) {
        setNotice('conflict');
        return;
      }
      if (error.status === 413) {
        setNotice('tooLarge');
        return;
      }
      if (error.status === 400) {
        setNotice('validation');
        return;
      }
    }
    setNotice('requestError');
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!loaded || busy || conflict) return;
    if (!fields.businessName.trim() || !fields.address.trim() || !fields.contactEmail.trim()) {
      setNotice('requiredFields');
      return;
    }
    const contactEmail = event.currentTarget.elements.namedItem('contactEmail');
    if (contactEmail instanceof HTMLInputElement && contactEmail.validity.typeMismatch) {
      setNotice('invalidEmail');
      contactEmail.focus();
      return;
    }
    const photoUrls = fields.photos
      .split(/\r?\n/)
      .map((url) => url.trim())
      .filter(Boolean);
    const websiteUrl = fields.websiteUrl.trim();
    const phone = fields.phone.trim();
    if (
      (websiteUrl && !validUrl(websiteUrl, ['http:', 'https:'])) ||
      (phone && (!/^\+?[\d() .-]{5,32}$/.test(phone) || phone.replace(/\D/g, '').length < 5)) ||
      photoUrls.length > 20 ||
      photoUrls.some((url) => !validUrl(url, ['https:']))
    ) {
      setNotice('validation');
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const draft = {
        businessName: fields.businessName.trim(),
        address: fields.address.trim(),
        contactEmail: fields.contactEmail.trim(),
        websiteUrl: websiteUrl || null,
        phone: phone || null,
        photoUrls,
      };
      const saved = profile
        ? await api<Profile>(path, {
            method: 'PATCH',
            body: JSON.stringify({ ...draft, expectedVersion: profile.version }),
          })
        : await post<Profile>(path, draft);
      setProfile(saved);
      setFields(fieldsFrom(saved));
      setNotice('saved');
    } catch (error) {
      handleError(error);
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    if (!loaded || profile?.status !== 'DRAFT' || dirty || busy || conflict) return;
    setBusy(true);
    setNotice(null);
    try {
      const submitted = await post<Profile>(`${path}/submission`, {
        expectedVersion: profile.version,
      });
      setProfile(submitted);
      setFields(fieldsFrom(submitted));
      setNotice('submitted');
    } catch (error) {
      handleError(error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className="planner-surface provider-profile-form"
      aria-labelledby="provider-profile-title"
      lang={vi ? 'vi' : 'en'}
    >
      <header className="provider-profile-header">
        <h2 id="provider-profile-title">
          {label('Business Profile & Verification', 'Hồ sơ doanh nghiệp & Xác minh')}
        </h2>
        {profile && (
          <span className="provider-profile-status" data-state={profile.status}>
            {statuses[profile.status][vi ? 1 : 0]}
          </span>
        )}
      </header>
      {loading && (
        <p role="status">{label('Loading business profile…', 'Đang tải hồ sơ doanh nghiệp…')}</p>
      )}
      {notice && (
        <p role={notice === 'saved' || notice === 'submitted' ? 'status' : 'alert'}>
          {notices[notice][vi ? 1 : 0]}
        </p>
      )}
      {(notice === 'loadError' || conflict) && (
        <button type="button" className="planner-outline" onClick={retry}>
          {conflict
            ? label(
                'Reload profile and discard unsaved changes',
                'Tải lại hồ sơ và bỏ thay đổi chưa lưu',
              )
            : label('Try again', 'Thử lại')}
        </button>
      )}
      {loaded && (
        <>
          {profile?.status === 'REJECTED' && profile.lastDecisionReason && (
            <p>
              <strong>{label('Rejection reason', 'Lý do từ chối')}</strong> ·{' '}
              {profile.lastDecisionReason}
            </p>
          )}
          <form noValidate onSubmit={(event) => void save(event)}>
            <fieldset disabled={busy || conflict}>
              <div className="provider-profile-fields">
                <label className="provider-profile-full">
                  {label('Business name *', 'Tên doanh nghiệp *')}
                  <input
                    required
                    maxLength={200}
                    value={fields.businessName}
                    onChange={(event) => change('businessName', event.target.value)}
                  />
                </label>
                <label className="provider-profile-full">
                  {label('Business address *', 'Địa chỉ doanh nghiệp *')}
                  <input
                    required
                    maxLength={500}
                    value={fields.address}
                    onChange={(event) => change('address', event.target.value)}
                  />
                </label>
                <label>
                  {label('Contact email *', 'Email liên hệ *')}
                  <input
                    type="email"
                    name="contactEmail"
                    required
                    maxLength={254}
                    value={fields.contactEmail}
                    onChange={(event) => change('contactEmail', event.target.value)}
                  />
                </label>
                <label>
                  {label('Phone', 'Số điện thoại')}
                  <input
                    type="tel"
                    maxLength={32}
                    value={fields.phone}
                    onChange={(event) => change('phone', event.target.value)}
                  />
                </label>
                <label className="provider-profile-full">
                  {label('Website (optional)', 'Website (không bắt buộc)')}
                  <input
                    type="url"
                    value={fields.websiteUrl}
                    onChange={(event) => change('websiteUrl', event.target.value)}
                  />
                </label>
                <label className="provider-profile-full">
                  {label(
                    'Photos (optional, 1 HTTPS URL per line)',
                    'Liên kết ảnh HTTPS (không bắt buộc, mỗi dòng một liên kết)',
                  )}
                  <textarea
                    rows={2}
                    placeholder="https://cdn.example.com/photo-1.jpg"
                    value={fields.photos}
                    onChange={(event) => change('photos', event.target.value)}
                  />
                </label>
              </div>
              {dirty && profile && profile.status !== 'DRAFT' && (
                <p>
                  {label(
                    'Saving changes returns the application to Draft. Submit it again when ready.',
                    'Lưu thay đổi sẽ đưa hồ sơ về bản nháp. Hãy gửi duyệt lại khi sẵn sàng.',
                  )}
                </p>
              )}
              <div className="provider-profile-actions">
                <button className="planner-primary" type="submit" disabled={!dirty}>
                  {label('Save business profile', 'Lưu hồ sơ doanh nghiệp')}
                </button>
                {profile?.status === 'DRAFT' && (
                  <button
                    className="planner-outline"
                    type="button"
                    disabled={dirty}
                    onClick={() => void submit()}
                  >
                    {label('Submit for review', 'Gửi duyệt hồ sơ')}
                  </button>
                )}
              </div>
            </fieldset>
          </form>
        </>
      )}
    </section>
  );
}
