import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Privacy" };

export default function Privacy() {
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-3xl items-center justify-between px-5 py-5"><Logo /></header>
      <main className="article mx-auto max-w-3xl px-5 pb-20">
        <h1 className="font-display text-4xl font-medium text-ink">Privacy</h1>
        <p>AutoRank is made by {site.by}. This page explains what it stores and why. Last updated 15 December 2026.</p>
        <h2>Google account and Search Console</h2>
        <p>When you sign in with Google, AutoRank receives your name, email address and profile picture, and read-only access to Google Search Console (scope <code>webmasters.readonly</code>). AutoRank can&apos;t change anything in Search Console. The access token is kept encrypted (AES-GCM) so the app can read your data when you open it.</p>
        <p>Search Console data is read by your browser when you use the app and is not stored on our server, except the keywords you add to your calendar, their position at that time, and the position of pages you published through AutoRank.</p>
        <p>AutoRank&apos;s use of information received from Google APIs adheres to the <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>, including the Limited Use requirements. The data is used only to show you your opportunities and calendar, is never sold, never used for advertising and never used to train AI models.</p>
        <h2>Your AI key</h2>
        <p>Your Google Gemini key is saved only in your own browser (localStorage). Your browser sends it straight to Google when you write an article. It is never sent to AutoRank&apos;s server. Google&apos;s terms apply to what you send to Gemini.</p>
        <h2>WordPress</h2>
        <p>If you connect WordPress, your site address, username and application password are stored, the password encrypted. They are used only to send the articles you approve. You can disconnect in Settings, or revoke the application password in WordPress.</p>
        <h2>Articles</h2>
        <p>Drafts you write are stored so you can edit and approve them. Deleting a post from the calendar deletes it.</p>
        <h2>Deleting your data</h2>
        <p>Email <a href={`mailto:${site.email}`}>{site.email}</a> and everything is deleted within 7 days. You can also remove AutoRank&apos;s access at <a href="https://myaccount.google.com/permissions">myaccount.google.com/permissions</a>.</p>
        <p><Link href="/">← Back to AutoRank</Link></p>
      </main>
    </div>
  );
}
