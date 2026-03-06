import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { ContactService } from './contact.service.js';
import { CreateContactDto } from './dto/create-contact.dto.js';
import { UpdateContactDto } from './dto/update-contact.dto.js';
import { UpdateContactCustomersDto } from './dto/update-contact-customers.dto.js';
import { PaginationQueryDto } from '../common/index.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';

@Controller('admin')
@UseGuards(JwtAuthGuard)
@UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
export class ContactController {
  constructor(private readonly contactService: ContactService) {}

  @Post('contacts')
  create(
    @Body() dto: CreateContactDto,
    @CurrentUser('sub') adminId: string,
  ) {
    return this.contactService.create(dto, adminId);
  }

  @Get('contacts/:id')
  findOne(@Param('id') id: string) {
    return this.contactService.findOne(id);
  }

  @Put('contacts/:id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateContactDto,
    @CurrentUser('sub') adminId: string,
  ) {
    return this.contactService.update(id, dto, adminId);
  }

  @Put('contacts/:id/customers')
  updateCustomers(
    @Param('id') id: string,
    @Body() dto: UpdateContactCustomersDto,
    @CurrentUser('sub') adminId: string,
  ) {
    return this.contactService.updateCustomers(id, dto, adminId);
  }

  @Delete('contacts/:id')
  remove(@Param('id') id: string, @CurrentUser('sub') adminId: string) {
    return this.contactService.softDelete(id, adminId);
  }

  @Get('customers/:customerId/contacts')
  findByCustomer(
    @Param('customerId') customerId: string,
    @Query() query: PaginationQueryDto,
  ) {
    return this.contactService.findByCustomer(customerId, query);
  }
}
