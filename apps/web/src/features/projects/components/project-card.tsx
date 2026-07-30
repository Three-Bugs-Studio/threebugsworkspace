import React from 'react';
import { ProjectDto } from '@threebugs/types';
import { formatDate } from '@threebugs/utils';

interface ProjectCardProps {
  key?: string;
  project: ProjectDto;
}

export function ProjectCard({ project }: ProjectCardProps) {
  const statusColors: Record<string, string> = {
    ACTIVE: 'bg-emerald-100 text-emerald-800',
    PLANNED: 'bg-blue-100 text-blue-800',
    ON_HOLD: 'bg-amber-100 text-amber-800',
    COMPLETED: 'bg-purple-100 text-purple-800',
    ARCHIVED: 'bg-gray-100 text-gray-800',
  };

  return (
    <div className="p-5 bg-white border border-gray-200 rounded-xl shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-lg font-semibold text-gray-900">{project.name}</h3>
        <span className={`px-2.5 py-0.5 text-xs font-medium rounded-full ${statusColors[project.status] || 'bg-gray-100'}`}>
          {project.status}
        </span>
      </div>
      <p className="text-sm text-gray-600 mb-4 line-clamp-2">
        {project.description || 'No description provided.'}
      </p>
      <div className="text-xs text-gray-400 border-t border-gray-100 pt-3">
        Created: {formatDate(project.createdAt)}
      </div>
    </div>
  );
}
