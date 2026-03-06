import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { CustomerService } from './customer.service.js';
import { PrismaService } from '../prisma.service.js';

jest.mock('../prisma.service.js', () => ({
  PrismaService: jest.fn(),
}));

const mockPrismaClient = {
  customer: {
    create: jest.fn(),
    findMany: jest.fn(),
    findFirst: jest.fn(),
    findUnique: jest.fn(),
    update: jest.fn(),
    count: jest.fn(),
  },
};

const mockPrismaService = {
  client: mockPrismaClient,
};

describe('CustomerService', () => {
  let service: CustomerService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CustomerService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<CustomerService>(CustomerService);
    jest.clearAllMocks();
  });

  describe('create', () => {
    const createDto = {
      customerName: 'ABC주식회사',
      businessNumber: '123-45-67890',
      email: 'admin@abc.com',
      phone: '02-1234-5678',
    };

    it('should create a customer with ACTIVE status', async () => {
      const expected = { id: 'uuid-1', ...createDto, status: 'ACTIVE' };
      mockPrismaClient.customer.create.mockResolvedValue(expected);

      const result = await service.create(createDto, 'admin-1');

      expect(mockPrismaClient.customer.create).toHaveBeenCalledWith({
        data: { ...createDto, createdBy: 'admin-1' },
      });
      expect(result).toEqual(expected);
    });

    it('should throw ConflictException on duplicate businessNumber', async () => {
      mockPrismaClient.customer.create.mockRejectedValue({
        code: 'P2002',
        meta: { target: ['business_number'] },
      });

      await expect(service.create(createDto, 'admin-1')).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('findAll', () => {
    it('should return paginated customers excluding soft-deleted', async () => {
      const customers = [
        { id: '1', customerName: 'A', deletedAt: null },
        { id: '2', customerName: 'B', deletedAt: null },
      ];
      mockPrismaClient.customer.findMany.mockResolvedValue(customers);
      mockPrismaClient.customer.count.mockResolvedValue(2);

      const result = await service.findAll({ page: 1, pageSize: 10 });

      expect(mockPrismaClient.customer.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ deletedAt: null }),
          skip: 0,
          take: 10,
        }),
      );
      expect(result.data).toHaveLength(2);
      expect(result.totalCount).toBe(2);
    });

    it('should filter by search keyword on name and businessNumber', async () => {
      mockPrismaClient.customer.findMany.mockResolvedValue([]);
      mockPrismaClient.customer.count.mockResolvedValue(0);

      await service.findAll({ page: 1, pageSize: 10, search: 'ABC' });

      const call = mockPrismaClient.customer.findMany.mock.calls[0][0];
      expect(call.where.OR).toBeDefined();
    });
  });

  describe('findOne', () => {
    it('should return a customer by id', async () => {
      const customer = { id: '1', customerName: 'A', deletedAt: null };
      mockPrismaClient.customer.findFirst.mockResolvedValue(customer);

      const result = await service.findOne('1');
      expect(result).toEqual(customer);
    });

    it('should throw NotFoundException if customer not found', async () => {
      mockPrismaClient.customer.findFirst.mockResolvedValue(null);

      await expect(service.findOne('non-existent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    it('should update customer fields', async () => {
      mockPrismaClient.customer.findFirst.mockResolvedValue({
        id: '1',
        deletedAt: null,
      });
      mockPrismaClient.customer.update.mockResolvedValue({
        id: '1',
        customerName: 'Updated',
      });

      const result = await service.update(
        '1',
        { customerName: 'Updated' },
        'admin-1',
      );

      expect(mockPrismaClient.customer.update).toHaveBeenCalledWith({
        where: { id: '1' },
        data: { customerName: 'Updated', updatedBy: 'admin-1' },
      });
      expect(result.customerName).toBe('Updated');
    });

    it('should throw ConflictException on duplicate unique fields', async () => {
      mockPrismaClient.customer.findFirst.mockResolvedValue({
        id: '1',
        deletedAt: null,
      });
      mockPrismaClient.customer.update.mockRejectedValue({
        code: 'P2002',
        meta: { target: ['email'] },
      });

      await expect(
        service.update('1', { email: 'dup@test.com' }, 'admin-1'),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('softDelete', () => {
    it('should set deletedAt timestamp', async () => {
      mockPrismaClient.customer.findFirst.mockResolvedValue({
        id: '1',
        deletedAt: null,
      });
      mockPrismaClient.customer.update.mockResolvedValue({
        id: '1',
        deletedAt: new Date(),
      });

      await service.softDelete('1', 'admin-1');

      expect(mockPrismaClient.customer.update).toHaveBeenCalledWith({
        where: { id: '1' },
        data: expect.objectContaining({
          deletedAt: expect.any(Date),
          updatedBy: 'admin-1',
        }),
      });
    });

    it('should throw NotFoundException for already deleted customer', async () => {
      mockPrismaClient.customer.findFirst.mockResolvedValue(null);

      await expect(service.softDelete('deleted-id', 'admin-1')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
