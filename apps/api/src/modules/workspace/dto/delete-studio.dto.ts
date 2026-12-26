import { ApiProperty } from '@nestjs/swagger';
import { DeleteStudioInput } from '@threebugs/types';
import { IsString, MaxLength } from 'class-validator';
import { ConfirmPersonDto } from '../../auth/dto/confirm-person.dto';

export class DeleteStudioDto extends ConfirmPersonDto implements DeleteStudioInput {
  @ApiProperty({ description: 'The name of the studio, to be sure that it is the right one' })
  @IsString()
  @MaxLength(200)
  name: string;
}
