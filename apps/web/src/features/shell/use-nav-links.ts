import { usePathname } from 'next/navigation';
import {
  ChartBarIcon,
  ChatsCircleIcon,
  CreditCardIcon,
  FolderIcon,
  GearSixIcon,
  LightbulbIcon,
  ScrollIcon,
  SquaresFourIcon,
  TicketIcon,
  UsersThreeIcon,
} from '@phosphor-icons/react/ssr';
import { useCanEdit, useCanManagePeople, useIsOwner, useMe } from '@/features/auth';

const DASHBOARD_LINK = { href: '/dashboard', label: 'Dashboard', icon: SquaresFourIcon } as const;
const PROJECTS_LINK = { href: '/projects', label: 'Projects', icon: FolderIcon } as const;
const TICKETS_LINK = { href: '/tickets', label: 'Tickets', icon: TicketIcon } as const;
const CHAT_LINK = { href: '/chat', label: 'Chat', icon: ChatsCircleIcon } as const;
const IDEAS_LINK = { href: '/ideas', label: 'Ideas', icon: LightbulbIcon } as const;
const ANALYTICS_LINK = { href: '/analytics', label: 'Analytics', icon: ChartBarIcon } as const;
const PEOPLE_LINK = { href: '/people', label: 'People', icon: UsersThreeIcon } as const;
const BILLING_LINK = { href: '/billing', label: 'Billing', icon: CreditCardIcon } as const;
const AUDIT_LINK = { href: '/audit', label: 'Audit log', icon: ScrollIcon } as const;
const SETTINGS_LINK = { href: '/settings', label: 'Settings', icon: GearSixIcon } as const;

/** The pages that this person may open, in the order of the menu. */
export function useNavLinks() {
  const pathname = usePathname();
  const { data: me } = useMe();
  const canManagePeople = useCanManagePeople();
  const isOwner = useIsOwner();
  const isTeam = useCanEdit();

  const work = [DASHBOARD_LINK, PROJECTS_LINK, TICKETS_LINK, ...(isTeam ? [CHAT_LINK] : []), IDEAS_LINK];
  const studio = [
    ...(isTeam ? [ANALYTICS_LINK] : []),
    ...(canManagePeople ? [PEOPLE_LINK, BILLING_LINK] : []),
    ...(isOwner ? [AUDIT_LINK] : []),
  ];
  const account = me?.organizationId ? [SETTINGS_LINK] : [];
  return { work, studio, account, isActive: (href: string) => pathname.startsWith(href) };
}

export type NavLinks = ReturnType<typeof useNavLinks>;
export type NavLink = NavLinks['work'][number] | NavLinks['studio'][number] | NavLinks['account'][number];
