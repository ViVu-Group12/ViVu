import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ExploreDiscoveryPanel } from '../src/explore/ExploreDiscoveryPanel';
import { I18nProvider } from '../src/i18n/I18nContext';
import {
  EMPTY_EXPLORE_FILTERS,
  EXPLORE_FIXTURE_RECORDS,
  filterDiscoveryRecords,
} from '../src/explore/discoveryData';
import type { ExploreFilterState } from '../src/explore/discoveryData';

function ExploreHarness() {
  const [filters, setFilters] = useState<ExploreFilterState>(EMPTY_EXPLORE_FILTERS);
  const [expanded, setExpanded] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const filtered = filterDiscoveryRecords(EXPLORE_FIXTURE_RECORDS, filters);
  return (
    <I18nProvider initialLanguage="vi">
      <div>
        <ExploreDiscoveryPanel
          records={EXPLORE_FIXTURE_RECORDS}
          filters={filters}
          onFiltersChange={setFilters}
          expanded={expanded}
          onExpandedChange={setExpanded}
          selectedRecordId={selectedId}
          onSelectRecord={setSelectedId}
        />
        <div aria-label="Ghim bản đồ">
          {filtered.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-label={`Ghim bản đồ ${item.name}`}
              onClick={() => setSelectedId(item.id)}
            >
              {item.name}
            </button>
          ))}
        </div>
      </div>
    </I18nProvider>
  );
}

describe('Expanded Explore panel flow', () => {
  it('expands, filters list and map pins, preserves filters on collapse, opens Details and goes back', () => {
    render(<ExploreHarness />);

    // 1. Expand left panel
    fireEvent.click(screen.getByRole('button', { name: 'Mở rộng panel Explore' }));
    expect(screen.getByRole('group', { name: 'Loại địa điểm' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Ăn uống và dị ứng' })).toBeInTheDocument();

    // 2. Select place kind & allergen exclusion chips
    fireEvent.click(screen.getByRole('button', { name: 'Nhà hàng' }));
    fireEvent.click(screen.getByRole('button', { name: 'Dị ứng hải sản' }));

    // Hải Sản Bé Mặn is excluded; Quán Cơm Nhà Hội An stays in both list and map pins
    expect(screen.getByRole('heading', { name: 'Quán Cơm Nhà Hội An' })).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Hải Sản Bé Mặn Đà Nẵng' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Ghim bản đồ Quán Cơm Nhà Hội An' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Ghim bản đồ Hải Sản Bé Mặn Đà Nẵng' }),
    ).not.toBeInTheDocument();

    // 3. Collapse panel and verify active filters remain preserved
    fireEvent.click(screen.getByRole('button', { name: 'Thu gọn panel Explore' }));
    expect(screen.getByRole('button', { name: 'Nhà hàng ×' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Dị ứng hải sản ×' })).toBeInTheDocument();

    // 4. Open Details via card button and verify explicit "Chưa có thông tin"
    fireEvent.click(screen.getByRole('button', { name: 'Chi tiết' }));
    expect(screen.getByRole('heading', { name: 'Quán Cơm Nhà Hội An' })).toBeInTheDocument();
    expect(screen.getByText('Chưa có thông tin')).toBeInTheDocument();

    // 5. Click Quay lại and verify active filters are still kept
    fireEvent.click(screen.getByRole('button', { name: '← Quay lại' }));
    expect(screen.getByRole('button', { name: 'Nhà hàng ×' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Dị ứng hải sản ×' })).toBeInTheDocument();
  });

  it('interprets natural-language search into editable filters before applying', () => {
    render(<ExploreHarness />);
    fireEvent.change(screen.getByRole('searchbox', { name: 'Tìm kiếm địa điểm Việt Nam' }), {
      target: { value: 'Nhà hàng Đà Nẵng, dị ứng sữa, bất dung nạp gluten' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Tìm kiếm' }));

    expect(screen.getByRole('region', { name: 'Bộ lọc hệ thống suy ra' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Bỏ bộ lọc suy ra Dị ứng sữa' })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Bỏ bộ lọc suy ra Bất dung nạp gluten' }),
    ).toBeInTheDocument();

    // Edit inferred filters before applying
    fireEvent.click(screen.getByRole('button', { name: 'Bỏ bộ lọc suy ra Dị ứng sữa' }));
    fireEvent.click(screen.getByRole('button', { name: 'Áp dụng bộ lọc' }));

    expect(screen.getByRole('button', { name: 'Bất dung nạp gluten ×' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Dị ứng sữa ×' })).not.toBeInTheDocument();
  });

  it('renders loading, empty, and error states cleanly in both Vietnamese and English', () => {
    const onRetry = vi.fn();
    const { rerender } = render(
      <I18nProvider initialLanguage="vi">
        <ExploreDiscoveryPanel
          records={EXPLORE_FIXTURE_RECORDS}
          filters={EMPTY_EXPLORE_FILTERS}
          onFiltersChange={vi.fn()}
          expanded={false}
          onExpandedChange={vi.fn()}
          selectedRecordId={null}
          onSelectRecord={vi.fn()}
          loadStatus="loading"
        />
      </I18nProvider>,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Đang tải danh sách địa điểm…');

    rerender(
      <I18nProvider initialLanguage="vi">
        <ExploreDiscoveryPanel
          records={EXPLORE_FIXTURE_RECORDS}
          filters={EMPTY_EXPLORE_FILTERS}
          onFiltersChange={vi.fn()}
          expanded={false}
          onExpandedChange={vi.fn()}
          selectedRecordId={null}
          onSelectRecord={vi.fn()}
          loadStatus="error"
          onRetry={onRetry}
        />
      </I18nProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    rerender(
      <I18nProvider initialLanguage="vi">
        <ExploreDiscoveryPanel
          records={[]}
          filters={{ ...EMPTY_EXPLORE_FILTERS, kinds: ['HOTEL'] }}
          onFiltersChange={vi.fn()}
          expanded={false}
          onExpandedChange={vi.fn()}
          selectedRecordId={null}
          onSelectRecord={vi.fn()}
          loadStatus="ready"
        />
      </I18nProvider>,
    );
    expect(screen.getByText('Không có địa điểm phù hợp')).toBeInTheDocument();

    rerender(
      <I18nProvider key="en" initialLanguage="en">
        <ExploreDiscoveryPanel
          records={[]}
          filters={{ ...EMPTY_EXPLORE_FILTERS, kinds: ['HOTEL'] }}
          onFiltersChange={vi.fn()}
          expanded
          onExpandedChange={vi.fn()}
          selectedRecordId={null}
          onSelectRecord={vi.fn()}
          loadStatus="ready"
        />
      </I18nProvider>,
    );
    expect(screen.getByText('No matching places')).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Place type' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Seafood allergy' })).toBeInTheDocument();
  });
});
