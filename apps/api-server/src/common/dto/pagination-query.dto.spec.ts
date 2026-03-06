import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { PaginationQueryDto } from './pagination-query.dto.js';

describe('PaginationQueryDto', () => {
  const toDto = (plain: Record<string, unknown>) =>
    plainToInstance(PaginationQueryDto, plain);

  it('should use default values when no input provided', async () => {
    const dto = toDto({});
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
    expect(dto.page).toBe(1);
    expect(dto.pageSize).toBe(10);
  });

  it('should accept valid page and pageSize', async () => {
    const dto = toDto({ page: 2, pageSize: 20 });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
    expect(dto.page).toBe(2);
    expect(dto.pageSize).toBe(20);
  });

  it('should only allow pageSize of 10, 20, or 50', async () => {
    const dto = toDto({ pageSize: 15 });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0].property).toBe('pageSize');
  });

  it('should reject page less than 1', async () => {
    const dto = toDto({ page: 0 });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0].property).toBe('page');
  });

  it('should accept optional search keyword', async () => {
    const dto = toDto({ search: '검색어' });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
    expect(dto.search).toBe('검색어');
  });
});
