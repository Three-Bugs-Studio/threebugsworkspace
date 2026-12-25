/** The project limit of a plan in words. */
export const formatLimit = (maxProjects: number | null) =>
  maxProjects === null ? 'Unlimited projects' : `${maxProjects} projects`;
