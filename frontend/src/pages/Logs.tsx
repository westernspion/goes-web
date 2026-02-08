import { useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { FileText } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import LogViewer from '@/components/LogViewer/LogViewer'

interface LogInfo {
  name: string
  path: string
  size: number
  modified: number
  exists: boolean
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

export default function LogsPage() {
  const { name } = useParams<{ name?: string }>()
  const navigate = useNavigate()

  const { data: logs } = useQuery<LogInfo[]>({
    queryKey: ['logs'],
    queryFn: async () => {
      const response = await fetch('/api/logs/')
      if (!response.ok) throw new Error('Failed to fetch logs')
      return response.json()
    },
  })

  return (
    <div>
      <h1 className="text-2xl sm:text-3xl font-bold mb-4 sm:mb-6">Log Viewer</h1>

      {/* Mobile: horizontal log selector */}
      <div className="flex md:hidden gap-2 mb-4 flex-wrap">
        {logs?.map((log) => (
          <button
            key={log.name}
            onClick={() => navigate(`/logs/${log.name}`)}
            disabled={!log.exists}
            className={cn(
              'inline-flex items-center rounded-md px-3 py-1 text-sm font-medium transition-colors',
              name === log.name
                ? 'bg-primary text-background'
                : 'border border-border text-text-secondary hover:text-text-primary hover:bg-glass-hover',
              !log.exists && 'opacity-50 cursor-not-allowed'
            )}
          >
            {log.name}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-6">
        {/* Desktop: sidebar */}
        <div className="hidden md:block md:col-span-3">
          <Card>
            <CardContent className="p-4 sm:p-6">
              <h3 className="text-lg font-semibold mb-3">Available Logs</h3>
              <nav className="flex flex-col gap-1">
                {logs?.map((log) => (
                  <button
                    key={log.name}
                    onClick={() => navigate(`/logs/${log.name}`)}
                    className={cn(
                      'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors text-left',
                      name === log.name
                        ? 'bg-primary/10 text-primary'
                        : 'text-text-secondary hover:bg-glass-hover hover:text-text-primary'
                    )}
                  >
                    <FileText className={cn(
                      'h-5 w-5',
                      log.exists ? 'text-primary' : 'text-text-muted'
                    )} />
                    <div className="flex-1 min-w-0">
                      <span className="block">{log.name}</span>
                      {log.exists ? (
                        <span className="text-xs text-text-muted">{formatSize(log.size)}</span>
                      ) : (
                        <Badge variant="warning" className="text-[0.6rem] px-1.5 py-0">Not found</Badge>
                      )}
                    </div>
                  </button>
                ))}
              </nav>
            </CardContent>
          </Card>
        </div>

        <div className="md:col-span-9">
          <LogViewer logName={name || ''} />
        </div>
      </div>
    </div>
  )
}
