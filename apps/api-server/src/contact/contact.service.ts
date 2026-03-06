import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma.service.js';
import { CreateContactDto } from './dto/create-contact.dto.js';
import { UpdateContactDto } from './dto/update-contact.dto.js';
import { UpdateContactCustomersDto } from './dto/update-contact-customers.dto.js';
import { PaginatedResponseDto, PaginationQueryDto } from '../common/index.js';

@Injectable()
export class ContactService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateContactDto, adminId: string) {
    const { customerIds, ...contactData } = dto;

    await this.validateCustomerIds(customerIds);

    return this.prisma.client.$transaction(async (tx: any) => {
      let contact;
      try {
        contact = await tx.contact.create({
          data: { ...contactData, createdBy: adminId },
        });
      } catch (error: any) {
        if (error.code === 'P2002') {
          throw new ConflictException('이미 등록된 담당자입니다');
        }
        throw error;
      }

      await tx.customerContact.createMany({
        data: customerIds.map((customerId: string) => ({
          customerId,
          contactId: contact.id,
          assignedBy: adminId,
        })),
      });

      return tx.contact.findFirst({
        where: { id: contact.id },
        include: {
          customerContacts: {
            include: { customer: true },
          },
        },
      });
    });
  }

  async findOne(id: string) {
    const contact = await this.prisma.client.contact.findFirst({
      where: { id, deletedAt: null },
      include: {
        customerContacts: {
          include: { customer: true },
        },
      },
    });
    if (!contact) {
      throw new NotFoundException('담당자를 찾을 수 없습니다');
    }
    return contact;
  }

  async findByCustomer(customerId: string, query: PaginationQueryDto) {
    const { page, pageSize, search } = query;

    const where: any = {
      customerId,
      contact: { deletedAt: null },
    };

    if (search) {
      where.contact = {
        ...where.contact,
        OR: [
          { contactName: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
        ],
      };
    }

    const [data, totalCount] = await Promise.all([
      this.prisma.client.customerContact.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { contact: true },
        orderBy: { assignedAt: 'desc' },
      }),
      this.prisma.client.customerContact.count({ where }),
    ]);

    return new PaginatedResponseDto({ data, totalCount, page, pageSize });
  }

  async update(id: string, dto: UpdateContactDto, adminId: string) {
    await this.findOne(id);
    try {
      return await this.prisma.client.contact.update({
        where: { id },
        data: { ...dto, updatedBy: adminId },
      });
    } catch (error: any) {
      if (error.code === 'P2002') {
        throw new ConflictException('이미 등록된 담당자입니다');
      }
      throw error;
    }
  }

  async updateCustomers(
    contactId: string,
    dto: UpdateContactCustomersDto,
    adminId: string,
  ) {
    await this.findOne(contactId);
    await this.validateCustomerIds(dto.customerIds);

    return this.prisma.client.$transaction(async (tx: any) => {
      await tx.customerContact.deleteMany({ where: { contactId } });
      await tx.customerContact.createMany({
        data: dto.customerIds.map((customerId: string) => ({
          customerId,
          contactId,
          assignedBy: adminId,
        })),
      });

      return tx.contact.findFirst({
        where: { id: contactId },
        include: {
          customerContacts: {
            include: { customer: true },
          },
        },
      });
    });
  }

  async softDelete(id: string, adminId: string) {
    await this.findOne(id);
    return this.prisma.client.contact.update({
      where: { id },
      data: { deletedAt: new Date(), updatedBy: adminId },
    });
  }

  private async validateCustomerIds(customerIds: string[]) {
    const customers = await this.prisma.client.customer.findMany({
      where: { id: { in: customerIds }, deletedAt: null },
      select: { id: true },
    });

    if (customers.length !== customerIds.length) {
      throw new BadRequestException('존재하지 않는 고객사가 포함되어 있습니다');
    }
  }
}
