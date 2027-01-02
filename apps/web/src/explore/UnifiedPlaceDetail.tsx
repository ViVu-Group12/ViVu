import { isCatalogPhoto } from './catalogPlace';
import { useLayoutEffect, useState } from 'react';
import type { SelectedPlace } from '../map/goong';
import { CatalogReviews } from '../reviews/CatalogReviews';
import type { CatalogPlace } from './catalogPlace';
import { exploreKindTranslations, exploreTranslations, t } from './demoDetailTranslations';
import type { Language } from './demoDetailTranslations';
import placeholder from './place-placeholder.svg';
import './unified-detail.css';

type Props = {
  place: CatalogPlace | SelectedPlace;
  /** 0 is English and 1 is Vietnamese, as in the Explore panel. */
  language: number;
  heading: React.RefObject<HTMLHeadingElement>;
  onBack: () => void;
  onAddPlace?: (place: { name: string; lat: number; lng: number }) => void;
  /** Confirmed Goong place ID of a catalog record. A Goong place already carries its own. */
  onExpired?: () => void;
  goongId?: string;
};

// Goong returns many raw types. Only these two correspond exactly to a ViVu category.
const goongKinds = new Map<string, keyof typeof exploreKindTranslations>([
  ['restaurant', 'RESTAURANT'],
  ['hotel', 'HOTEL'],
]);

function webUrl(value: string | null | undefined, protocols = ['https:', 'http:']) {
  if (!value) return null;
  try {
    return protocols.includes(new URL(value).protocol) ? value : null;
  } catch {
    return null;
  }
}

function formatVnd(value: string | number | null | undefined, language: number) {
  // An empty string would otherwise become a false price of zero.
  if (value === null || value === undefined || !/^\d+$/.test(String(value))) return null;
  return new Intl.NumberFormat(language ? 'vi-VN' : 'en-VN').format(Number(value)) + ' VND';
}

function formatDate(value: string | null, language: number) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(language ? 'vi-VN' : 'en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(date);
}

export function UnifiedPlaceDetail({
  place,
  language,
  heading,
  onBack,
  onAddPlace,
  onExpired,
  goongId,
}: Props) {
  const [failedPhotos, setFailedPhotos] = useState<string[]>([]);
  useLayoutEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [heading, place.id]);

  const locale: Language = language ? 'vi' : 'en';
  const tx = (en: string, vi: string) => (language ? vi : en);
  const unknown = tx('Unknown', 'Chưa rõ');
  const goong = 'source' in place ? place : null;
  const catalog = 'source' in place ? null : place;

  const kind = catalog?.kind ?? goongKinds.get(goong?.category ?? '');
  const photo = catalog?.photoUrls?.find(
    (url) => isCatalogPhoto(url) && !failedPhotos.includes(url),
  );
  const hasPoint =
    Number.isFinite(place.lat) &&
    Number.isFinite(place.lng) &&
    Math.abs(place.lat) <= 90 &&
    Math.abs(place.lng) <= 180;

  const ingredients = catalog?.knownIngredients ?? [];
  const allergens = catalog?.knownAllergens ?? [];
  const crossContactRecorded = catalog?.crossContactKnowledge === 'KNOWN';
  const hasSafetyInformation =
    ingredients.length > 0 || allergens.length > 0 || crossContactRecorded;
  const incomplete = ` (${t(locale, exploreTranslations.partialIngredientNote)})`;

  const menu = (catalog?.menuItems ?? []).filter((item) => item.name.trim());
  const menuApplies = Boolean(goong) || menu.length > 0 || kind === 'RESTAURANT' || kind === 'FOOD';

  const website = webUrl(catalog?.websiteUrl);
  const phone = catalog?.phone && /^\+?\d{7,15}$/.test(catalog.phone) ? catalog.phone : null;
  const goongPlaceId = goong?.id ?? goongId;
  const sources = (catalog?.evidence ?? []).filter((source) => webUrl(source.url));
  const sourceLabel = (source: CatalogPlace['evidence'][number]) => {
    if (source.sourceId.startsWith('curated:'))
      return tx('Official catalog source', 'Nguồn catalog chính thức');
    if (source.sourceId.startsWith('provider:'))
      return tx('Provider-submitted listing', 'Thông tin do nhà cung cấp gửi');
    if (source.sourceId.startsWith('goong:')) return 'Goong';
    return new URL(source.url).hostname;
  };

  return (
    <div className="explore-detail unified-detail">
      <div className="explore-detail-toolbar">
        <button className="explore-back-btn" type="button" onClick={onBack}>
          {tx('Back to results', 'Quay lại kết quả')}
        </button>
        <div className="unified-detail-actions">
          <span className="explore-kind-badge">
            {kind ? t(locale, exploreKindTranslations[kind]) : tx('Place', 'Địa điểm')}
          </span>
          {onAddPlace && (
            <button
              className="explore-add-trip"
              type="button"
              disabled={!hasPoint}
              onClick={() => onAddPlace({ name: place.name, lat: place.lat, lng: place.lng })}
            >
              {tx('Add to Trip', 'Thêm vào chuyến đi')}
            </button>
          )}
        </div>
      </div>
      {onAddPlace && !hasPoint && (
        <p className="explore-muted">
          {tx(
            'This place has no valid map position, so it cannot be added to a Trip.',
            'Địa điểm chưa có vị trí hợp lệ trên bản đồ nên không thể thêm vào chuyến đi.',
          )}
        </p>
      )}

      {photo ? (
        <img
          key={photo}
          className="explore-detail-photo"
          src={photo}
          alt={tx(`Photo of ${place.name}`, `Ảnh ${place.name}`)}
          referrerPolicy="no-referrer"
          onError={() => setFailedPhotos((current) => [...current, photo])}
        />
      ) : (
        <div className="explore-photo-fallback unified-detail-photo-fallback">
          <img className="explore-detail-photo" src={placeholder} alt="" />
          <span>{t(locale, exploreTranslations.noPhoto)}</span>
        </div>
      )}

      <div className="unified-detail-title-group">
        <h2 className="explore-detail-title" tabIndex={-1} ref={heading}>
          {place.name}
        </h2>
        <p className="explore-detail-meta">
          {[
            catalog?.region && !place.address?.includes(catalog.region) ? catalog.region : null,
            place.address || tx('Address unknown', 'Chưa rõ địa chỉ'),
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>

      <div className="explore-detail-section">
        <h3>{tx('Source & basic information', 'Nguồn & thông tin cơ bản')}</h3>
        <p className="unified-detail-notice">
          {goong
            ? tx(
                'Live map result · Prices, ingredients and contacts may be unavailable. This place is not in the ViVu catalog.',
                'Tên, địa chỉ và vị trí do Goong cung cấp. Địa điểm này chưa có trong catalog ViVu.',
              )
            : tx(
                'Information comes from the ViVu catalog. Prices are indicative and details may have changed.',
                'Thông tin lấy từ catalog ViVu. Giá chỉ để tham khảo và thông tin có thể đã thay đổi.',
              )}
        </p>
        <dl className="explore-facts">
          <div>
            <dt>{t(locale, exploreTranslations.indicativePrice)}</dt>
            <dd>{formatVnd(catalog?.indicativePrice, language) ?? unknown}</dd>
          </div>
          <div>
            <dt>{tx('Rating', 'Đánh giá')}</dt>
            <dd>{catalog?.rating ?? unknown}</dd>
          </div>
          <div>
            <dt>{tx('Source date', 'Ngày đăng nguồn')}</dt>
            <dd>{formatDate(catalog?.updatedAt ?? null, language) ?? unknown}</dd>
          </div>
        </dl>
        {goong && (
          <p className="explore-muted">
            <span>{tx('Data source: Goong', 'Nguồn dữ liệu: Goong')}</span>
            <br />
            {tx('Goong category', 'Phân loại của Goong')}: {goong.category || unknown}
          </p>
        )}
        {catalog && sources.length === 0 && (
          <p className="explore-muted">
            {tx('Source link unavailable.', 'Chưa có liên kết nguồn.')}
          </p>
        )}
        {sources.length > 0 && (
          <ul className="unified-detail-sources">
            {sources.map((source) => {
              const observed = formatDate(source.observedAt, language);
              return (
                <li key={source.sourceId}>
                  <a href={source.url} target="_blank" rel="noopener noreferrer">
                    {sourceLabel(source)}
                  </a>
                  {observed && (
                    <span className="explore-muted">
                      {tx(` · Collected ${observed}`, ` · Thu thập ngày ${observed}`)}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="explore-detail-section explore-safety-box">
        <h3>{tx('Ingredients & Allergy Safety', 'Thành phần và an toàn dị ứng')}</h3>
        <dl className="unified-detail-rows">
          <div>
            <dt>{t(locale, exploreTranslations.ingredients)}</dt>
            <dd>
              {ingredients.length
                ? ingredients.join(', ') +
                  (catalog?.ingredientKnowledge === 'KNOWN' ? '' : incomplete)
                : unknown}
            </dd>
          </div>
          <div>
            <dt>{tx('Known allergens', 'Chất gây dị ứng đã biết')}</dt>
            <dd>{allergens.length ? allergens.join(', ') : unknown}</dd>
          </div>
          <div>
            <dt>{t(locale, exploreTranslations.crossContact)}</dt>
            <dd>
              {crossContactRecorded
                ? tx(
                    'Information is recorded, but safety is not confirmed.',
                    'Có thông tin ghi nhận, nhưng chưa xác nhận an toàn.',
                  )
                : unknown}
            </dd>
          </div>
        </dl>
        <p>
          {hasSafetyInformation
            ? tx(
                'This list may not cover every allergen. Contact the establishment directly about dietary requirements.',
                'Danh sách có thể chưa đủ mọi chất gây dị ứng. Hãy liên hệ trực tiếp với cơ sở về yêu cầu ăn uống.',
              )
            : tx(
                'No information available. Contact the establishment directly about dietary requirements.',
                'Chưa có thông tin. Hãy liên hệ trực tiếp với cơ sở về yêu cầu ăn uống.',
              )}
        </p>
      </div>

      {menuApplies && (
        <div className="explore-detail-section">
          <h3>{t(locale, exploreTranslations.menuHeading)}</h3>
          {menu.length > 0 ? (
            <ul className="explore-menu-list">
              {menu.map((item, index) => (
                <li key={index}>
                  <span>{item.name}</span>
                  <strong>
                    {formatVnd(item.priceVnd, language) ??
                      item.priceReference ??
                      tx('Price unknown', 'Chưa rõ giá')}
                  </strong>
                </li>
              ))}
            </ul>
          ) : (
            <p className="explore-muted">{tx('Menu unknown.', 'Chưa rõ thực đơn.')}</p>
          )}
        </div>
      )}

      <div className="explore-detail-section">
        <h3>{tx('Contact Information', 'Thông tin liên hệ')}</h3>
        <div className="explore-contact-links">
          {website ? (
            <a
              className="explore-link-btn"
              href={website}
              target="_blank"
              rel="noopener noreferrer"
            >
              {tx('Open website', 'Mở website')}
            </a>
          ) : (
            <span className="explore-muted">
              {tx('No verified website.', 'Chưa có website đã xác minh.')}
            </span>
          )}
          {phone ? (
            <a className="explore-link-btn secondary" href={`tel:${phone}`}>
              {tx('Call', 'Gọi')} {phone}
            </a>
          ) : (
            <span className="explore-muted">
              {tx('No verified phone number.', 'Chưa có số điện thoại đã xác minh.')}
            </span>
          )}
          {goongPlaceId && (
            <a
              className="explore-link-btn secondary"
              href={`https://maps.goong.io/?pid=${encodeURIComponent(goongPlaceId)}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              {tx('Open in Goong Maps', 'Mở trong Goong Maps')}
            </a>
          )}
        </div>
        <small className="explore-muted">
          {t(locale, exploreTranslations.directContactDisclaimer)}
        </small>
      </div>

      {catalog ? (
        <CatalogReviews onExpired={onExpired} recordId={catalog.id} recordName={catalog.name} />
      ) : (
        <div className="explore-detail-section">
          <h3>{tx('Public Reviews & Summary', 'Đánh giá công khai và tóm tắt')}</h3>
          <p className="explore-muted">
            {tx(
              'ViVu reviews are unavailable for this place because it is not in the catalog.',
              'Chưa thể xem đánh giá ViVu vì địa điểm này không có trong catalog.',
            )}
          </p>
        </div>
      )}
    </div>
  );
}
