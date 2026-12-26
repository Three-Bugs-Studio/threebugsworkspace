import { BadRequestException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { ConfirmPersonDto } from './dto';

/** An open laptop must not be enough to delete something for good. */
export async function assertIsThem(
  user: { email: string; passwordHash: string | null },
  { password, email }: ConfirmPersonDto,
): Promise<void> {
  if (user.passwordHash) {
    if (!(await bcrypt.compare(password ?? '', user.passwordHash))) {
      throw new BadRequestException('The password is wrong');
    }
  } else if (email?.trim().toLowerCase() !== user.email.toLowerCase()) {
    // They log in with Google, GitHub or their company, so there is nothing secret to ask for.
    throw new BadRequestException('Type the email address of your account');
  }
}
