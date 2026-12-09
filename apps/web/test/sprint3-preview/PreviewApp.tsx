import { useState } from 'react';
import { PlannerHeader } from '../../src/trips/PlannerHeader';
import { ExploreDiscoveryPanel } from '../../src/explore/ExploreDiscoveryPanel';
import type { ExploreLoadStatus } from '../../src/explore/ExploreDiscoveryPanel';
import {
  EMPTY_EXPLORE_FILTERS,
  EXPLORE_FIXTURE_RECORDS,
  filterDiscoveryRecords,
} from '../../src/explore/discoveryData';
import type { ExploreFilterState } from '../../src/explore/discoveryData';
import { VietnamMap } from '../../src/map/VietnamMap';
import { TripMapHeader } from '../../src/trips/TripMapHeader';
import { FeatureProvider } from '../../src/trips/FeatureNotice';
import { TripCollaborationBudget } from '../../src/sprint3/collaboration/TripCollaborationBudget';
import { DiscoveryReviewsSection } from '../../src/sprint3/reviews/DiscoveryReviewsSection';
import { Profile } from '../../src/trips/Profile';
import { AdminDashboard } from '../../src/sprint3/admin/AdminDashboard';
import {
  fixtureProviderProfile,
  fixturePublicReviews,
  fixtureReviewSummary,
} from '../../src/sprint3/fixtures';
import type { ProviderProfile, ReviewSummaryStatus } from '../../src/sprint3/types';
import type { User } from '../../src/api';
import { I18nProvider } from '../../src/i18n/I18nContext';
import { useI18n } from '../../src/i18n/useI18n';
import { tx } from '../../src/i18n/sprint3Translations';

type PreviewSection = 'explore' | 'collab' | 'reviews' | 'profile' | 'admin';

const demoTrip = {
  id: 'trip-preview-1',
  title: 'Hành trình Đà Nẵng – Hội An',
  destination: 'Đà Nẵng · Hội An',
  role: 'OWNER',
  budget: '5000000',
};

function Sprint3PreviewContent() {
  const { language } = useI18n();
  const [section, setSection] = useState<PreviewSection>('explore');
  const [expanded, setExpanded] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filters, setFilters] = useState<ExploreFilterState>(EMPTY_EXPLORE_FILTERS);
  const [loadStatus, setLoadStatus] = useState<ExploreLoadStatus>('ready');
  const [previewRole, setPreviewRole] = useState<'OWNER' | 'EDITOR' | 'VIEWER'>('OWNER');
  const [summaryMode, setSummaryMode] = useState<ReviewSummaryStatus>('AVAILABLE');
  const [failUpload, setFailUpload] = useState(false);
  const [simulateConflict, setSimulateConflict] = useState(false);
  const [adminAccess, setAdminAccess] = useState(true);
  const [previewProviders, setPreviewProviders] = useState<ProviderProfile[]>([
    fixtureProviderProfile,
  ]);

  function handleProviderSubmitted(submitted: ProviderProfile) {
    setPreviewProviders((prev) => {
      const exists = prev.some((item) => item.id === submitted.id);
      return exists
        ? prev.map((item) => (item.id === submitted.id ? submitted : item))
        : [submitted, ...prev];
    });
  }

  const demoUser: User = {
    id: 'preview-user-1',
    email: adminAccess ? 'admin@vivu.local' : 'traveler@vivu.local',
    displayName: adminAccess ? tx(language, 'ViVu Admin', 'Quản trị ViVu') : 'Minh Anh',
    role: adminAccess ? 'ADMIN' : 'TRAVELER',
  };

  const filtered = filterDiscoveryRecords(EXPLORE_FIXTURE_RECORDS, filters);
  const pins = filtered.map((item) => ({
    id: item.id,
    name: item.name,
    lat: item.lat,
    lng: item.lng,
  }));

  const previewSummary =
    summaryMode === 'AVAILABLE'
      ? fixtureReviewSummary
      : {
          ...fixtureReviewSummary,
          status: summaryMode,
          overview: [],
          pros: [],
          cons: [],
          notableDetails: [],
          analyzedDistinctReviews: 0,
        };

  return (
    <FeatureProvider>
      <div
        className="trip-shell"
        style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}
      >
        <PlannerHeader
          user={demoUser}
          activePage={
            section === 'explore'
              ? 'explore'
              : section === 'profile'
                ? 'profile'
                : section === 'admin'
                  ? 'admin'
                  : 'trips'
          }
          onPlanner={() => setSection('collab')}
          onOpen={() => undefined}
          onNavigate={(page) => {
            if (page === 'explore') setSection('explore');
            if (page === 'profile') setSection('profile');
            if (page === 'admin') setSection('admin');
          }}
        />
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            padding: '8px 20px',
            background: '#eef5f0',
            borderBottom: '1px solid #d4e3d9',
            fontSize: '0.82rem',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
            <strong>Sprint 3 Preview:</strong>
            {(
              [
                ['explore', tx(language, '3A · Explore Map', '3A · Bản đồ Khám phá')],
                ['collab', tx(language, '3B · Members & VND', '3B · Thành viên & VND')],
                ['reviews', tx(language, '3C · Reviews & Summary', '3C · Đánh giá & Tóm tắt')],
                ['profile', tx(language, '3D · Profile & Business', '3D · Hồ sơ & Doanh nghiệp')],
                ['admin', tx(language, '3D · Management', '3D · Quản lý')],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={section === id ? 'explore-chip explore-chip--active' : 'explore-chip'}
                onClick={() => setSection(id)}
              >
                {label}
              </button>
            ))}
          </div>

          {section === 'explore' && (
            <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
              <span>{tx(language, 'Test state:', 'Trạng thái thử:')}</span>
              {(['ready', 'loading', 'error'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={
                    loadStatus === mode ? 'explore-chip explore-chip--active' : 'explore-chip'
                  }
                  onClick={() => setLoadStatus(mode)}
                >
                  {mode === 'ready'
                    ? tx(language, 'Ready', 'Bình thường')
                    : mode === 'loading'
                      ? tx(language, 'Loading', 'Đang tải')
                      : tx(language, 'Error', 'Lỗi')}
                </button>
              ))}
            </div>
          )}

          {section === 'collab' && (
            <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
              <span>{tx(language, 'Role:', 'Thử vai trò:')}</span>
              {(['OWNER', 'EDITOR', 'VIEWER'] as const).map((role) => (
                <button
                  key={role}
                  type="button"
                  className={
                    previewRole === role ? 'explore-chip explore-chip--active' : 'explore-chip'
                  }
                  onClick={() => setPreviewRole(role)}
                >
                  {role}
                </button>
              ))}
            </div>
          )}

          {section === 'reviews' && (
            <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
              <span>{tx(language, 'Summary:', 'Tóm tắt:')}</span>
              {(['AVAILABLE', 'NO_REVIEWS', 'UNAVAILABLE'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={
                    summaryMode === mode ? 'explore-chip explore-chip--active' : 'explore-chip'
                  }
                  onClick={() => setSummaryMode(mode)}
                >
                  {mode}
                </button>
              ))}
              <button
                type="button"
                className={
                  failUpload ? 'explore-chip explore-chip--allergy-active' : 'explore-chip'
                }
                onClick={() => setFailUpload((prev) => !prev)}
              >
                {failUpload
                  ? tx(language, 'Simulating upload error', 'Đang giả lập lỗi upload')
                  : tx(language, 'Simulate upload error', 'Giả lập lỗi upload')}
              </button>
            </div>
          )}

          {(section === 'profile' || section === 'admin') && (
            <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className={
                  simulateConflict ? 'explore-chip explore-chip--allergy-active' : 'explore-chip'
                }
                onClick={() => setSimulateConflict((prev) => !prev)}
              >
                {simulateConflict
                  ? tx(language, 'Simulating 409 conflict', 'Đang giả lập xung đột 409')
                  : tx(language, 'Simulate 409 conflict', 'Giả lập xung đột phiên bản 409')}
              </button>
              {section === 'admin' && (
                <button
                  type="button"
                  className={adminAccess ? 'explore-chip explore-chip--active' : 'explore-chip'}
                  onClick={() => setAdminAccess((prev) => !prev)}
                >
                  {adminAccess
                    ? tx(language, 'Access: Admin', 'Quyền: Admin')
                    : tx(language, 'Access: Non-Admin (403)', 'Quyền: Non-Admin (403)')}
                </button>
              )}
            </div>
          )}
        </div>

        {section === 'explore' && (
          <main className="discovery-map" aria-label="Explore map" style={{ flex: 1 }}>
            <VietnamMap
              showSearch={false}
              hideSidebar
              leftPadding={expanded ? 840 : 448}
              discoveryPins={pins}
              selectedPinId={selectedId}
              onSelectPin={(id) => setSelectedId(id)}
            />
            <ExploreDiscoveryPanel
              header={
                <TripMapHeader
                  disabled
                  summary={{
                    title: tx(language, 'Explore Vietnam', 'Khám phá Việt Nam'),
                    destination: 'Đà Nẵng · Hội An · Hạ Long',
                    dayCount: 3,
                    timezone: 'Asia/Ho_Chi_Minh',
                  }}
                  activeView="recommended"
                />
              }
              records={EXPLORE_FIXTURE_RECORDS}
              filters={filters}
              onFiltersChange={setFilters}
              expanded={expanded}
              onExpandedChange={setExpanded}
              selectedRecordId={selectedId}
              onSelectRecord={setSelectedId}
              loadStatus={loadStatus}
              onRetry={() => setLoadStatus('ready')}
            />
          </main>
        )}

        {section === 'collab' && (
          <TripCollaborationBudget
            trip={demoTrip}
            currentUserRole={previewRole}
            onBack={() => setSection('explore')}
          />
        )}

        {section === 'reviews' && (
          <main className="planner-page" style={{ maxWidth: '860px' }}>
            <section className="panel">
              <h1>
                {tx(
                  language,
                  'Quán Cơm Nhà Hội An — Reviews & Summary',
                  'Quán Cơm Nhà Hội An — Đánh giá & Tóm tắt',
                )}
              </h1>
              <DiscoveryReviewsSection
                key={`${summaryMode}-${failUpload}`}
                recordId="rec-hoian-com-nha"
                recordName="Quán Cơm Nhà Hội An"
                initialReviewPage={
                  summaryMode === 'NO_REVIEWS'
                    ? { reviews: [], count: 0, averageRating: null }
                    : fixturePublicReviews
                }
                initialSummary={previewSummary}
                simulateUploadError={failUpload}
              />
            </section>
          </main>
        )}

        {section === 'profile' && (
          <Profile
            key={`profile-${simulateConflict}`}
            user={demoUser}
            tripCount={1}
            onTrips={() => setSection('collab')}
            useLiveApi={false}
            simulateConflict={simulateConflict}
            providerProfile={previewProviders[0]}
            onProviderSubmitted={handleProviderSubmitted}
          />
        )}

        {section === 'admin' && (
          <AdminDashboard
            key={`admin-${adminAccess}-${simulateConflict}`}
            isAdmin={adminAccess}
            initialProviders={previewProviders}
            simulateStaleConflict={simulateConflict}
          />
        )}
      </div>
    </FeatureProvider>
  );
}

export function Sprint3ExplorePreview() {
  return (
    <I18nProvider initialLanguage="vi">
      <Sprint3PreviewContent />
    </I18nProvider>
  );
}
