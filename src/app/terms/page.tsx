import type { Metadata } from 'next';
import { LegalPage, Section } from '@/components/legal/legal-page';

export const metadata: Metadata = { title: 'Terms of Service' };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service" updated="22 December 2026">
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
          <li>Don&apos;t use automated tools to scrape the job board or AI features.</li>
          <li>Don&apos;t upload content you have no right to use, or anything unlawful.</li>
        </ul>
        <p>We may suspend accounts that break these rules.</p>
      </Section>
      <Section heading="Organisations posting on Offerline">
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Only post real, open roles at your own organisation, with honest pay, location and requirements.</li>
          <li>Never charge applicants any fee or deposit, or ask for ID documents, bank details or OTPs before an offer. India&apos;s National Internship Portal terms also bar charging students.</li>
          <li>Use applicants&apos; details only to assess them for the role they applied to. Don&apos;t sell them, add them to marketing lists or share them outside your hiring team.</li>
          <li>Every posting is checked automatically and shown to students with its trust result. We may remove postings or suspend organisations that break these rules.</li>
        </ul>
      </Section>
      <Section heading="Job listings, pay data and AI feedback">
        <p>Job listings come from organisations posting on Offerline, Unstop, employers' careers sites and other job boards. Offerline does not employ, vet or guarantee any organisation. The trust check and Odds score are automated guidance: a clean result doesn't guarantee a listing is genuine, so confirm details with the employer, and never pay a fee or share ID documents to get a job. Pay figures are published estimates with sources shown. Readiness scores and AI feedback are guidance, not a prediction of any hiring decision. Check AI suggestions before using them and never add skills or experience you don&apos;t have.</p>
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
