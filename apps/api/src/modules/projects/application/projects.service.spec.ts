import { ProjectsService } from './projects.service';
import { ProjectStatus } from '@threebugs/types';
import { ProjectEntity } from '../domain/project.entity';

describe('ProjectsService', () => {
  let service: ProjectsService;
  let mockRepository: any;
  let mockEventBus: any;
  let mockPlans: any;

  beforeEach(() => {
    mockRepository = {
      findById: jest.fn(),
      findBySlug: jest.fn(),
      findAll: jest.fn(),
      countOpen: jest.fn().mockResolvedValue(3),
      save: jest.fn(),
      delete: jest.fn(),
    };
    mockEventBus = { emit: jest.fn() };
    mockPlans = { assertRoomForProject: jest.fn() };
    service = new ProjectsService(mockRepository, mockEventBus, mockPlans);
  });

  it('should create a project and emit project.created event', async () => {
    mockRepository.findBySlug.mockResolvedValue(null);
    mockRepository.save.mockImplementation((entity: ProjectEntity) => Promise.resolve(entity));

    const result = await service.createProject(
      { organizationId: 'org-1', workspaceId: 'ws-1' },
      { name: 'New Project' },
    );

    expect(result.name).toBe('New Project');
    expect(result.slug).toBe('new-project');
    expect(mockRepository.save).toHaveBeenCalled();
    expect(mockEventBus.emit).toHaveBeenCalledWith('project.created', expect.any(Object));
  });

  it('asks for room only when a project becomes open', async () => {
    const tenant = { organizationId: 'org-1', workspaceId: 'ws-1' };
    const inStatus = (status: ProjectStatus) =>
      new ProjectEntity('p-1', 'Site', 'site', null, status, 'org-1', 'ws-1', new Date(), new Date());
    mockRepository.save.mockImplementation((entity: ProjectEntity) => Promise.resolve(entity));

    mockRepository.findById.mockResolvedValue(inStatus(ProjectStatus.ACTIVE));
    await service.updateProject('p-1', tenant, { status: ProjectStatus.ON_HOLD });
    expect(mockPlans.assertRoomForProject).not.toHaveBeenCalled();

    mockRepository.findById.mockResolvedValue(inStatus(ProjectStatus.ARCHIVED));
    await service.updateProject('p-1', tenant, { status: ProjectStatus.ACTIVE });
    expect(mockPlans.assertRoomForProject).toHaveBeenCalledWith('org-1', 3);
  });
});
