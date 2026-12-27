'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Route } from 'next';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { EXTRA_NAMES, PLANS, planWith, ProfileDto, UserRole } from '@threebugs/types';
import { api } from '@/lib/api';
// Not from the index: the frame in there shows this guide.
import { NavLink, useNavLinks } from '@/features/shell/use-nav-links';
import { PAGE_TEXTS } from '../constants';

const PARAM = 'guide';
const toHref = (page: NavLink['href'], step: number) => `${page}?${PARAM}=${step}` as const;

export const FIRST_STEP = toHref('/dashboard', 1);

interface GuideStep {
  page: NavLink['href'];
  title: string;
  text: string;
}

function describePage(me: ProfileDto, { href, label }: NavLink): GuideStep {
  const { team, client, extra } = PAGE_TEXTS[href];
  const text = (me.role === UserRole.CLIENT && client) || team;
  const isMissing = extra && !PLANS[me.plan].extras.includes(extra);
  return {
    page: href,
    title: label,
    text: isMissing ? `${text} ${EXTRA_NAMES[extra]} is part of the ${PLANS[planWith(extra)].name} plan.` : text,
  };
}

/** What to do first. */
function describeStart({ role }: ProfileDto): GuideStep {
  if (role === UserRole.CLIENT) {
    return { page: '/projects', title: 'Your turn', text: 'Open your project and look at what the studio is working on.' };
  }
  if (role === UserRole.MEMBER) {
    return { page: '/projects', title: 'Your turn', text: 'Open a project and pick your first task.' };
  }
  return { page: '/dashboard', title: 'Your turn', text: 'Create a project, add a task and invite a client. This page then shows how it is going.' };
}

/** The steps for this person, and the one to show now. */
export function useGuide(me: ProfileDto) {
  const { work, studio, account, isActive } = useNavLinks();
  const pathname = usePathname();
  const params = useSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();

  const pages: NavLink[] = [...work, ...studio, ...account];
  const steps: GuideStep[] = [
    {
      page: '/dashboard',
      title: `Welcome, ${me.name}`,
      text: 'I show you every page in a minute or two. You can look around and click while I am here.',
    },
    ...pages.map((page) => describePage(me, page)),
    describeStart(me),
  ];

  // Whoever leaves the path and opens a page from the menu hears about that page.
  const pageStep = pathname === '/dashboard' ? 1 : pages.findIndex(({ href }) => isActive(href)) + 2;
  const wanted = Number(params.get(PARAM));
  const number = Number.isInteger(wanted) && wanted >= 1 && wanted <= steps.length ? wanted : pageStep;
  const hrefOf = (step: number) => (steps[step - 1] ? toHref(steps[step - 1].page, step) : null);

  const finish = useMutation({
    mutationFn: api.auth.finishGuide,
    onSuccess: () => {
      queryClient.setQueryData<ProfileDto>(['me'], (old) => old && { ...old, guideDoneAt: new Date().toISOString() });
      // Only this part of the address goes, so that the page behind stays as it is.
      const rest = new URLSearchParams(params);
      rest.delete(PARAM);
      router.replace((rest.size > 0 ? `${pathname}?${rest}` : pathname) as Route, { scroll: false });
    },
  });

  return {
    // During an update the old API can still answer. It sends nothing, and then the guide stays closed.
    isOpen: me.guideDoneAt === null || (me.guideDoneAt !== undefined && params.has(PARAM)),
    step: steps[number - 1],
    number,
    count: steps.length,
    back: hrefOf(number - 1),
    next: hrefOf(number + 1),
    finish,
  };
}
