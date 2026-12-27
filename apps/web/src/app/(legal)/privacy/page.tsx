import React from 'react';
import type { Metadata } from 'next';
import { ContactLink, LegalPage, LegalSection } from '@/features/legal';

export const metadata: Metadata = {
  title: 'Privacy | Three Bugs Workspace',
  description: 'What Three Bugs Workspace saves about you, who can see it, and how to have it deleted.',
};

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy"
      intro="What we save about you, why, and who can see it. In plain words."
      updated="26 December 2026"
    >
      <LegalSection title="Who we are">
        <p>
          Three Bugs Studio runs this website. Questions about your data? Write to <ContactLink />.
        </p>
        <p>
          The program is open source, so others can run their own copy. This page is only about the copy on this
          website.
        </p>
      </LegalSection>
      <LegalSection title="What we save">
        <ul>
          <li>
            <strong>Your account:</strong> your name, your email address, your picture if you have one, and your
            settings. We keep your password only in a scrambled form that we cannot read.
          </li>
          <li>
            <strong>Two-factor login:</strong> if you turn it on, the key that you share with your app, locked with a
            secret of ours, and your recovery codes in a scrambled form. Owners and admins of your studio see that you
            use it.
          </li>
          <li>
            <strong>Google or GitHub login:</strong> if you use it, we get your name, email address, picture and
            account number from them. We never get your password.
          </li>
          <li>
            <strong>Your work:</strong> projects, tasks, comments, approvals, tickets, ideas, chat messages and the
            pictures you add.
          </li>
          <li>
            <strong>Tickets:</strong> also which browser you used and the size of its window, so that the studio can
            find the problem.
          </li>
          <li>
            <strong>A log of logins and changes:</strong> who logged in, who changed what and when, with the IP
            address. Also when somebody tried your account with a wrong password. It helps a studio find mistakes and
            misuse.
          </li>
        </ul>
      </LegalSection>
      <LegalSection title="What we do not do">
        <p>We do not sell your data, show ads, or use tracking tools.</p>
      </LegalSection>
      <LegalSection title="Who can see it">
        <ul>
          <li>
            <strong>The studio you work with</strong> sees what you do in its workspace. Its owner can read the log of
            logins and changes.
          </li>
          <li>
            <strong>Clients</strong> see only the projects they were invited to, and no internal tasks or team chat.
          </li>
          <li>
            <strong>Services that run the website for us:</strong> Vercel (website), Render (server), Neon (database)
            and Resend (emails). They may process your data in other countries.
          </li>
          <li>
            <strong>Sentry</strong> tells us when something breaks. It gets the error, where in our code it happened and
            the internal number of your account, but not your name, your email address or what you wrote.
          </li>
          <li>
            <strong>Paddle,</strong> once paid plans open: it takes the payments and gets what it needs for that. We
            never see your full card number.
          </li>
          <li>
            <strong>Tools a studio connects,</strong> such as Slack or GitHub, get the messages that the studio chose
            to send there.
          </li>
        </ul>
      </LegalSection>
      <LegalSection title="Cookies">
        <p>
          We use cookies only to log you in and keep you logged in. Your browser also remembers your theme and whether
          the menu is small. Profile pictures from Google and GitHub are loaded from their servers.
        </p>
      </LegalSection>
      <LegalSection title="How long we keep it">
        <p>
          We keep your data as long as your account exists. When a studio removes you, you lose access to its
          projects, but your account and what you wrote there stay.
        </p>
        <p>Some things are deleted by themselves, once a day:</p>
        <ul>
          <li>Entries in the log of logins and changes after 12 months.</li>
          <li>Notifications after 90 days.</li>
          <li>Invitations 30 days after they were used, taken back or ran out.</li>
          <li>Logins and links from our emails when they run out.</li>
        </ul>
        <p>Projects, tasks, comments, tickets and chat messages are not deleted by age.</p>
        <p>
          When you delete your account, we erase your name, email address, picture, password, two-factor login and logins at once. What
          you wrote stays for the studio under the name "Deleted person". If somebody typed your name into a text, it
          stays there too.
        </p>
        <p>
          When an owner deletes a studio, everything in it is erased. Paddle keeps invoices as long as the law asks
          for it.
        </p>
        <p>
          We keep encrypted copies of the database for up to 14 days, in case something breaks. Deleted data stays in
          them until they are deleted too. If we ever have to use a copy, we delete your data from it again.
        </p>
      </LegalSection>
      <LegalSection title="Your data is yours">
        <p>
          You can change your name, picture and email address in the settings, and delete your account there. An owner
          can delete the whole studio there too. To get a copy of your data, write to <ContactLink /> from the email
          address of your account. If your data belongs to the work of a studio, we may have to ask that studio first.
        </p>
      </LegalSection>
      <LegalSection title="Changes">
        <p>If we change this page, we change the date at the top.</p>
      </LegalSection>
    </LegalPage>
  );
}
