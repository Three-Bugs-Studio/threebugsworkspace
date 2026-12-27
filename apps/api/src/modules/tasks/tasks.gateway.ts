import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
  WsException,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { JwtService } from '@nestjs/jwt';
import { Namespace, Server, Socket } from 'socket.io';
import { JwtPayload, UserPresence, UserRole } from '@threebugs/types';
import { allowedOrigins } from '../../core/env';
import { isOwnOrigin } from '../../core/origin';
import { PrismaService } from '../../core/prisma/prisma.service';
import { visibleProjects } from '../../core/prisma/visible-projects';
import { NOTIFICATION_CREATED } from '../notifications/notifications.service';
import { toTenant } from '../workspace/decorators/tenant.decorator';
import { isFromBefore } from '../auth/strategies/jwt.strategy';
import { MEMBER_ACCESS_CHANGED } from '../workspace/members.service';

@WebSocketGateway({
  cors: {
    origin: allowedOrigins,
    credentials: true,
  },
  // The rule above only covers what a page may read. Browsers do not apply it to WebSockets.
  allowRequest: (request, decide) => decide(null, isOwnOrigin(request.headers.origin)),
  namespace: '/kanban',
})
export class TasksGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(TasksGateway.name);
  // Map of projectId -> Map of socketId -> UserPresence
  private readonly roomPresence = new Map<string, Map<string, UserPresence>>();

  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  // shortcut: access is checked on connect and on join, so an open socket outlives a logout.
  // Disconnect the user's sockets on logout when that matters.
  async handleConnection(client: Socket) {
    const token = /(?:^|;\s*)access_token=([^;]+)/.exec(client.handshake.headers.cookie ?? '')?.[1];
    try {
      const user = this.jwtService.verify<JwtPayload>(token ?? '');
      if (user.needsTwoFactor) await this.assertHasTwoFactor(user.sub);
      // Only now, because messages can already arrive during the check.
      client.data.user = user;
      client.join(`user:${user.sub}`);
      client.emit('ready');
    } catch {
      client.disconnect(true);
      return;
    }
    this.logger.log(`WebSocket client connected: ${client.id}`);
  }

  /** The token can be from before they turned it on. */
  private async assertHasTwoFactor(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { twoFactorEnabledAt: true } });
    if (!user?.twoFactorEnabledAt) throw new WsException('Turn on two-factor login first');
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`WebSocket client disconnected: ${client.id}`);
    this.cleanupClientPresence(client.id);
  }

  /** Their browser reconnects by itself, and joining a board checks the access again. */
  @OnEvent(MEMBER_ACCESS_CHANGED)
  handleMemberAccessChanged(userId: string) {
    this.server.in(`user:${userId}`).disconnectSockets();
  }

  @SubscribeMessage('join_project')
  async handleJoinProject(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { projectId: string },
  ) {
    const { sub, iat = 0 } = (client.data.user ?? {}) as Partial<JwtPayload & { iat: number }>;
    if (!sub || typeof payload?.projectId !== 'string') {
      throw new WsException('Project not found');
    }
    // The token may be older than the last change to this member.
    const user = await this.prisma.user.findUnique({ where: { id: sub } });
    if (!user?.organizationId || isFromBefore(user.passwordChangedAt, iat)) {
      throw new WsException('Project not found');
    }
    const tenant = toTenant({ ...user, sub, role: user.role as UserRole });
    const project = await this.prisma.project.findFirst({
      where: { id: payload.projectId, ...visibleProjects(tenant) },
      select: { id: true },
    });
    if (!project) {
      throw new WsException('Project not found');
    }
    // The client may have left while the queries ran.
    if (!client.connected) return;

    const room = `project:${payload.projectId}`;
    client.join(room);
    this.logger.log(`Client ${client.id} joined room ${room}`);

    if (!this.roomPresence.has(payload.projectId)) {
      this.roomPresence.set(payload.projectId, new Map());
    }
    this.roomPresence.get(payload.projectId)!.set(client.id, {
      userId: user.id,
      name: user.name,
      avatarUrl: user.avatarUrl,
      joinedAt: new Date(),
    });
    this.broadcastPresence(payload.projectId);
  }

  @SubscribeMessage('leave_project')
  handleLeaveProject(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { projectId: string },
  ) {
    const room = `project:${payload.projectId}`;
    client.leave(room);
    this.logger.log(`Client ${client.id} left room ${room}`);

    if (this.roomPresence.get(payload.projectId)?.delete(client.id)) {
      this.broadcastPresence(payload.projectId);
    }
  }

  /** Tells the board to reload. It sends no content, because clients on the same board may not see every task. */
  emitTasksChanged(projectId: string) {
    this.server.to(`project:${projectId}`).emit('tasks:changed');
  }

  @OnEvent(NOTIFICATION_CREATED)
  handleNotificationCreated(userId: string) {
    this.server.to(`user:${userId}`).emit('notification');
  }

  /** Tells people to reload their chat. Like the board, it sends no content. */
  emitChatChanged(userIds: string[]) {
    if (userIds.length > 0) {
      this.server.to(userIds.map((id) => `user:${id}`)).emit('chat');
    }
  }

  // shortcut: knows only the people on this server, share the rooms when the API runs on more than one.
  isOnline(userId: string): boolean {
    return (this.server as unknown as Namespace).adapter.rooms.has(`user:${userId}`);
  }

  private broadcastPresence(projectId: string) {
    const projectUsers = this.roomPresence.get(projectId);
    const users: UserPresence[] = projectUsers ? Array.from(projectUsers.values()) : [];
    this.server.to(`project:${projectId}`).emit('presence:users', users);
  }

  private cleanupClientPresence(socketId: string) {
    for (const [projectId, usersMap] of this.roomPresence.entries()) {
      if (usersMap.has(socketId)) {
        usersMap.delete(socketId);
        this.broadcastPresence(projectId);
      }
    }
  }
}
