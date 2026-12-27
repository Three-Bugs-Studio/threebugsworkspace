import { Extra } from '@threebugs/types';
import type { NavLink } from '@/features/shell/use-nav-links';

export interface PageText {
  /** For owners, admins and team members. */
  team: string;
  /** Only pages that clients can open have one. */
  client?: string;
  /** Without it in the plan, the page only shows an offer. */
  extra?: Extra;
}

/** What each page of the menu is for. A page without a text here fails the type check. */
export const PAGE_TEXTS: Record<NavLink['href'], PageText> = {
  '/dashboard': {
    team: 'Your start page: what waits for you, what is due soon and how your projects are going.',
    client: 'Your start page: what waits for your approval, what is due soon and how your projects are going.',
  },
  '/projects': {
    team: 'One project for each job. Inside is a board: move a task from "To do" to "Done", and ask your client to approve it.',
    client: 'The work the studio does for you. Open a project to follow each task, write comments and approve what is finished.',
  },
  '/tickets': {
    team: 'Questions and problems from your clients arrive here. Answer them, or give them to somebody on the team.',
    client: 'Found a problem, or have a question? Send a ticket, and the studio answers you here.',
  },
  '/chat': { team: 'Talk with your team, by project or with one person. Clients cannot read it.' },
  '/ideas': {
    team: 'Collect wishes from your team and your clients. Votes show what matters most.',
    client: 'Tell the studio what you wish for, and vote for the ideas of others.',
  },
  '/analytics': {
    team: 'See how much work gets done, how long it takes and where it gets stuck.',
    extra: Extra.ANALYTICS,
  },
  '/people': { team: 'Invite your team and your clients here. A client sees only the projects you choose.' },
  '/billing': { team: 'Your plan and your invoices. The free plan is enough to start.' },
  '/audit': { team: 'Who logged in and who changed what, in case you ever need to look it up.', extra: Extra.AUDIT_LOG },
  '/settings': {
    team: 'Your name, notifications and two-factor login. You can also start this guide again here.',
    client: 'Your name, notifications and two-factor login. You can also start this guide again here.',
  },
};
