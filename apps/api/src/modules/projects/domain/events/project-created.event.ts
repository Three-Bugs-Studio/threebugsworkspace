export class ProjectCreatedEvent {
  constructor(
    public readonly projectId: string,
    public readonly projectName: string,
    public readonly organizationId: string,
    public readonly workspaceId: string,
    public readonly createdAt: Date,
  ) {}
}
