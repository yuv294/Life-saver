import type { Metadata } from 'next'
import './globals.css'
import { AuthProvider } from '@/lib/auth-context'
import { ThemeProvider } from '@/lib/theme-context'
import { MotionProvider } from '@/lib/motion-context'
import { ToastProvider } from '@/components/Toast'
import StarField from '@/components/StarField'

export const metadata: Metadata = {
  title: { default: 'Today — Life Saver', template: '%s — Life Saver' },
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
              <ToastProvider>
                <div id="app-root" className="relative z-10 min-h-screen">
                  <a href="#main" className="skip-link">Skip to main content</a>
                  {children}
                </div>
              </ToastProvider>
            </AuthProvider>
          </MotionProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
