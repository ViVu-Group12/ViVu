import type { MenuAllergy } from '../../../api/src/discovery/types';
import './menu-warning.css';

const vietnamese: Record<string, string> = {
  peanut: 'đậu phộng',
  almond: 'hạnh nhân',
  cashew: 'hạt điều',
  walnut: 'óc chó',
  'tree nut': 'hạt cây',
  shrimp: 'tôm',
  crab: 'cua',
  crustacean: 'giáp xác',
  mollusc: 'nhuyễn thể',
  fish: 'cá',
  egg: 'trứng',
  milk: 'sữa',
  soy: 'đậu nành',
  wheat: 'lúa mì',
  sesame: 'mè',
  seafood: 'hải sản',
  shellfish: 'động vật có vỏ',
};

export function MenuWarning({
  profile,
  vi = false,
  dishIndex,
}: {
  profile?: MenuAllergy;
  vi?: boolean;
  dishIndex?: number;
}) {
  if (!profile) return null;
  const label = (key: string) => (vi ? (vietnamese[key] ?? key) : key);
  if (dishIndex !== undefined) {
    const mentions = profile.evidence.filter((e) => e.dishIndex === dishIndex);
    return (
      <small className="menu-evidence">
        {mentions.length
          ? mentions
              .map(
                (e) =>
                  (e.confidence === 'REVIEW' ? (vi ? 'Cần kiểm tra · ' : 'Needs review · ') : '') +
                  label(e.allergen) +
                  ' (“' +
                  e.excerpt +
                  '”)',
              )
              .join(' · ')
          : vi
            ? 'Chưa rõ thành phần'
            : 'Ingredients unknown'}
      </small>
    );
  }
  return (
    <div className="menu-warning">
      {profile.knownAllergens.length > 0 && (
        <strong>
          {vi ? 'Thực đơn có nhắc đến' : 'Menu mentions'}:{' '}
          {profile.knownAllergens.map(label).join(', ')}
        </strong>
      )}
      {profile.possibleAllergens.length > 0 && (
        <div>
          {vi ? 'Có thể có, cần kiểm tra' : 'Possible, needs review'}:{' '}
          {profile.possibleAllergens.map(label).join(', ')}
        </div>
      )}
      <div>
        {vi
          ? 'Chưa xác minh. Hỏi nhà hàng về thành phần và nguy cơ tiếp xúc chéo.'
          : 'Unverified. Ask the restaurant about ingredients and cross-contact.'}
      </div>
    </div>
  );
}
