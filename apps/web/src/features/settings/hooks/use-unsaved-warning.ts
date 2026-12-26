import { useEffect } from 'react';
import { confirm } from '@threebugs/ui';

/** Links, and buttons that say so themselves because they end the page, such as "Log out". */
const LEAVING = 'a[href], [data-leaves-page]';

const askToLeave = () =>
  confirm({
    title: 'Leave without saving?',
    text: 'The name you typed is not saved yet.',
    action: 'Leave',
    cancel: 'Stay',
  });

/** The part of the browser that announces Back before it happens. TypeScript does not know it yet. */
interface Navigation extends EventTarget {
  traverseTo(key: string): unknown;
}
interface NavigateEvent extends Event {
  navigationType: string;
  destination: { key: string; sameDocument: boolean };
}

/** Asks before a link, Back, a reload or "Log out" throws away text that is not saved. */
export function useUnsavedWarning(isUnsaved: boolean) {
  useEffect(() => {
    if (!isUnsaved) return;
    const { navigation } = window as { navigation?: Navigation };
    let isSure = false;

    const handleClick = async (event: MouseEvent) => {
      const target = (event.target as Element).closest<HTMLElement>(LEAVING);
      const link = target instanceof HTMLAnchorElement ? target : null;
      const opensElsewhere = event.ctrlKey || event.metaKey || event.shiftKey || link?.target === '_blank';
      if (!target || isSure || opensElsewhere || link?.href === window.location.href) return;

      // Before the link or button itself hears the click.
      event.preventDefault();
      event.stopPropagation();
      isSure = await askToLeave();
      if (isSure) target.click();
    };

    // shortcut: a browser that cannot cancel Back does not ask, remove this note when all of them can.
    const handleHistory = async (event: Event) => {
      const { navigationType, destination } = event as NavigateEvent;
      const isBackOrForward = navigationType === 'traverse' && destination.sameDocument;
      if (isSure || !isBackOrForward || !event.cancelable) return;

      event.preventDefault();
      isSure = await askToLeave();
      if (isSure) navigation?.traverseTo(destination.key);
    };

    // For a reload or a closed tab, browsers only allow their own question.
    const handleUnload = (event: BeforeUnloadEvent) => {
      if (!isSure) event.preventDefault();
    };

    document.addEventListener('click', handleClick, true);
    navigation?.addEventListener('navigate', handleHistory);
    window.addEventListener('beforeunload', handleUnload);
    return () => {
      document.removeEventListener('click', handleClick, true);
      navigation?.removeEventListener('navigate', handleHistory);
      window.removeEventListener('beforeunload', handleUnload);
    };
  }, [isUnsaved]);
}
