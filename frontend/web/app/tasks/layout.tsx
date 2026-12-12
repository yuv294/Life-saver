import type { Metadata } from 'next'

// page.tsx is a client component, which cannot export metadata, so the title lives here.
export const metadata: Metadata = { title: 'All Tasks' }

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
