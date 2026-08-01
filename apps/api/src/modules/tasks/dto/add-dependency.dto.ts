import { IsString, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class AddDependencyDto {
  @ApiProperty({ description: 'ID of the antecedent task that this task depends on' })
  @IsString()
  @IsNotEmpty()
  dependsOnTaskId: string;
}
