import type { Metadata } from 'next'
import './globals.css'
import { AuthProvider } from '@/lib/auth-context'
import { ThemeProvider } from '@/lib/theme-context'
import { MotionProvider } from '@/lib/motion-context'
import StarField from '@/components/StarField'

export const metadata: Metadata = {
  title: 'Life Saver — Priority, Not Panic',
  description: 'Your AI-powered gentle planner. One thing at a time.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark">
      <body>
        <ThemeProvider>
          <MotionProvider>
            <AuthProvider>
              <StarField />
              <div id="app-root" className="relative z-10 min-h-screen">
                {children}
              </div>
            </AuthProvider>
          </MotionProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
