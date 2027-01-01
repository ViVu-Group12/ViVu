import type { User } from '../api';
import { useI18n } from '../i18n/useI18n';

export function Profile({
  user,
  tripCount,
  onTrips,
  onProvider,
  onAdmin,
  onLogout,
  signingOut,
  onEditName,
}: {
  user?: User;
  tripCount: number;
  onTrips: () => void;
  onProvider?: () => void;
  onAdmin?: () => void;
  onLogout?: () => void;
  signingOut?: boolean;
  onEditName?: () => void;
  onExpired?: () => void;
}) {
  const { language, setLanguage, pick } = useI18n();
  const isAdmin = user?.role === 'ADMIN';
  const isProvider = user?.role === 'PROVIDER';
  const initials = (user?.displayName ?? 'Traveler')
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0])
    .join('')
    .toUpperCase();
  return (
    <main className="planner-page profile-page">
      <div className="planner-page-heading">
        <div>
          <h1>Account &amp; Travel Preferences</h1>
          <p>Manage your account and choose the interface language for this browser.</p>
        </div>
        <button className="profile-signout" onClick={onLogout} disabled={signingOut}>
          {signingOut ? 'Signing out…' : 'Sign Out'}
        </button>
      </div>
      <div className="profile-grid">
        <aside className="planner-surface profile-card">
          <span className="profile-avatar">{initials}</span>
          <h2>{user?.displayName ?? 'Traveler'}</h2>
          <p>{user?.email}</p>
          <span className="planner-chip">
            {user?.role === 'ADMIN' ? 'Admin' : isProvider ? 'Provider' : 'Traveler'}
          </span>
          <div className="profile-counts">
            <div>
              <strong>{tripCount}</strong>
              <small>Trips</small>
            </div>
            <div>
              <strong>—</strong>
              <small>Reviews</small>
            </div>
            <div>
              <strong>—</strong>
              <small>Saved</small>
            </div>
          </div>
          <button className="planner-primary" onClick={onTrips}>
            View My Trips ({tripCount})
          </button>
        </aside>
        <section className="planner-surface profile-preferences">
          <h2>Personal Information</h2>
          {onEditName && (
            <button className="profile-signout" disabled={signingOut} onClick={onEditName}>
              Edit display name
            </button>
          )}
          <div className="profile-fields">
            <label>
              Full name
              <input value={user?.displayName ?? ''} readOnly />
            </label>
            <label>
              Email address
              <input value={user?.email ?? ''} readOnly />
            </label>
          </div>
          <h3>Regional &amp; Budget Settings</h3>
          <div className="profile-settings-row">
            <fieldset>
              <legend>Default Currency</legend>
              <div>
                <strong className="profile-currency">VND (₫)</strong>
              </div>
            </fieldset>
            <fieldset>
              <legend>Interface Language</legend>
              <div>
                {(['en', 'vi'] as const).map((value) => (
                  <button
                    type="button"
                    key={value}
                    lang={value}
                    aria-pressed={language === value}
                    onClick={() => setLanguage(value)}
                  >
                    {value === 'vi' ? 'Tiếng Việt' : 'English'}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
          {isAdmin
            ? onAdmin && (
                <div className="profile-provider-shortcut">
                  <div>
                    <h3>{pick('Admin Management', 'Quản trị hệ thống')}</h3>
                    <p>
                      {pick(
                        'Review partner applications, approve or moderate service listings, and manage public reviews.',
                        'Duyệt hồ sơ đối tác, kiểm duyệt danh sách dịch vụ và quản lý đánh giá công khai.',
                      )}
                    </p>
                  </div>
                  <button type="button" className="planner-primary" onClick={onAdmin}>
                    {pick('Open Admin Management', 'Mở trang Quản trị')}
                  </button>
                </div>
              )
            : onProvider && (
                <div className="profile-provider-shortcut">
                  <div>
                    <h3>
                      {isProvider
                        ? pick('Provider Portal', 'Cổng đối tác')
                        : pick('Become a Provider', 'Trở thành đối tác')}
                    </h3>
                    <p>
                      {isProvider
                        ? pick(
                            'Manage your business profile, verification status, and published service listings in the dedicated Provider Portal.',
                            'Quản lý hồ sơ doanh nghiệp, trạng thái xác minh và danh sách dịch vụ tại Cổng đối tác riêng.',
                          )
                        : pick(
                            'Register your restaurant or hotel on ViVu, track verification status, and manage service listings in a dedicated workspace.',
                            'Đăng ký nhà hàng hoặc khách sạn trên ViVu, theo dõi trạng thái duyệt và quản lý dịch vụ trong không gian riêng.',
                          )}
                    </p>
                  </div>
                  <button type="button" className="planner-primary" onClick={onProvider}>
                    {isProvider
                      ? pick('Open Provider Portal', 'Mở Cổng đối tác')
                      : pick('Become a Provider', 'Đăng ký đối tác')}
                  </button>
                </div>
              )}
        </section>
      </div>
    </main>
  );
}
