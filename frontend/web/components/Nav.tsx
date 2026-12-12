'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useAuth } from '@/lib/auth-context'
import { useTheme } from '@/lib/theme-context'
import { useMotionPref } from '@/lib/motion-context'
import { motion } from 'framer-motion'
import StreakFlame from './StreakFlame'

export default function Nav({ onAdd }: { onAdd?: () => void }) {
  const { user, signIn, signOut, calendarConnected, connectCalendar } = useAuth()
  const { theme, toggle } = useTheme()
  const { motionOff, systemReduced, toggle: toggleMotion } = useMotionPref()
  const path = usePathname()

  const links = [
    { href: '/', label: 'Today' },
    { href: '/tasks', label: 'All Tasks' },
    { href: '/journey', label: 'Journey' },
  ]

  return (
    <header className="flex flex-wrap items-center justify-between px-6 pt-6 pb-3 gap-x-4 gap-y-3">
      {/* Logo */}
      <Link href="/" className="flex items-center gap-2 flex-shrink-0">
        <span aria-hidden="true" style={{ color: 'var(--amber)', fontSize: 18 }}>✦</span>
        <span className="sr-only sm:not-sr-only" style={{ fontFamily: 'Fraunces, serif', color: 'var(--text)', fontSize: 17, fontWeight: 700 }}>
          Life Saver
        </span>
      </Link>

      {/* Nav pills */}
      <nav aria-label="Main" className="flex items-center gap-0.5 card px-2 py-1.5 rounded-2xl">
        {links.map(l => (
          <Link key={l.href} href={l.href} aria-current={path === l.href ? 'page' : undefined} className="relative px-2.5 sm:px-4 py-1.5 whitespace-nowrap rounded-xl text-sm font-medium transition-colors duration-200"
            style={{ color: path === l.href ? 'var(--text)' : 'var(--text-muted)' }}
          >
            {path === l.href && (
              <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-xl"
                style={{ background: 'var(--surface-hover)', border: '1px solid var(--border)' }}
                transition={{ type: 'spring', stiffness: 400, damping: 35 }}
              />
            )}
            <span className="relative z-10">{l.label}</span>
          </Link>
        ))}
      </nav>

      {/* Right side */}
      <div className="flex items-center gap-3 flex-shrink-0 ml-auto">
        {user && <StreakFlame />}

        {/* Calendar connect */}
        {user && !calendarConnected && (
          <button onClick={connectCalendar}
            className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium card transition-colors"
            style={{ color: 'var(--text-muted)' }}
            title="Connect Google Calendar so scheduling can read/write real events"
          >
            <span aria-hidden="true">📅</span> Connect Calendar
          </button>
        )}

        {/* Add task button */}
        {onAdd && (
          <button onClick={onAdd}
            className="flex items-center gap-1.5 px-4 py-2 rounded-2xl text-sm font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 anim-pulse-glow"
            style={{ background: 'var(--btn-blue)' }}
          >
            <span aria-hidden="true">+</span> Add Task
          </button>
        )}

        {/* Pause background motion (already off when the system asks for reduced motion) */}
        {!systemReduced && (
          <button onClick={toggleMotion}
            className="w-9 h-9 card rounded-full flex items-center justify-center text-xs hover:scale-110 transition-transform"
            style={{ color: 'var(--text)' }}
            title={motionOff ? 'Play motion' : 'Pause motion'}
            aria-label={motionOff ? 'Play motion' : 'Pause motion'}
          >
            <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
              {motionOff ? <path d="M2.5 1v10l8-5z" /> : <path d="M2 1h3v10H2zM7 1h3v10H7z" />}
            </svg>
          </button>
        )}

        {/* Theme toggle */}
        <button onClick={toggle}
          className="w-9 h-9 card rounded-full flex items-center justify-center text-base hover:scale-110 transition-transform"
          title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
        >
          <span aria-hidden="true">{theme === 'dark' ? '☀' : '🌙'}</span>
        </button>

        {/* User */}
        {user ? (
          <button onClick={signOut} className="flex items-center gap-2 text-sm transition-colors"
            style={{ color: 'var(--text-muted)' }}
            title="Sign out"
          >
            {user.photoURL
              ? <img src={user.photoURL} alt="" className="w-7 h-7 rounded-full" />
              : <div aria-hidden="true" className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold"
                  style={{ background: 'var(--btn-blue)', color: '#fff' }}
                >{user.displayName?.[0] ?? '?'}</div>
            }
            <span className="hidden sm:inline font-medium">{user.displayName?.split(' ')[0]}</span>
            <span className="sr-only">Sign out</span>
          </button>
        ) : (
          <button onClick={signIn} className="text-sm font-semibold transition-colors"
            style={{ color: 'var(--ink-blue)' }}
          >
            Sign in
          </button>
        )}
      </div>
    </header>
  )
}
