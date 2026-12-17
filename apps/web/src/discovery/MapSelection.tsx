import { safeUrl } from '../explore/sharedDiscoveryState';
import type { SearchItem } from '../../../api/src/discovery/types';
const embedKey = import.meta.env.VITE_GOOGLE_MAPS_EMBED_KEY?.trim();
function externalDirections(place: SearchItem) {
  const url = new URL('https://www.google.com/maps/dir/');
  url.searchParams.set('api', '1');
  url.searchParams.set('destination', [place.name, place.address ?? place.region].join(' '));
  if (place.provider === 'GOOGLE')
    url.searchParams.set('destination_place_id', place.id.slice('google:'.length));
  return url.href;
}

function embedPlace(place: SearchItem) {
  if (!embedKey || !place.mapsUrl) return undefined;
  const url = new URL('https://www.google.com/maps/embed/v1/place');
  url.searchParams.set('key', embedKey);
  url.searchParams.set(
    'q',
    place.provider === 'GOOGLE'
      ? 'place_id:' + place.id.slice('google:'.length)
      : [place.name, place.address ?? place.region].join(', '),
  );
  return url.href;
}

export function MapSelection({
  selected,
  onUseArea,
}: {
  selected: SearchItem;
  onUseArea: (region: string) => void;
}) {
  const embed = embedPlace(selected);
  return (
    <aside aria-label="Map selection" className="discovery-selection-map">
      <p>
        <strong>{selected.name}</strong>
        <br />
        {selected.address ?? selected.region}
      </p>
      {embed && (
        <iframe
          title={'Map of ' + selected.name}
          src={embed}
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      )}
      <div className="discovery-links">
        <a href={safeUrl(selected.mapsUrl)} target="_blank" rel="noreferrer">
          {selected.id.startsWith("goong:")?"Open in Goong Maps":"Open on Google Maps"}
        </a>
        <a href={externalDirections(selected)} target="_blank" rel="noreferrer">
          Open directions
        </a>
        <button className="secondary" type="button" onClick={() => onUseArea(selected.region)}>
          Use area in Trip form
        </button>
      </div>
    </aside>
  );
}
