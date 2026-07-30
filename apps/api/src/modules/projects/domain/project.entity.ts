import { ProjectStatus } from '@threebugs/types';

export class ProjectEntity {
  constructor(
    public readonly id: string,
    public name: string,
    public slug: string,
    public description: string | null,
    public status: ProjectStatus,
    public readonly organizationId: string,
    public readonly workspaceId: string,
    public readonly createdAt: Date,
    public updatedAt: Date,
  ) {}

  public updateStatus(newStatus: ProjectStatus): void {
    if (this.status === ProjectStatus.ARCHIVED && newStatus !== ProjectStatus.ACTIVE) {
      throw new Error('Archived projects must be reactivated before status changes');
    }
    this.status = newStatus;
    this.updatedAt = new Date();
  }

  public updateDetails(name?: string, description?: string): void {
    if (name) this.name = name;
    if (description !== undefined) this.description = description;
    this.updatedAt = new Date();
  }
}
