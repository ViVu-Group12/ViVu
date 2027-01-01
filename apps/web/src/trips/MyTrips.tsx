import { useState } from 'react';
import type { User } from '../api';
import type { PlannerTrip } from './types';
import { tripCover, tripDates, tripStatus } from './presentation';
import arrow from '../assets/planner/arrow-right.svg';
import { useFeatureNotice } from './futureFeature';
import { JoinTripByCode } from '../collaboration/JoinTripByCode';
import type { TripMemberRecord } from '../collaboration/api';
import { useI18n } from '../i18n/useI18n';

export function MyTrips({
  trips,
  activeTripId,
  user,
  busy,
  saving,
  error,
  notice,
  onNew,
  onOpen,
  onEdit,
  onDelete,
  onRefresh,
  onJoined,
  onExpired,
}: {
  trips: PlannerTrip[];
  activeTripId?: string | null;
  user?: User;
  busy: boolean;
  saving: boolean;
  error: string;
  notice: string;
  onNew: () => void;
  onOpen: (trip: PlannerTrip) => void;
  onEdit: (trip: PlannerTrip) => void;
  onDelete: (trip: PlannerTrip) => void;
  onRefresh: () => void;
  onJoined?: (member: TripMemberRecord) => Promise<void> | void;
  onExpired?: () => void;
}) {
  const showFeature = useFeatureNotice();
  const { language, pick } = useI18n();
  const [tab, setTab] = useState<'upcoming' | 'completed' | 'saved'>('upcoming');
  const [joinOpen, setJoinOpen] = useState(false);
  const upcoming = trips.filter((t) => tripStatus(t) !== 'Completed'),
    completed = trips.filter((t) => tripStatus(t) === 'Completed');
  const list = tab === 'completed' ? completed : upcoming;
  const localizeStatus = (status: string) =>
    status === 'Active Trip'
      ? pick('Active Trip', 'Đang diễn ra')
      : status === 'Completed'
        ? pick('Completed', 'Đã hoàn thành')
        : pick('Upcoming', 'Sắp tới');
  const localizeRole = (role: string) =>
    role === 'OWNER'
      ? pick('Owner', 'Chủ nhóm')
      : role === 'EDITOR'
        ? pick('Editor', 'Biên tập')
        : role === 'VIEWER'
          ? pick('Viewer', 'Chỉ xem')
          : pick('Member', 'Thành viên');
  return (
    <main className="planner-page my-trips-page" lang={language}>
      <div className="planner-page-heading">
        <div>
          <h1>{pick('My Trips', 'Chuyến đi của tôi')}</h1>
          <p>
            {pick(
              'Manage your upcoming itineraries, shared group budgets and saved stops.',
              'Quản lý lịch trình sắp tới, ngân sách nhóm và các điểm dừng đã lưu.',
            )}
          </p>
        </div>
        <div className="planner-heading-actions">
          <button
            type="button"
            className="planner-secondary"
            aria-expanded={joinOpen}
            onClick={() => setJoinOpen((open) => !open)}
            disabled={saving}
          >
            {pick('Join with Code', 'Tham gia bằng mã')}
          </button>
          <button className="planner-primary" onClick={onNew} disabled={saving}>
            {pick('+ Plan New Trip', '+ Tạo chuyến đi mới')}
          </button>
        </div>
      </div>
      {joinOpen && (
        <JoinTripByCode
          onJoined={async (member) => {
            await onJoined?.(member);
          }}
          onExpired={onExpired}
          onClose={() => setJoinOpen(false)}
        />
      )}
      <div className="planner-tabs-stats">
        <div
          className="planner-tabs"
          role="tablist"
          aria-label={pick('Trip lists', 'Danh sách chuyến đi')}
        >
          <button role="tab" aria-selected={tab === 'upcoming'} onClick={() => setTab('upcoming')}>
            {pick(`Upcoming (${upcoming.length})`, `Sắp tới (${upcoming.length})`)}
          </button>
          <button
            role="tab"
            aria-selected={tab === 'completed'}
            onClick={() => setTab('completed')}
          >
            {pick(`Completed (${completed.length})`, `Đã hoàn thành (${completed.length})`)}
          </button>
          <button role="tab" aria-selected={tab === 'saved'} onClick={() => showFeature('saved')}>
            {pick('Saved Places', 'Địa điểm đã lưu')}
          </button>
        </div>
        <div className="planner-stats">
          <span>
            {user?.displayName ?? pick('Traveler', 'Du khách')} ·{' '}
            {user?.role === 'ADMIN' ? pick('Admin', 'Quản trị viên') : pick('Traveler', 'Du khách')}
          </span>
          <small>
            {pick(
              `${trips.length} Trips · Budget not set`,
              `${trips.length} Chuyến đi · Chưa đặt ngân sách`,
            )}
          </small>
        </div>
      </div>
      {error && (
        <div className="planner-error" role="alert">
          {error}
          <button onClick={onRefresh} disabled={busy}>
            {pick('Try again', 'Thử lại')}
          </button>
        </div>
      )}
      {notice && (
        <p className="planner-notice" role="status">
          {notice}
        </p>
      )}
      {busy ? (
        <div
          className="planner-trip-grid"
          role="status"
          aria-label={pick('Loading trips', 'Đang tải chuyến đi')}
        >
          {[0, 1, 2].map((i) => (
            <div key={i} className="planner-loading-card" />
          ))}
        </div>
      ) : tab === 'saved' ? (
        <div className="planner-empty">
          <h2>{pick('Keep your favorite places close', 'Lưu giữ các địa điểm yêu thích')}</h2>
          <p>
            {pick(
              'Saved places will be available with discovery.',
              'Địa điểm đã lưu sẽ có sẵn cùng tính năng khám phá.',
            )}
          </p>
        </div>
      ) : list.length ? (
        <div className="planner-trip-grid">
          {list.map((trip, i) => {
            const status = tripStatus(trip);
            const owner = trip.role === 'OWNER' || trip.ownerId === user?.id;
            const isActive = Boolean(activeTripId) && trip.id === activeTripId;
            return (
              <article
                key={trip.id}
                className={`planner-trip-card ${isActive ? 'planner-trip-card--active' : ''}`}
              >
                <div className="planner-trip-cover">
                  <img src={tripCover(trip, i)} alt="" />
                  <span
                    className={`planner-trip-status ${status === 'Active Trip' ? 'is-active' : status === 'Completed' ? 'is-completed' : ''}`}
                  >
                    {localizeStatus(status)}
                  </span>
                  {owner && (
                    <details className="planner-trip-menu">
                      <summary
                        aria-label={pick(`Actions for ${trip.title}`, `Thao tác cho ${trip.title}`)}
                      >
                        ⋯
                      </summary>
                      <div>
                        <button onClick={() => onEdit(trip)} disabled={saving}>
                          {pick('Edit', 'Sửa')}
                        </button>
                        <button onClick={() => onDelete(trip)} disabled={saving}>
                          {pick('Delete', 'Xóa')}
                        </button>
                      </div>
                    </details>
                  )}
                </div>
                <div className="planner-trip-content">
                  <div>
                    <h2>{trip.title}</h2>
                    <p className="planner-trip-dates">{tripDates(trip)}</p>
                  </div>
                  <div className="planner-trip-metadata">
                    <div>
                      <span>
                        {trip.memberCount ?? '—'}{' '}
                        {trip.memberCount === 1
                          ? pick('Traveler', 'Du khách')
                          : pick('Travelers', 'Du khách')}{' '}
                        ·{' '}
                        {trip.role
                          ? localizeRole(trip.role)
                          : owner
                            ? pick('Owner', 'Chủ nhóm')
                            : pick('Member', 'Thành viên')}
                      </span>
                      <small>
                        {trip.activityCount ?? '—'} {pick('stops planned', 'điểm dừng đã lên lịch')}
                      </small>
                    </div>
                    <div>
                      <small>{pick('Group Budget', 'Ngân sách nhóm')}</small>
                      <strong>{pick('Not set', 'Chưa đặt')}</strong>
                    </div>
                  </div>
                  <div className="planner-trip-buttons">
                    <button
                      className={isActive ? 'planner-outline' : 'planner-primary'}
                      onClick={() => onOpen(trip)}
                      disabled={saving}
                    >
                      {pick('Open Map', 'Mở bản đồ')}
                    </button>
                    <button className="planner-secondary" onClick={() => showFeature('group')}>
                      {pick('Group & VND', 'Nhóm & VND')}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="planner-empty">
          <h2>
            {tab === 'completed'
              ? pick('No completed trips yet', 'Chưa có chuyến đi hoàn thành')
              : pick('Your next adventure starts here', 'Hành trình tiếp theo bắt đầu tại đây')}
          </h2>
          <p>
            {tab === 'completed'
              ? pick(
                  'Your past trips will appear here.',
                  'Các chuyến đi trước đây của bạn sẽ hiển thị tại đây.',
                )
              : pick(
                  'Plan a new trip to start building your itinerary.',
                  'Tạo chuyến đi mới để bắt đầu xây dựng lịch trình.',
                )}
          </p>
          <button className="planner-primary" onClick={onNew}>
            {pick('Start planning', 'Bắt đầu lập kế hoạch')}
          </button>
        </div>
      )}
      <div className="planner-group-banner">
        <div>
          <strong>
            {pick('Planning with friends or family?', 'Lên kế hoạch cùng bạn bè hoặc gia đình?')}
          </strong>
          <p>
            {pick(
              'Invite group members with a 6-character code to co-edit your map schedule and split expenses automatically in VND.',
              'Mời thành viên bằng mã 6 ký tự để cùng chỉnh sửa lịch trình bản đồ và chia chi phí tự động bằng VND.',
            )}
          </p>
        </div>
        <button className="planner-primary" onClick={() => showFeature('group')}>
          {pick('Manage Group', 'Quản lý nhóm')}
          <img src={arrow} alt="" />
        </button>
      </div>
    </main>
  );
}
