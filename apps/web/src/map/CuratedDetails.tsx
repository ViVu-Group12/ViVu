import { MenuWarning } from '../discovery/MenuWarning';
import type { SelectedPlace } from './goong';

export function CuratedDetails({ place, vi = false }: { place: SelectedPlace; vi?: boolean }) {
  if (place.source !== 'ViVu') return null;
  const menu = place.menu ?? [];
  return (
    <section className="curated-details" aria-label={vi ? 'Dữ liệu ViVu' : 'ViVu catalog'}>
      <MenuWarning profile={place.menuAllergy} vi={vi} />
      {place.photo && (
        <figure>
          <img src={place.photo.url} alt={place.name} referrerPolicy="no-referrer" />
          <figcaption>{place.photo.credit}</figcaption>
        </figure>
      )}
      {place.priceLabel && <p>{place.priceLabel}</p>}
      {menu.length > 0 && (
        <details>
          <summary>
            {vi ? 'Thực đơn' : 'Menu'} · {menu.length}
          </summary>
          <ul>
            {menu.map((item, index) => (
              <li key={index}>
                <div>
                  <small>{item.category}</small>
                  {item.name}
                  {item.description && <small>{item.description}</small>}
                  {place.menuAllergy && (
                    <MenuWarning profile={place.menuAllergy} vi={vi} dishIndex={index} />
                  )}
                </div>
                <span>
                  {item.originalPrice && <del>{item.originalPrice}</del>}
                  {item.price || (vi ? 'Chưa rõ' : 'Unknown')}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
      <small>
        {vi ? 'Giá tham khảo, có thể thay đổi.' : 'Prices are indicative and may change.'}
      </small>
      <small>
        <a href={place.sourceUrl} target="_blank" rel="noopener noreferrer">
          {vi ? 'Nguồn dữ liệu' : 'Catalog source'}
        </a>{' '}
        · {place.checkedAt}
        {!place.id.startsWith('vivu:') && !place.id.startsWith('curated:') && ' · Goong GPS'}
      </small>
    </section>
  );
}
