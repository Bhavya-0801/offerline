import type { Metadata } from 'next';
import { LegalPage, Section } from '@/components/legal/legal-page';

export const metadata: Metadata = { title: 'Privacy Policy' };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="22 December 2026">
      <Section heading="Summary">
        <p>Offerline stores the information you put into it so you can use it across devices. We do not sell your data or show ads. We share your details with an organisation only when you apply to one of its postings on Offerline, and only what you put in that application. You can export or permanently delete everything at any time from Settings.</p>
      </Section>
      <Section heading="What we collect">
        <ul className="list-disc pl-5 space-y-1.5">
          <li><strong>Account:</strong> your email address and a hashed password, handled by our authentication provider (Supabase).</li>
          <li><strong>Your workspace:</strong> the profile, applications, notes, resume text, interview answers and practice progress you enter.</li>
          <li><strong>Applications you send:</strong> when you apply to a posting on Offerline, the name, contact details, education, skills, links, resume link and note in your application, plus your account email.</li>
          <li><strong>Organisation accounts:</strong> the organisation&apos;s name, website, description and the sign-in email (used to verify that it belongs to the organisation&apos;s domain), its postings, and the applications it receives.</li>
          <li><strong>Consent records:</strong> which version of these terms and this policy you accepted, and when.</li>
          <li><strong>Error reports:</strong> technical details when something breaks (message, page path, browser type). These do not include your workspace content.</li>
          <li><strong>Usage analytics (optional):</strong> only if you allow it in the cookie banner. Anonymous page-view and performance measurements via Vercel Analytics and Speed Insights, which do not use cookies or identify you.</li>
        </ul>
      </Section>
      <Section heading="How we use it">
        <p>To run the service: sign you in, save and sync your workspace, deliver applications to the organisation you applied to, keep the service secure (for example rate limiting by IP address), and fix errors. Nothing else.</p>
      </Section>
      <Section heading="Applying to organisations">
        <p>An organisation sees only the applications sent to its own postings, never your workspace, tracker, resume analyses or interview practice. It can mark your application as shortlisted, interviewing, offer made or not selected, and you see that status in Offerline. Notes an organisation writes about you are private to it. You can withdraw an application from the job board at any time, which deletes it from the organisation&apos;s view. Once an organisation contacts you or downloads your details, its own privacy policy applies to that copy.</p>
      </Section>
      <Section heading="AI features">
        <p>When you click an AI review button, the specific resume, job description or interview answer is sent to Google&apos;s Gemini API to generate feedback. It is not stored by Offerline. Google&apos;s handling of that request is covered by the Gemini API terms. If you never use AI features, nothing is sent.</p>
      </Section>
      <Section heading="Where it is stored">
        <p>Your account and workspace are stored in a Supabase database in Mumbai, India (AWS ap-south-1). The website is hosted on Vercel. Each account can only read its own data, and an organisation can read only the applications sent to its postings; this is enforced by row-level security in the database.</p>
      </Section>
      <Section heading="Cookies">
        <p>We use essential cookies to keep you signed in. They are required for the service to work. We store your cookie choice and a copy of your workspace in your browser&apos;s local storage so the app loads quickly. Optional analytics run only with your permission.</p>
      </Section>
      <Section heading="How long we keep it">
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Your workspace: until you delete it or your account.</li>
          <li>Postings and the applications they received: until the organisation deletes the posting or its account. Closed listings leave the public job board after 30 days.</li>
          <li>Accounts with no sign-in activity for 24 months: deleted automatically with all their data.</li>
          <li>Sign-ups never confirmed by email: deleted after 30 days.</li>
          <li>Error reports: deleted after 30 days. Rate-limit counters: deleted after 2 days.</li>
        </ul>
      </Section>
      <Section heading="Your rights">
        <p>You can view and edit your data in the app, export it as JSON from Settings, and delete your account from Settings, which removes your data from our database immediately. Under India&apos;s Digital Personal Data Protection Act, 2023 and similar laws, you may also ask us about your data or raise a grievance by opening an issue on the project&apos;s GitHub repository (github.com/Bhavya-0801/offerline).</p>
      </Section>
      <Section heading="Children">
        <p>Offerline is meant for college students and graduates. Do not use it if you are under 18.</p>
      </Section>
      <Section heading="Changes">
        <p>If we change this policy in a meaningful way we will update the date above and ask you to accept the new version.</p>
      </Section>
    </LegalPage>
  );
}
