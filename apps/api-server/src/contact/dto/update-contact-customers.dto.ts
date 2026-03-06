import { ArrayMinSize, IsArray, IsString } from 'class-validator';

export class UpdateContactCustomersDto {
  @IsArray()
  @ArrayMinSize(1, { message: '최소 1개 이상의 고객사를 선택해야 합니다' })
  @IsString({ each: true })
  customerIds: string[];
}
