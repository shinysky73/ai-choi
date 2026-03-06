import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma.service.js';
import { CreateCustomerDto } from './dto/create-customer.dto.js';
import { UpdateCustomerDto } from './dto/update-customer.dto.js';
import { PaginatedResponseDto, PaginationQueryDto } from '../common/index.js';

@Injectable()
export class CustomerService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateCustomerDto, adminId: string) {
    try {
      return await this.prisma.client.customer.create({
        data: { ...dto, createdBy: adminId },
      });
    } catch (error: any) {
      if (error.code === 'P2002') {
        throw new ConflictException('이미 존재하는 고객사입니다');
      }
      throw error;
    }
  }

  async findAll(query: PaginationQueryDto) {
    const { page, pageSize, search } = query;
    const where: any = { deletedAt: null };

    if (search) {
      where.OR = [
        { customerName: { contains: search, mode: 'insensitive' } },
        { businessNumber: { contains: search } },
      ];
    }

    const [data, totalCount] = await Promise.all([
      this.prisma.client.customer.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.client.customer.count({ where }),
    ]);

    return new PaginatedResponseDto({ data, totalCount, page, pageSize });
  }

  async findOne(id: string) {
    const customer = await this.prisma.client.customer.findFirst({
      where: { id, deletedAt: null },
    });
    if (!customer) {
      throw new NotFoundException('고객사를 찾을 수 없습니다');
    }
    return customer;
  }

  async update(id: string, dto: UpdateCustomerDto, adminId: string) {
    await this.findOne(id);
    try {
      return await this.prisma.client.customer.update({
        where: { id },
        data: { ...dto, updatedBy: adminId },
      });
    } catch (error: any) {
      if (error.code === 'P2002') {
        throw new ConflictException('이미 존재하는 고객사입니다');
      }
      throw error;
    }
  }

  async softDelete(id: string, adminId: string) {
    await this.findOne(id);
    return this.prisma.client.customer.update({
      where: { id },
      data: { deletedAt: new Date(), updatedBy: adminId },
    });
  }
}
