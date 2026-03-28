import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'TechFlow Support — OpenAI Agents SDK Next.js Example',
  description:
    'Advanced multi-agent customer support demo built with the OpenAI Agents SDK and Next.js. Features agent handoffs, tool execution, and human-in-the-loop approval.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
