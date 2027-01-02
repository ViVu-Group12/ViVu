import photo from '../assets/auth-background.jpg';
import logo from '../assets/auth/logo-mark.svg';
import star from '../assets/auth/star.svg';
import check from '../assets/auth/highlight-check.svg';
import { useI18n } from '../i18n/useI18n';

export function AuthBrand({ signup }: { signup: boolean }) {
  const { pick } = useI18n();
  const highlights = [
    pick(
      'Map-first exploration with interactive Day 1–3 schedule slider',
      'Khám phá trực quan trên bản đồ cùng lịch trình từng ngày linh hoạt',
    ),
    pick(
      'Shared group trips with transparent VND expense splitting',
      'Lập chuyến đi nhóm và chia chi phí VND minh bạch',
    ),
    pick(
      'Personal Trip Assistant for curated Vietnamese destinations',
      'Trợ lý chuyến đi cá nhân gợi ý các điểm đến chọn lọc tại Việt Nam',
    ),
  ];

  return (
    <aside
      className="brand-panel"
      aria-label={pick('ViVu travel inspiration', 'Cảm hứng du lịch ViVu')}
    >
      <img className="auth-photo" src={photo} alt="" />
      <div className="brand-scrim" />
      <div className="brand-content">
        <div className="brand-top">
          <a className="brand-wordmark" href="/" aria-label={pick('ViVu home', 'Trang chủ ViVu')}>
            <img src={logo} alt="" />
            <span>ViVu</span>
          </a>
          <a className="brand-back" href="/">
            {pick('← Back to Home', '← Về trang chủ')}
          </a>
        </div>
        <div className="brand-story">
          <p className="brand-kicker">
            {signup
              ? pick('START EXPLORING VIETNAM', 'BẮT ĐẦU KHÁM PHÁ VIỆT NAM')
              : pick('VIETNAM TRAVEL COMPANION', 'BẠN ĐỒNG HÀNH DU LỊCH VIỆT NAM')}
          </p>
          <h2>
            {signup
              ? pick('Discover the world,', 'Khám phá thế giới,')
              : pick('Plan every journey,', 'Lập mọi hành trình,')}
            <span>
              {signup
                ? pick('travel your way.', 'du lịch theo cách của bạn.')
                : pick('all in one map.', 'trọn vẹn trên một bản đồ.')}
            </span>
          </h2>
          <p className="brand-description">
            {signup
              ? pick(
                  'Create your account to build visual map itineraries and collaborate seamlessly with friends.',
                  'Tạo tài khoản để xây dựng lịch trình trên bản đồ trực quan và cùng bạn bè lên kế hoạch dễ dàng.',
                )
              : pick(
                  'Pick up your shared itineraries, explore curated stops, and split group expenses effortlessly.',
                  'Tiếp tục lịch trình chung, khám phá các điểm dừng chọn lọc và chia chi phí nhóm thật nhẹ nhàng.',
                )}
          </p>
          {signup && (
            <ul className="brand-highlights">
              {highlights.map((text) => (
                <li key={text}>
                  <span>
                    <img src={check} alt="" />
                  </span>
                  {text}
                </li>
              ))}
            </ul>
          )}
        </div>
        {signup ? (
          <div className="brand-snapshot">
            <p className="snapshot-title">
              {pick('DISCOVERY & MANUAL PLANNING', 'KHÁM PHÁ & LẬP LỊCH TRÌNH')}
            </p>
            <p>
              {pick(
                'Search with natural-language or manual filters, organize day-by-day itineraries, and split group expenses in VND.',
                'Tìm kiếm bằng ngôn ngữ tự nhiên hoặc bộ lọc thủ công, sắp xếp lịch trình theo ngày và chia chi phí nhóm bằng VND.',
              )}
            </p>
          </div>
        ) : (
          <div className="brand-snapshot">
            <div className="snapshot-top">
              <p className="snapshot-title">
                {pick('SAMPLE TRIP · DA NANG – HOI AN', 'CHUYẾN ĐI MẪU · ĐÀ NẴNG – HỘI AN')}
              </p>
              <span>
                <img src={star} alt="" />
                {pick('4.8 community avg', '4.8 đánh giá cộng đồng')}
              </span>
            </div>
            <blockquote>
              {pick(
                '"Having our map pins, daily schedule slider and group VND expenses in one calm workspace made planning Da Nang effortless."',
                '"Có điểm ghim bản đồ, lịch trình từng ngày và chia chi phí VND cùng một nơi giúp nhóm mình lên kế hoạch Đà Nẵng cực kỳ nhẹ nhàng."',
              )}
            </blockquote>
            <p>
              {pick(
                'Minh Tran · 3-day trip with 4 friends',
                'Minh Tran · Chuyến đi 3 ngày cùng 4 người bạn',
              )}
            </p>
          </div>
        )}
      </div>
    </aside>
  );
}
