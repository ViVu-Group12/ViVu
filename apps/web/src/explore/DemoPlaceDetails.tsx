import type { RefObject } from 'react';
import type { DemoPlace } from './demoPlaces';
import { DemoDiscoveryReviews } from './DemoDiscoveryReviews';
import { exploreKindTranslations, exploreTranslations, t, tx } from './demoDetailTranslations';
import type { Language } from './demoDetailTranslations';

function getKindLabel(kind: DemoPlace['kind'], language: Language) {
  return t(language, exploreKindTranslations[kind]);
}

function formatVnd(value: number) {
  return new Intl.NumberFormat('vi-VN').format(value) + ' VND';
}

function formatRecordPrice(record: DemoPlace, language: Language) {
  return 'indicativeNightlyPriceVnd' in record
    ? tx(
        language,
        `From ${formatVnd(record.indicativeNightlyPriceVnd)} / night`,
        `Từ ${formatVnd(record.indicativeNightlyPriceVnd)} / đêm`,
      )
    : record.indicativePrice;
}

function formatIngredientSummary(record: DemoPlace, language: Language) {
  if (!('knownIngredients' in record) || !record.knownIngredients.length)
    return t(language, exploreTranslations.unknownInfo);
  const ingredients = record.knownIngredients.join(', ');
  return record.ingredientKnowledge === 'PARTIAL'
    ? `${ingredients} (${t(language, exploreTranslations.partialIngredientNote)})`
    : ingredients;
}

function formatCrossContactSummary(_record: DemoPlace, language: Language) {
  return t(language, exploreTranslations.unknownInfo);
}

export function DemoPlaceDetails({
  selectedRecord,
  language,
  heading,
  onBack,
  onAddPlace,
}: {
  selectedRecord: DemoPlace;
  language: Language;
  heading: RefObject<HTMLHeadingElement>;
  onBack: () => void;
  onAddPlace?: (place: { name: string }) => void;
}) {
  return (
    <div
      className="explore-detail"
      aria-label={tx(
        language,
        `Details for ${selectedRecord.name}`,
        `Chi tiết ${selectedRecord.name}`,
      )}
    >
      <div className="explore-detail-toolbar">
        <button type="button" className="explore-back-btn" onClick={onBack}>
          {t(language, exploreTranslations.back)}
        </button>
        <span className="explore-kind-badge">{getKindLabel(selectedRecord.kind, language)}</span>
        {onAddPlace && (
          <button
            className="planner-primary"
            type="button"
            onClick={() => onAddPlace(selectedRecord)}
          >
            {tx(language, 'Add to Trip', 'Thêm vào chuyến đi')}
          </button>
        )}
      </div>
      {selectedRecord.photoUrls?.[0] ? (
        <img
          className="explore-detail-photo"
          src={selectedRecord.photoUrls[0]}
          alt={selectedRecord.name}
        />
      ) : (
        <div className="explore-photo-fallback">{t(language, exploreTranslations.noPhoto)}</div>
      )}
      <h2 className="explore-detail-title" tabIndex={-1} ref={heading}>
        {selectedRecord.name}
      </h2>
      <p className="explore-state-box">
        {tx(
          language,
          'Demo place · Sample prices, ingredients and contacts',
          'Địa điểm mẫu · Giá, thành phần và liên hệ chỉ để minh họa',
        )}
      </p>
      <p className="explore-detail-meta">
        {selectedRecord.region} · {selectedRecord.address}
      </p>
      <p className="explore-detail-desc">{selectedRecord.description}</p>
      <div className="explore-detail-section">
        <h3>{t(language, exploreTranslations.basicInfoHeading)}</h3>
        <dl className="explore-facts">
          <div>
            <dt>{t(language, exploreTranslations.placeType)}</dt>
            <dd>{getKindLabel(selectedRecord.kind, language)}</dd>
          </div>
          <div>
            <dt>{t(language, exploreTranslations.address)}</dt>
            <dd>{selectedRecord.address}</dd>
          </div>
          <div>
            <dt>{t(language, exploreTranslations.indicativePrice)}</dt>
            <dd>{formatRecordPrice(selectedRecord, language)}</dd>
          </div>
          <div>
            <dt>{t(language, exploreTranslations.dataSource)}</dt>
            <dd>{tx(language, 'Demo data', 'Dữ liệu mẫu')}</dd>
          </div>
        </dl>
      </div>
      <div className="explore-detail-section explore-safety-box">
        <h3>{t(language, exploreTranslations.safetyHeading)}</h3>
        <dl className="explore-facts">
          <div>
            <dt>{t(language, exploreTranslations.ingredients)}</dt>
            <dd>{formatIngredientSummary(selectedRecord, language)}</dd>
          </div>
          <div>
            <dt>{t(language, exploreTranslations.crossContact)}</dt>
            <dd>{formatCrossContactSummary(selectedRecord, language)}</dd>
          </div>
        </dl>
      </div>
      {'menuItems' in selectedRecord && selectedRecord.menuItems.length > 0 && (
        <div className="explore-detail-section">
          <h3>{t(language, exploreTranslations.menuHeading)}</h3>
          <ul className="explore-menu-list">
            {selectedRecord.menuItems.map((item) => (
              <li key={item.name}>
                <span>{item.name}</span>
                <strong>{formatVnd(item.priceVnd)}</strong>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="explore-detail-section">
        <h3>{t(language, exploreTranslations.contactHeading)}</h3>
        {'websiteUrl' in selectedRecord || 'phone' in selectedRecord ? (
          <div className="explore-contact-links">
            {'websiteUrl' in selectedRecord && (
              <span className="explore-link-btn" aria-disabled="true">
                {t(language, exploreTranslations.openWebsite)}
              </span>
            )}
            {'phone' in selectedRecord && (
              <span className="explore-link-btn secondary" aria-disabled="true">
                {t(language, exploreTranslations.callPrefix)} {selectedRecord.phone}
              </span>
            )}
          </div>
        ) : (
          <p className="explore-muted">{t(language, exploreTranslations.noDirectContact)}</p>
        )}
        <small className="explore-muted">
          {t(language, exploreTranslations.directContactDisclaimer)}
        </small>
      </div>
      <p className="explore-muted">
        {tx(
          language,
          'Sample reviews and contacts for this demo.',
          'Đánh giá và thông tin liên hệ mẫu trong bản demo.',
        )}
      </p>
      <DemoDiscoveryReviews
        key={selectedRecord.id}
        recordId={selectedRecord.id}
        recordName={selectedRecord.name}
        language={language}
      />{' '}
    </div>
  );
}
