import type { Metadata } from 'next';
import { LegalPage, Section } from '@/components/legal/legal-page';

export const metadata: Metadata = { description: 'The rules for using Offerline.' };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service" updated="23 December 2026">
      <Section heading="Using Offerline">
        <p>Offerline is a free tool to organise a job search: tracking applications, preparing resumes and practising interviews. By creating an account you agree to these terms and to the Privacy Policy. You must be at least 18.</p>
      </Section>
      <Section heading="Your account">
        <p>Keep your password private and tell us if you think your account has been accessed by someone else. You are responsible for what happens under your account. One person per account.</p>
      </Section>
      <Section heading="Your content">
        <p>You own what you put into Offerline. You give us permission to store and process it only to provide the service to you. You can delete it at any time.</p>
      </Section>
      <Section heading="Acceptable use">
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Don&apos;t try to access other people&apos;s data, probe or overload the service, or get around rate limits.</li>
          <li>Don&apos;t use automated tools to scrape Offerline or its AI features.</li>
          <li>Don&apos;t upload content you have no right to use, or anything unlawful.</li>
        </ul>
        <p>We may suspend accounts that break these rules.</p>
      </Section>
      <Section heading="Target research, pay data and AI feedback">
        <p>Target research (eligibility, skills, interview rounds, hiring seasons) is gathered automatically from the web and AI, labelled with where it came from, and can be wrong or out of date. Confirm details on the company&apos;s own careers page, and never pay a fee or share ID documents to get a job. Openings come from Unstop and employers&apos; careers sites. Pay figures are published estimates with sources shown. Readiness scores, forecasts and AI feedback are guidance, not a prediction of any hiring decision. Check AI suggestions before using them and never add skills or experience you don&apos;t have.</p>
      </Section>
      <Section heading="Availability">
        <p>We aim to keep Offerline running but provide it &quot;as is&quot;, without guarantees of uptime or fitness for a particular purpose. Keep your own backups of anything important; you can export them from Settings.</p>
      </Section>
      <Section heading="Liability">
        <p>To the extent the law allows, Offerline is not liable for indirect losses, missed opportunities or decisions made using the service.</p>
      </Section>
      <Section heading="Ending your use">
        <p>You can delete your account at any time from Settings. Inactive accounts are deleted after 24 months, as described in the Privacy Policy.</p>
      </Section>
      <Section heading="Changes and law">
        <p>We may update these terms; meaningful changes will be dated and you will be asked to accept them. These terms are governed by the laws of India.</p>
      </Section>
    </LegalPage>
  );
}
