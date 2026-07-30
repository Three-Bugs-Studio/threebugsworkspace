import { ProjectsService } from './projects.service';
import { ProjectEntity } from '../domain/project.entity';
import { ProjectStatus } from '@threebugs/types';

describe('ProjectsService', () => {
  let service: ProjectsService;
  let mockRepository: any;
  let mockEventBus: any;

  beforeEach(() => {
    mockRepository = {
      findById: jest.fn(),
      findBySlug: jest.fn(),
      findAll: jest.fn(),
      save: jest.fn(),
      delete: jest.fn(),
    };
    mockEventBus = { emit: jest.fn() };
    service = new ProjectsService(mockRepository, mockEventBus);
  });

  it('should create a project and emit project.created event', async () => {
    mockRepository.findBySlug.mockResolvedValue(null);
    mockRepository.save.mockImplementation((entity: ProjectEntity) => Promise.resolve(entity));

    const result = await service.createProject({
      name: 'New Project',
      organizationId: 'org-1',
      workspaceId: 'ws-1',
    });

    expect(result.name).toBe('New Project');
    expect(result.slug).toBe('new-project');
    expect(mockRepository.save).toHaveBeenCalled();
    expect(mockEventBus.emit).toHaveBeenCalledWith('project.created', expect.any(Object));
  });
});
