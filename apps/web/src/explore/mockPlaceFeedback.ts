import type { PublicReviewPage, ReviewSummary } from '../sprint3/types';

export type PlaceKind = 'DESTINATION' | 'FOOD' | 'RESTAURANT' | 'HOTEL';

export type MockPlaceFeedback = {
  rating: number;
  reviewPage: PublicReviewPage;
  summary: ReviewSummary;
};

type LocalizedEntry = {
  rating: number;
  reviews: { id: string; rating: number; content: string; submittedAt: string }[];
  overview: { text: string; refs: { reviewId: string; excerpt: string }[] };
  pros: { text: string; aspect: string; refs: { reviewId: string; excerpt: string }[] }[];
  cons: { text: string; aspect: string; refs: { reviewId: string; excerpt: string }[] }[];
};

const byPlaceName: Record<string, { vi: LocalizedEntry; en: LocalizedEntry }> = {
  'Bảo tàng Điêu khắc Chăm Đà Nẵng': {
    vi: {
      rating: 4.7,
      reviews: [
        {
          id: 'sample-cham-1',
          rating: 5,
          content:
            'Bộ sưu tập điêu khắc Chăm rất ấn tượng, không gian yên tĩnh và nhiều hiện vật nguyên bản.',
          submittedAt: '2026-12-10T09:30:00Z',
        },
        {
          id: 'sample-cham-2',
          rating: 4,
          content:
            'Giá vé hợp lý, vị trí ngay trung tâm. Một số phòng trưng bày buổi trưa hơi ấm, nên đi buổi sáng.',
          submittedAt: '2026-12-14T13:15:00Z',
        },
      ],
      overview: {
        text: 'Khách đánh giá cao giá trị lịch sử và vị trí thuận tiện; nên ghé buổi sáng để thoải mái hơn.',
        refs: [
          { reviewId: 'sample-cham-1', excerpt: 'Bộ sưu tập điêu khắc Chăm rất ấn tượng' },
          { reviewId: 'sample-cham-2', excerpt: 'buổi trưa hơi ấm, nên đi buổi sáng' },
        ],
      },
      pros: [
        {
          text: 'Hiện vật phong phú, không gian yên tĩnh và giá vé hợp lý.',
          aspect: 'exhibits',
          refs: [{ reviewId: 'sample-cham-1', excerpt: 'nhiều hiện vật nguyên bản' }],
        },
      ],
      cons: [
        {
          text: 'Một số phòng trưng bày có thể hơi nóng vào buổi trưa.',
          aspect: 'comfort',
          refs: [{ reviewId: 'sample-cham-2', excerpt: 'phòng trưng bày buổi trưa hơi ấm' }],
        },
      ],
    },
    en: {
      rating: 4.7,
      reviews: [
        {
          id: 'sample-cham-1',
          rating: 5,
          content:
            'Remarkable Cham sculpture collection in a calm central gallery with well-preserved originals.',
          submittedAt: '2026-12-10T09:30:00Z',
        },
        {
          id: 'sample-cham-2',
          rating: 4,
          content:
            'Fair ticket price and easy riverfront location. Some halls get warm around midday, so mornings are best.',
          submittedAt: '2026-12-14T13:15:00Z',
        },
      ],
      overview: {
        text: 'Travelers praise the heritage collection and central location; morning visits are more comfortable.',
        refs: [
          { reviewId: 'sample-cham-1', excerpt: 'Remarkable Cham sculpture collection' },
          { reviewId: 'sample-cham-2', excerpt: 'Some halls get warm around midday' },
        ],
      },
      pros: [
        {
          text: 'Authentic sculpture collection, calm setting, and fair admission.',
          aspect: 'exhibits',
          refs: [{ reviewId: 'sample-cham-1', excerpt: 'well-preserved originals' }],
        },
      ],
      cons: [
        {
          text: 'Certain gallery rooms feel warm around midday.',
          aspect: 'comfort',
          refs: [{ reviewId: 'sample-cham-2', excerpt: 'warm around midday' }],
        },
      ],
    },
  },
  'Meat Plus Hồ Tây': {
    vi: {
      rating: 4.6,
      reviews: [
        {
          id: 'sample-meat-1',
          rating: 5,
          content:
            'Thịt bò nướng mềm, banchan và rau ăn kèm đa dạng, nhân viên hỗ trợ nướng nhiệt tình.',
          submittedAt: '2026-12-18T19:00:00Z',
        },
        {
          id: 'sample-meat-2',
          rating: 4,
          content:
            'Chất lượng đồ ăn ổn định nhưng cuối tuần buổi tối rất đông, nên đặt bàn hoặc đi sớm.',
          submittedAt: '2026-12-20T20:10:00Z',
        },
      ],
      overview: {
        text: 'Được khen về chất lượng thịt nướng và món ăn kèm; giờ tối cuối tuần thường phải chờ bàn.',
        refs: [
          {
            reviewId: 'sample-meat-1',
            excerpt: 'Thịt bò nướng mềm, banchan và rau ăn kèm đa dạng',
          },
          { reviewId: 'sample-meat-2', excerpt: 'cuối tuần buổi tối rất đông' },
        ],
      },
      pros: [
        {
          text: 'Thịt nướng chất lượng, nhiều rau và banchan ăn kèm.',
          aspect: 'food',
          refs: [{ reviewId: 'sample-meat-1', excerpt: 'nhân viên hỗ trợ nướng nhiệt tình' }],
        },
      ],
      cons: [
        {
          text: 'Đông khách vào buổi tối cuối tuần, dễ phải chờ bàn.',
          aspect: 'crowd',
          refs: [{ reviewId: 'sample-meat-2', excerpt: 'rất đông, nên đặt bàn hoặc đi sớm' }],
        },
      ],
    },
    en: {
      rating: 4.6,
      reviews: [
        {
          id: 'sample-meat-1',
          rating: 5,
          content:
            'Tender grilled beef, generous banchan and fresh greens, with attentive grill service.',
          submittedAt: '2026-12-18T19:00:00Z',
        },
        {
          id: 'sample-meat-2',
          rating: 4,
          content:
            'Consistent BBQ quality, though weekend evenings get crowded so arriving early helps.',
          submittedAt: '2026-12-20T20:10:00Z',
        },
      ],
      overview: {
        text: 'Diners highlight the grilled beef and side dishes, while noting busy weekend evenings.',
        refs: [
          { reviewId: 'sample-meat-1', excerpt: 'Tender grilled beef, generous banchan' },
          { reviewId: 'sample-meat-2', excerpt: 'weekend evenings get crowded' },
        ],
      },
      pros: [
        {
          text: 'Quality grilled cuts with plenty of side dishes and helpful staff.',
          aspect: 'food',
          refs: [{ reviewId: 'sample-meat-1', excerpt: 'attentive grill service' }],
        },
      ],
      cons: [
        {
          text: 'Busy during weekend dinner peak hours.',
          aspect: 'crowd',
          refs: [{ reviewId: 'sample-meat-2', excerpt: 'arriving early helps' }],
        },
      ],
    },
  },
  'Mì Quảng 1A Hải Phòng': {
    vi: {
      rating: 4.6,
      reviews: [
        {
          id: 'sample-mq-1',
          rating: 5,
          content: 'Nước dùng đậm vị đặc trưng Đà Nẵng, phục vụ nhanh và hợp khẩu vị.',
          submittedAt: '2026-12-12T08:15:00Z',
        },
        {
          id: 'sample-mq-2',
          rating: 4,
          content:
            'Giờ sáng cuối tuần khá đông khách địa phương; nếu dị ứng đậu phộng nhớ dặn trước.',
          submittedAt: '2026-12-16T09:00:00Z',
        },
      ],
      overview: {
        text: 'Quán mì Quảng quen thuộc với hương vị đậm đà; lưu ý giờ cao điểm và hỏi rõ topping dị ứng.',
        refs: [
          { reviewId: 'sample-mq-1', excerpt: 'Nước dùng đậm vị đặc trưng' },
          { reviewId: 'sample-mq-2', excerpt: 'dị ứng đậu phộng nhớ dặn trước' },
        ],
      },
      pros: [
        {
          text: 'Hương vị chuẩn địa phương, lên món nhanh.',
          aspect: 'food',
          refs: [{ reviewId: 'sample-mq-1', excerpt: 'phục vụ nhanh' }],
        },
      ],
      cons: [
        {
          text: 'Đông khách sáng cuối tuần; cần chủ động trao đổi về đậu phộng/mè.',
          aspect: 'crowd',
          refs: [{ reviewId: 'sample-mq-2', excerpt: 'khá đông khách địa phương' }],
        },
      ],
    },
    en: {
      rating: 4.6,
      reviews: [
        {
          id: 'sample-mq-1',
          rating: 5,
          content: 'Classic Da Nang style broth with quick table service and balanced toppings.',
          submittedAt: '2026-12-12T08:15:00Z',
        },
        {
          id: 'sample-mq-2',
          rating: 4,
          content:
            'Gets busy on weekend mornings; ask staff beforehand if avoiding peanuts or sesame.',
          submittedAt: '2026-12-16T09:00:00Z',
        },
      ],
      overview: {
        text: 'Well-liked for authentic Mi Quang flavor and fast service; expect busy mornings.',
        refs: [
          { reviewId: 'sample-mq-1', excerpt: 'Classic Da Nang style broth' },
          { reviewId: 'sample-mq-2', excerpt: 'ask staff beforehand if avoiding peanuts' },
        ],
      },
      pros: [
        {
          text: 'Traditional local broth and quick service.',
          aspect: 'food',
          refs: [{ reviewId: 'sample-mq-1', excerpt: 'quick table service' }],
        },
      ],
      cons: [
        {
          text: 'Crowded weekend mornings; confirm toppings for allergies.',
          aspect: 'crowd',
          refs: [{ reviewId: 'sample-mq-2', excerpt: 'busy on weekend mornings' }],
        },
      ],
    },
  },
  'InterContinental Danang Sun Peninsula Resort': {
    vi: {
      rating: 4.9,
      reviews: [
        {
          id: 'sample-ic-1',
          rating: 5,
          content:
            'Kiến trúc ấn tượng trên bán đảo Sơn Trà, tầm nhìn hướng biển rất đẹp và riêng tư.',
          submittedAt: '2026-12-11T15:00:00Z',
        },
        {
          id: 'sample-ic-2',
          rating: 5,
          content:
            'Dịch vụ chu đáo nhưng vị trí xa trung tâm nên cần tính thêm thời gian di chuyển.',
          submittedAt: '2026-12-19T11:20:00Z',
        },
      ],
      overview: {
        text: 'Nổi bật về không gian nghỉ dưỡng riêng tư và dịch vụ; cách trung tâm một quãng chạy xe.',
        refs: [
          { reviewId: 'sample-ic-1', excerpt: 'tầm nhìn hướng biển rất đẹp và riêng tư' },
          { reviewId: 'sample-ic-2', excerpt: 'vị trí xa trung tâm' },
        ],
      },
      pros: [
        {
          text: 'Thiết kế đẹp, bãi biển riêng tư và dịch vụ tận tình.',
          aspect: 'ambience',
          refs: [{ reviewId: 'sample-ic-1', excerpt: 'Kiến trúc ấn tượng trên bán đảo Sơn Trà' }],
        },
      ],
      cons: [
        {
          text: 'Khá xa trung tâm thành phố nên tốn thêm thời gian đi lại.',
          aspect: 'location',
          refs: [{ reviewId: 'sample-ic-2', excerpt: 'cần tính thêm thời gian di chuyển' }],
        },
      ],
    },
    en: {
      rating: 4.9,
      reviews: [
        {
          id: 'sample-ic-1',
          rating: 5,
          content:
            'Striking architecture tucked on Son Tra Peninsula with calm, private bay views.',
          submittedAt: '2026-12-11T15:00:00Z',
        },
        {
          id: 'sample-ic-2',
          rating: 5,
          content: 'Attentive hospitality, though located a drive away from downtown Da Nang.',
          submittedAt: '2026-12-19T11:20:00Z',
        },
      ],
      overview: {
        text: 'Praised for architecture, privacy, and service; plan extra travel time to downtown.',
        refs: [
          { reviewId: 'sample-ic-1', excerpt: 'private bay views' },
          { reviewId: 'sample-ic-2', excerpt: 'a drive away from downtown' },
        ],
      },
      pros: [
        {
          text: 'Scenic peninsula setting and polished hospitality.',
          aspect: 'ambience',
          refs: [{ reviewId: 'sample-ic-1', excerpt: 'Striking architecture' }],
        },
      ],
      cons: [
        {
          text: 'Distance from the city center requires longer transfers.',
          aspect: 'location',
          refs: [{ reviewId: 'sample-ic-2', excerpt: 'drive away from downtown' }],
        },
      ],
    },
  },
};

function defaultEntry(
  kind: PlaceKind,
  name: string,
  region: string,
  language: 'en' | 'vi',
): LocalizedEntry {
  if (language === 'vi') {
    const noun =
      kind === 'HOTEL'
        ? 'không gian lưu trú và vị trí thuận tiện'
        : kind === 'DESTINATION'
          ? 'cảnh quan đặc trưng và trải nghiệm tham quan'
          : 'hương vị địa phương và chất lượng phục vụ';
    const watch =
      kind === 'HOTEL'
        ? 'nên xác nhận trước giờ nhận phòng và chính sách hủy trực tiếp với khách sạn'
        : kind === 'DESTINATION'
          ? 'khá đông vào khung giờ cao điểm cuối tuần'
          : 'nên hỏi trực tiếp về nguyên liệu dị ứng và thời gian chờ giờ cao điểm';
    return {
      rating: kind === 'HOTEL' ? 4.7 : kind === 'DESTINATION' ? 4.6 : 4.5,
      reviews: [
        {
          id: 'sample-1',
          rating: 5,
          content: `${name} tại ${region} nổi bật với ${noun}.`,
          submittedAt: '2026-12-08T09:00:00Z',
        },
        {
          id: 'sample-2',
          rating: 4,
          content: `Trải nghiệm nhìn chung tốt; lưu ý ${watch}.`,
          submittedAt: '2026-12-15T14:30:00Z',
        },
      ],
      overview: {
        text: `Đánh giá mẫu cho ${name}: điểm cộng về ${noun}, lưu ý ${watch}.`,
        refs: [
          { reviewId: 'sample-1', excerpt: noun },
          { reviewId: 'sample-2', excerpt: watch },
        ],
      },
      pros: [
        {
          text: `Nổi bật với ${noun}.`,
          aspect: 'experience',
          refs: [{ reviewId: 'sample-1', excerpt: noun }],
        },
      ],
      cons: [
        {
          text: watch.charAt(0).toUpperCase() + watch.slice(1) + '.',
          aspect: 'planning',
          refs: [{ reviewId: 'sample-2', excerpt: watch }],
        },
      ],
    };
  }
  const noun =
    kind === 'HOTEL'
      ? 'comfortable rooms and convenient access'
      : kind === 'DESTINATION'
        ? 'memorable scenery and easy exploration'
        : 'local flavor and friendly service';
  const watch =
    kind === 'HOTEL'
      ? 'confirm check-in times and rates directly with the property'
      : kind === 'DESTINATION'
        ? 'peak weekend hours can get busy'
        : 'confirm allergens directly and expect queues during peak hours';
  return {
    rating: kind === 'HOTEL' ? 4.7 : kind === 'DESTINATION' ? 4.6 : 4.5,
    reviews: [
      {
        id: 'sample-1',
        rating: 5,
        content: `${name} in ${region} stands out for ${noun}.`,
        submittedAt: '2026-12-08T09:00:00Z',
      },
      {
        id: 'sample-2',
        rating: 4,
        content: `Overall a pleasant visit; note that ${watch}.`,
        submittedAt: '2026-12-15T14:30:00Z',
      },
    ],
    overview: {
      text: `Sample summary for ${name}: appreciated for ${noun}; note to ${watch}.`,
      refs: [
        { reviewId: 'sample-1', excerpt: noun },
        { reviewId: 'sample-2', excerpt: watch },
      ],
    },
    pros: [
      {
        text: `Well-regarded for ${noun}.`,
        aspect: 'experience',
        refs: [{ reviewId: 'sample-1', excerpt: noun }],
      },
    ],
    cons: [
      {
        text: watch.charAt(0).toUpperCase() + watch.slice(1) + '.',
        aspect: 'planning',
        refs: [{ reviewId: 'sample-2', excerpt: watch }],
      },
    ],
  };
}

export function getMockPlaceFeedback(
  place: { id: string; name: string; kind: PlaceKind; region: string },
  language: 'en' | 'vi',
): MockPlaceFeedback {
  const entry =
    byPlaceName[place.name]?.[language] ??
    defaultEntry(place.kind, place.name, place.region, language);
  const reviewPage: PublicReviewPage = {
    count: entry.reviews.length,
    averageRating: entry.rating,
    reviews: entry.reviews,
  };
  const summary: ReviewSummary = {
    recordId: place.id,
    status: 'AVAILABLE',
    overview: [
      {
        text: entry.overview.text,
        aspect: 'overall',
        polarity: 'MIXED',
        sourceReviewIds: entry.overview.refs.map((r) => r.reviewId),
        sourceReferences: entry.overview.refs,
      },
    ],
    pros: entry.pros.map((item) => ({
      text: item.text,
      aspect: item.aspect,
      polarity: 'POSITIVE',
      sourceReviewIds: item.refs.map((r) => r.reviewId),
      sourceReferences: item.refs,
    })),
    cons: entry.cons.map((item) => ({
      text: item.text,
      aspect: item.aspect,
      polarity: 'NEGATIVE',
      sourceReviewIds: item.refs.map((r) => r.reviewId),
      sourceReferences: item.refs,
    })),
    notableDetails: [],
    analyzedDistinctReviews: entry.reviews.length,
    coverageDescription:
      language === 'vi'
        ? `Dựa trên ${entry.reviews.length} đánh giá mẫu.`
        : `Based on ${entry.reviews.length} sample reviews.`,
    evidenceVersion: 'sample-v1',
    generatedAt: '2026-12-20T09:00:00Z',
  };
  return { rating: entry.rating, reviewPage, summary };
}
