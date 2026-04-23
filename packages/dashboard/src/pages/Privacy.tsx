import { Link } from 'react-router';
import { useHead } from '../lib/useHead';

export default function Privacy() {
  useHead({
    title: 'Privacy Policy - Undraft',
    description: 'Learn how Undraft handles your data. Our privacy policy covers data collection, usage, storage, and your rights as a user.',
    canonical: 'https://undraft.page/privacy',
  });

  return (
    <div className="min-h-screen bg-[#0A0A0A] text-white noise-bg">
      <nav className="h-16 flex items-center px-6 md:px-10 border-b border-white/5">
        <Link to="/" className="flex items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded" aria-label="Undraft home">
          <img src="/undraft-logo.png" alt="Undraft" className="h-8 w-auto brightness-0 invert" />
        </Link>
      </nav>

      <main className="max-w-[720px] mx-auto px-6 py-16">
        <h1 className="font-heading text-3xl font-bold mb-2">Privacy Policy</h1>
        <p className="text-sm text-zinc-500 mb-12">Last updated: February 11, 2026</p>

        <div className="space-y-10 text-zinc-300 text-sm leading-relaxed">
          <section>
            <h2 className="text-lg font-semibold text-white mb-3">1. Introduction</h2>
            <p>
              Undraft ("we", "our", or "us") operates the undraft.page website and related services.
              This Privacy Policy explains how we collect, use, disclose, and safeguard your information
              when you use our service.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">2. Information We Collect</h2>
            <p className="mb-3">We collect information in the following ways:</p>
            <ul className="list-disc pl-5 space-y-2">
              <li>
                <strong className="text-white">Account Information:</strong> When you sign in with Google,
                we receive your name, email address, and profile picture.
              </li>
              <li>
                <strong className="text-white">Uploaded Content:</strong> Files you upload to create and
                manage your projects, including HTML files, images, and other assets.
              </li>
              <li>
                <strong className="text-white">Usage Data:</strong> Analytics data such as page views,
                device type, browser, country, and referrer information for projects you publish.
              </li>
              <li>
                <strong className="text-white">Comments:</strong> Any comments or annotations you or your
                collaborators leave on projects.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">3. How We Use Your Information</h2>
            <ul className="list-disc pl-5 space-y-2">
              <li>To provide, operate, and maintain our services</li>
              <li>To authenticate your identity and manage your account</li>
              <li>To store and serve your uploaded projects</li>
              <li>To provide analytics on your published projects</li>
              <li>To improve and develop new features</li>
              <li>To communicate with you about service updates</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">4. Data Storage & Security</h2>
            <p>
              Your data is stored on Google Cloud Platform infrastructure, including Cloud SQL (PostgreSQL)
              and Google Cloud Storage. We use industry-standard security measures to protect your data,
              including encrypted connections (HTTPS) and access controls.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">5. Third-Party Services</h2>
            <p>We use the following third-party services:</p>
            <ul className="list-disc pl-5 space-y-2 mt-3">
              <li><strong className="text-white">Google Sign-In:</strong> For authentication</li>
              <li><strong className="text-white">Google Cloud Platform:</strong> For data storage and hosting</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">6. Data Sharing</h2>
            <p>
              We do not sell your personal information. We may share data only in the following circumstances:
            </p>
            <ul className="list-disc pl-5 space-y-2 mt-3">
              <li>With your consent or at your direction</li>
              <li>To comply with legal obligations</li>
              <li>To protect our rights, privacy, safety, or property</li>
              <li>With service providers who assist in operating our platform (under strict data processing agreements)</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">7. Your Rights</h2>
            <p>You have the right to:</p>
            <ul className="list-disc pl-5 space-y-2 mt-3">
              <li>Access the personal data we hold about you</li>
              <li>Request correction of inaccurate data</li>
              <li>Request deletion of your data and account</li>
              <li>Export your uploaded content at any time</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">8. Cookies</h2>
            <p>
              We use essential cookies for authentication and session management. We do not use
              third-party tracking cookies or advertising cookies.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">9. Children's Privacy</h2>
            <p>
              Our service is not directed to children under 13. We do not knowingly collect personal
              information from children under 13.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">10. Changes to This Policy</h2>
            <p>
              We may update this Privacy Policy from time to time. We will notify you of any changes by
              posting the new policy on this page and updating the "Last updated" date.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">11. Contact Us</h2>
            <p>
              If you have any questions about this Privacy Policy, please contact us at{' '}
              <a href="mailto:privacy@undraft.page" className="text-indigo-400 hover:text-indigo-300 transition-colors">
                privacy@undraft.page
              </a>.
            </p>
          </section>
        </div>

        <div className="mt-16 pt-8 border-t border-white/5">
          <Link to="/" className="text-sm text-zinc-500 hover:text-white transition-colors">
            &larr; Back to home
          </Link>
        </div>
      </main>
    </div>
  );
}
