import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateCustomerDto } from './create-customer.dto.js';

describe('CreateCustomerDto', () => {
  const validData = {
    customerName: 'ABC주식회사',
    businessNumber: '123-45-67890',
    email: 'admin@abc.com',
    phone: '02-1234-5678',
  };

  const toDto = (data: Record<string, unknown>) =>
    plainToInstance(CreateCustomerDto, data);

  it('should pass with valid data', async () => {
    const dto = toDto(validData);
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should fail when customerName is empty', async () => {
    const dto = toDto({ ...validData, customerName: '' });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('should fail with invalid businessNumber format', async () => {
    const dto = toDto({ ...validData, businessNumber: '12345' });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'businessNumber')).toBe(true);
  });

  it('should accept valid businessNumber format xxx-xx-xxxxx', async () => {
    const dto = toDto({ ...validData, businessNumber: '000-00-00000' });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should fail with invalid email', async () => {
    const dto = toDto({ ...validData, email: 'not-email' });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'email')).toBe(true);
  });

  it('should fail when phone is missing', async () => {
    const { phone, ...noPhone } = validData;
    const dto = toDto(noPhone);
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'phone')).toBe(true);
  });

  it('should accept optional address and description', async () => {
    const dto = toDto({
      ...validData,
      address: '서울시 강남구',
      description: '주요 고객사',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });
});
