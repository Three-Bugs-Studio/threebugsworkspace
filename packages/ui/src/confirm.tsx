'use client';

import * as React from 'react';
import { Button, type ButtonProps } from './button';
import { Dialog } from './dialog';

interface Question {
  title: string;
  /** What happens then. */
  text?: string;
  /** The word on the button that says yes. */
  action: string;
  /** The word on the button that says no. */
  cancel?: string;
  variant?: ButtonProps['variant'];
}

let ask: ((question: Question & { resolve: (isSure: boolean) => void }) => void) | undefined;

/** Asks before something that is hard to undo. Needs one ConfirmHost in the page. */
export const confirm = (question: Question) =>
  new Promise<boolean>((resolve) => (ask ? ask({ ...question, resolve }) : resolve(false)));

export function ConfirmHost() {
  const [question, setQuestion] = React.useState<Parameters<NonNullable<typeof ask>>[0] | null>(null);
  React.useEffect(() => {
    ask = setQuestion;
    return () => {
      ask = undefined;
    };
  }, []);

  if (!question) return null;
  const answer = (isSure: boolean) => {
    setQuestion(null);
    question.resolve(isSure);
  };
  return (
    <Dialog title={question.title} description={question.text} onClose={() => answer(false)}>
      <div className="flex flex-wrap justify-end gap-3">
        <Button type="button" variant="secondary" onClick={() => answer(false)}>
          {question.cancel ?? 'Cancel'}
        </Button>
        <Button type="button" variant={question.variant ?? 'danger'} onClick={() => answer(true)}>
          {question.action}
        </Button>
      </div>
    </Dialog>
  );
}
