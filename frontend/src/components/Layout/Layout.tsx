import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import {
  Menu,
  LayoutDashboard,
  Folder,
  FileText,
  Settings,
  Satellite,
  Users,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetTitle,
} from '@/components/ui/sheet'

const drawerWidth = 240

const menuItems = [
  { text: 'Dashboard', icon: LayoutDashboard, path: '/' },
  { text: 'Files', icon: Folder, path: '/files' },
  { text: 'Logs', icon: FileText, path: '/logs' },
  { text: 'Services', icon: Settings, path: '/services' },
  { text: 'Visitors', icon: Users, path: '/visitors' },
]

interface LayoutProps {
  children: React.ReactNode
}

export default function Layout({ children }: LayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [isMobile, setIsMobile] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768)
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])

  const isActive = (path: string) =>
    location.pathname === path ||
    (path !== '/' && location.pathname.startsWith(path))

  const navContent = (
    <nav className="flex flex-col gap-1 px-3">
      {menuItems.map((item) => (
        <button
          key={item.text}
          onClick={() => {
            navigate(item.path)
            if (isMobile) setMobileOpen(false)
          }}
          className={cn(
            'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
            isActive(item.path)
              ? 'bg-primary/10 text-primary'
              : 'text-text-secondary hover:bg-glass-hover hover:text-text-primary'
          )}
        >
          <item.icon className="h-5 w-5" />
          {item.text}
        </button>
      ))}
    </nav>
  )

  const sidebarHeader = (
    <div className="flex items-center justify-center gap-2 px-4 py-4">
      <Satellite className="h-6 w-6 text-primary" />
      <span className="text-lg font-semibold text-primary">GOES Web</span>
    </div>
  )

  return (
    <div className="flex min-h-screen">
      {/* Mobile header */}
      <header
        className={cn(
          'fixed top-0 z-40 flex h-14 items-center gap-4 border-b border-border bg-surface/80 backdrop-blur-md px-4',
          'md:hidden',
          'w-full'
        )}
      >
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => setMobileOpen(true)}
          aria-label="open drawer"
        >
          <Menu className="h-5 w-5" />
        </Button>
        <span className="text-base font-semibold">GOES Satellite Receiver</span>
      </header>

      {/* Desktop header */}
      <header
        className="fixed top-0 z-40 hidden md:flex h-14 items-center gap-4 border-b border-border bg-surface/80 backdrop-blur-md px-6"
        style={{ left: drawerWidth, right: 0 }}
      >
        <span className="text-base font-semibold">GOES Satellite Receiver</span>
      </header>

      {/* Mobile Sheet sidebar */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-[240px] p-0 md:hidden">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          {sidebarHeader}
          {navContent}
        </SheetContent>
      </Sheet>

      {/* Desktop permanent sidebar */}
      <aside
        className="hidden md:flex flex-col fixed inset-y-0 left-0 border-r border-border bg-surface"
        style={{ width: drawerWidth }}
      >
        {sidebarHeader}
        {navContent}
      </aside>

      {/* Main content */}
      <main
        className={cn(
          'flex-1 min-h-screen bg-background overflow-hidden',
          'pt-14', // for header
          'p-3 sm:p-4 md:p-6',
          'md:ml-[240px]'
        )}
      >
        {children}
      </main>
    </div>
  )
}
