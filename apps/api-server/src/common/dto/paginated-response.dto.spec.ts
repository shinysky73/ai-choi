import { PaginatedResponseDto } from './paginated-response.dto.js';

describe('PaginatedResponseDto', () => {
  it('should calculate totalPages correctly', () => {
    const result = new PaginatedResponseDto({
      data: [1, 2, 3],
      totalCount: 25,
      page: 1,
      pageSize: 10,
    });

    expect(result.totalCount).toBe(25);
    expect(result.page).toBe(1);
    expect(result.pageSize).toBe(10);
    expect(result.totalPages).toBe(3);
    expect(result.data).toEqual([1, 2, 3]);
  });

  it('should return 0 totalPages when totalCount is 0', () => {
    const result = new PaginatedResponseDto({
      data: [],
      totalCount: 0,
      page: 1,
      pageSize: 10,
    });

    expect(result.totalPages).toBe(0);
    expect(result.data).toEqual([]);
  });

  it('should handle exact division', () => {
    const result = new PaginatedResponseDto({
      data: [],
      totalCount: 20,
      page: 2,
      pageSize: 10,
    });

    expect(result.totalPages).toBe(2);
  });
});
