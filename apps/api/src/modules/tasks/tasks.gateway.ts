import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { TaskDto, TaskStatus, UserPresence } from '@threebugs/types';

@WebSocketGateway({
  cors: {
    origin: true,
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

  handleConnection(client: Socket) {
    this.logger.log(`WebSocket client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`WebSocket client disconnected: ${client.id}`);
    this.cleanupClientPresence(client.id);
  }

  @SubscribeMessage('join_project')
  handleJoinProject(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { projectId: string; user?: { id: string; name: string; email: string; avatarUrl?: string } },
  ) {
    const room = `project:${payload.projectId}`;
    client.join(room);
    this.logger.log(`Client ${client.id} joined room ${room}`);

    if (payload.user) {
      if (!this.roomPresence.has(payload.projectId)) {
        this.roomPresence.set(payload.projectId, new Map());
      }
      const projectUsers = this.roomPresence.get(payload.projectId)!;
      projectUsers.set(client.id, {
        userId: payload.user.id,
        name: payload.user.name,
        email: payload.user.email,
        avatarUrl: payload.user.avatarUrl,
        joinedAt: new Date(),
      });

      this.broadcastPresence(payload.projectId);
    }
  }

  @SubscribeMessage('leave_project')
  handleLeaveProject(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { projectId: string },
  ) {
    const room = `project:${payload.projectId}`;
    client.leave(room);
    this.logger.log(`Client ${client.id} left room ${room}`);

    if (this.roomPresence.has(payload.projectId)) {
      this.roomPresence.get(payload.projectId)!.delete(client.id);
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
