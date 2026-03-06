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
import { CustomerService } from './customer.service.js';
import { CreateCustomerDto } from './dto/create-customer.dto.js';
import { UpdateCustomerDto } from './dto/update-customer.dto.js';
import { PaginationQueryDto } from '../common/index.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';

@Controller('admin/customers')
@UseGuards(JwtAuthGuard)
@UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
export class CustomerController {
  constructor(private readonly customerService: CustomerService) {}

  @Post()
  create(
    @Body() dto: CreateCustomerDto,
    @CurrentUser('sub') adminId: string,
  ) {
    return this.customerService.create(dto, adminId);
  }

  @Get()
  findAll(@Query() query: PaginationQueryDto) {
    return this.customerService.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.customerService.findOne(id);
  }

  @Put(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateCustomerDto,
    @CurrentUser('sub') adminId: string,
  ) {
    return this.customerService.update(id, dto, adminId);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser('sub') adminId: string) {
    return this.customerService.softDelete(id, adminId);
  }
}
