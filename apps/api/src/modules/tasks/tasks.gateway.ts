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
import { JwtService } from '@nestjs/jwt';
import { Server, Socket } from 'socket.io';
import { JwtPayload, TaskDto, TaskStatus, UserPresence } from '@threebugs/types';
import { allowedOrigins } from '../../core/env';
import { PrismaService } from '../../core/prisma/prisma.service';

@WebSocketGateway({
  cors: {
    origin: allowedOrigins,
    credentials: true,
  },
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
  handleConnection(client: Socket) {
    const token = /(?:^|;\s*)access_token=([^;]+)/.exec(client.handshake.headers.cookie ?? '')?.[1];
    try {
      client.data.user = this.jwtService.verify<JwtPayload>(token ?? '');
    } catch {
      client.disconnect(true);
      return;
    }
    this.logger.log(`WebSocket client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`WebSocket client disconnected: ${client.id}`);
    this.cleanupClientPresence(client.id);
  }

  @SubscribeMessage('join_project')
  async handleJoinProject(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { projectId: string },
  ) {
    const { sub, organizationId } = (client.data.user ?? {}) as Partial<JwtPayload>;
    if (!sub || !organizationId || typeof payload?.projectId !== 'string') {
      throw new WsException('Project not found');
    }
    const [project, user] = await Promise.all([
      this.prisma.project.findFirst({ where: { id: payload.projectId, organizationId }, select: { id: true } }),
      this.prisma.user.findUnique({ where: { id: sub } }),
    ]);
    if (!project || !user) {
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
      email: user.email,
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

  emitTaskCreated(projectId: string, task: TaskDto) {
    this.server.to(`project:${projectId}`).emit('task:created', task);
  }

  emitTaskUpdated(projectId: string, task: TaskDto) {
    this.server.to(`project:${projectId}`).emit('task:updated', task);
  }

  emitTaskMoved(projectId: string, payload: { taskId: string; status: TaskStatus; position: number; updatedBy: string }) {
    this.server.to(`project:${projectId}`).emit('task:moved', payload);
  }

  emitTaskDeleted(projectId: string, taskId: string) {
    this.server.to(`project:${projectId}`).emit('task:deleted', { taskId });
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
