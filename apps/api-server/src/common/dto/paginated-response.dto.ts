export class PaginatedResponseDto<T> {
  data: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;

  constructor(params: {
    data: T[];
    totalCount: number;
    page: number;
    pageSize: number;
  }) {
    this.data = params.data;
    this.totalCount = params.totalCount;
    this.page = params.page;
    this.pageSize = params.pageSize;
    this.totalPages =
      params.totalCount === 0
        ? 0
        : Math.ceil(params.totalCount / params.pageSize);
  }
}
