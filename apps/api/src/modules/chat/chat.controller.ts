import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseEnumPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { ChatRoomKind, JwtPayload, UserRole } from '@threebugs/types';
import { SkipAudit } from '../audit/skip-audit.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { toTenant } from '../workspace/decorators/tenant.decorator';
import { ChatService } from './chat.service';
import { ChatMessageBodyDto } from './dto/chat-message.dto';

const Kind = () => Param('kind', new ParseEnumPipe({ projects: 'projects', people: 'people' }));
const toMe = (user: JwtPayload) => ({ id: user.sub, organizationId: toTenant(user).organizationId });

/** Only for the team. Nothing here goes to the audit log, because owners must not read direct messages there. */
@ApiTags('Team Chat')
@ApiBearerAuth()
@Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
@Controller('chat')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Get('rooms')
  @ApiOperation({ summary: 'List project rooms and people, with unread messages' })
  async listRooms(@CurrentUser() user: JwtPayload) {
    return this.chatService.listRooms(toMe(user));
  }

  @Get(':kind/:id/messages')
  @ApiOperation({ summary: 'List messages, newest first' })
  @ApiQuery({ name: 'cursor', required: false })
  async listMessages(
    @CurrentUser() user: JwtPayload,
    @Kind() kind: ChatRoomKind,
    @Param('id') id: string,
    @Query('cursor') cursor?: string,
  ) {
    return this.chatService.listMessages(toMe(user), kind, id, cursor);
  }

  @SkipAudit()
  @Post(':kind/:id/messages')
  @ApiOperation({ summary: 'Write to a project room or to one person' })
  async sendMessage(
    @CurrentUser() user: JwtPayload,
    @Kind() kind: ChatRoomKind,
    @Param('id') id: string,
    @Body() dto: ChatMessageBodyDto,
  ) {
    return this.chatService.send(toMe(user), kind, id, dto.body);
  }

  @SkipAudit()
  @Post(':kind/:id/read')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Mark every message of a room as read' })
  async markRead(
    @CurrentUser() user: JwtPayload,
    @Kind() kind: ChatRoomKind,
    @Param('id') id: string,
  ) {
    await this.chatService.markRead(toMe(user), kind, id);
  }
}
