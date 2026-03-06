import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateContactDto } from './create-contact.dto.js';

describe('CreateContactDto', () => {
  const validData = {
    contactName: '김영희',
    position: '팀장',
    email: 'kim@company.com',
    phone: '010-1234-5678',
    customerIds: ['cust-1'],
  };

  const toDto = (data: Record<string, unknown>) =>
    plainToInstance(CreateContactDto, data);

  it('should pass with valid data', async () => {
    const dto = toDto(validData);
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should fail when customerIds is empty', async () => {
    const dto = toDto({ ...validData, customerIds: [] });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'customerIds')).toBe(true);
  });

  it('should fail when customerIds is missing', async () => {
    const { customerIds, ...noIds } = validData;
    const dto = toDto(noIds);
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'customerIds')).toBe(true);
  });

  it('should fail with invalid email', async () => {
    const dto = toDto({ ...validData, email: 'not-email' });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'email')).toBe(true);
  });

  it('should accept optional department and description', async () => {
    const dto = toDto({
      ...validData,
      department: 'IT팀',
      description: '주요 담당자',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });
});
