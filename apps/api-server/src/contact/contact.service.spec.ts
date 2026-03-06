import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { ContactService } from './contact.service.js';
import { PrismaService } from '../prisma.service.js';

jest.mock('../prisma.service.js', () => ({
  PrismaService: jest.fn(),
}));

const mockPrismaClient = {
  contact: {
    create: jest.fn(),
    findMany: jest.fn(),
    findFirst: jest.fn(),
    update: jest.fn(),
    count: jest.fn(),
  },
  customer: {
    findMany: jest.fn(),
  },
  customerContact: {
    createMany: jest.fn(),
    deleteMany: jest.fn(),
    findMany: jest.fn(),
  },
  $transaction: jest.fn((fn: any) => fn(mockPrismaClient)),
};

const mockPrismaService = {
  client: mockPrismaClient,
};

describe('ContactService', () => {
  let service: ContactService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ContactService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<ContactService>(ContactService);
    jest.clearAllMocks();
  });

  describe('create', () => {
    const createDto = {
      contactName: '김영희',
      position: '팀장',
      email: 'kim@company.com',
      phone: '010-1234-5678',
      customerIds: ['cust-1', 'cust-2'],
    };

    it('should create a contact with customer relations', async () => {
      mockPrismaClient.customer.findMany.mockResolvedValue([
        { id: 'cust-1' },
        { id: 'cust-2' },
      ]);
      const contact = { id: 'cont-1', ...createDto };
      mockPrismaClient.contact.create.mockResolvedValue(contact);
      mockPrismaClient.customerContact.createMany.mockResolvedValue({
        count: 2,
      });
      mockPrismaClient.contact.findFirst.mockResolvedValue({
        ...contact,
        customerContacts: [
          { customer: { id: 'cust-1' } },
          { customer: { id: 'cust-2' } },
        ],
      });

      const result = await service.create(createDto, 'admin-1');

      expect(mockPrismaClient.contact.create).toHaveBeenCalled();
      expect(mockPrismaClient.customerContact.createMany).toHaveBeenCalled();
      expect(result).toBeDefined();
    });

    it('should throw BadRequestException for non-existent customerIds', async () => {
      mockPrismaClient.customer.findMany.mockResolvedValue([{ id: 'cust-1' }]);

      await expect(service.create(createDto, 'admin-1')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw ConflictException on duplicate email', async () => {
      mockPrismaClient.customer.findMany.mockResolvedValue([
        { id: 'cust-1' },
        { id: 'cust-2' },
      ]);
      mockPrismaClient.contact.create.mockRejectedValue({
        code: 'P2002',
        meta: { target: ['email'] },
      });

      await expect(service.create(createDto, 'admin-1')).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('findByCustomer', () => {
    it('should return paginated contacts for a customer', async () => {
      mockPrismaClient.customerContact.findMany.mockResolvedValue([
        {
          contact: {
            id: 'cont-1',
            contactName: '김영희',
            deletedAt: null,
          },
          assignedAt: new Date(),
        },
      ]);
      mockPrismaClient.customerContact.count = jest.fn().mockResolvedValue(1);

      const result = await service.findByCustomer('cust-1', {
        page: 1,
        pageSize: 10,
      });

      expect(result.data).toHaveLength(1);
      expect(result.totalCount).toBe(1);
    });
  });

  describe('updateCustomers', () => {
    it('should update customer relations', async () => {
      mockPrismaClient.contact.findFirst.mockResolvedValue({
        id: 'cont-1',
        deletedAt: null,
      });
      mockPrismaClient.customer.findMany.mockResolvedValue([
        { id: 'cust-3' },
      ]);
      mockPrismaClient.customerContact.deleteMany.mockResolvedValue({});
      mockPrismaClient.customerContact.createMany.mockResolvedValue({
        count: 1,
      });
      mockPrismaClient.contact.findFirst.mockResolvedValue({
        id: 'cont-1',
        customerContacts: [{ customer: { id: 'cust-3' } }],
      });

      const result = await service.updateCustomers(
        'cont-1',
        { customerIds: ['cust-3'] },
        'admin-1',
      );

      expect(result).toBeDefined();
    });

    it('should throw BadRequestException for non-existent customerIds', async () => {
      mockPrismaClient.contact.findFirst.mockResolvedValue({
        id: 'cont-1',
        deletedAt: null,
      });
      mockPrismaClient.customer.findMany.mockResolvedValue([]);

      await expect(
        service.updateCustomers(
          'cont-1',
          { customerIds: ['non-existent'] },
          'admin-1',
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('softDelete', () => {
    it('should set deletedAt timestamp', async () => {
      mockPrismaClient.contact.findFirst.mockResolvedValue({
        id: 'cont-1',
        deletedAt: null,
      });
      mockPrismaClient.contact.update.mockResolvedValue({
        id: 'cont-1',
        deletedAt: new Date(),
      });

      await service.softDelete('cont-1', 'admin-1');

      expect(mockPrismaClient.contact.update).toHaveBeenCalledWith({
        where: { id: 'cont-1' },
        data: expect.objectContaining({
          deletedAt: expect.any(Date),
          updatedBy: 'admin-1',
        }),
      });
    });
  });
});
