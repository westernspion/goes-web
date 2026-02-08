import { useState, useEffect, useRef, useCallback } from 'react'
import { useQuery } from '@tanstack/react-query'
import { RotateCcw, ArrowDownToLine, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

interface LogContent {
  name: string
  lines: string[]
  total_lines: number
}

interface LogViewerProps {
  logName: string
}

export default function LogViewer({ logName }: LogViewerProps) {
  const [follow, setFollow] = useState(false)
  const [streamedLines, setStreamedLines] = useState<string[]>([])
  const [isStreaming, setIsStreaming] = useState(false)
  const logContainerRef = useRef<HTMLDivElement>(null)
  const eventSourceRef = useRef<EventSource | null>(null)

  const { data, isLoading, error, refetch } = useQuery<LogContent>({
    queryKey: ['log', logName],
    queryFn: async () => {
      const response = await fetch(`/api/logs/${logName}?lines=500`)
      if (!response.ok) throw new Error('Failed to fetch log')
      return response.json()
    },
    enabled: !!logName,
  })

  const scrollToBottom = useCallback(() => {
    if (logContainerRef.current) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight
    }
  }, [])

  useEffect(() => {
    if (follow && logName) {
      setIsStreaming(true)
      const eventSource = new EventSource(`/api/logs/${logName}/stream`)
      eventSourceRef.current = eventSource

      eventSource.addEventListener('log', (event) => {
        setStreamedLines((prev) => [...prev.slice(-1000), event.data])
      })

      eventSource.onerror = () => {
        setIsStreaming(false)
        eventSource.close()
      }

      return () => {
        eventSource.close()
        setIsStreaming(false)
      }
    } else {
      if (eventSourceRef.current) {
        eventSourceRef.current.close()
      }
      setStreamedLines([])
      setIsStreaming(false)
    }
  }, [follow, logName])

  useEffect(() => {
    if (follow) {
      scrollToBottom()
    }
  }, [streamedLines, follow, scrollToBottom])

  useEffect(() => {
    if (data && !follow) {
      scrollToBottom()
    }
  }, [data, follow, scrollToBottom])

  const allLines = follow && streamedLines.length > 0
    ? [...(data?.lines || []), ...streamedLines]
    : (data?.lines || [])

  if (!logName) {
    return (
      <Alert variant="info">
        <AlertDescription>Select a log file to view</AlertDescription>
      </Alert>
    )
  }

  if (isLoading) {
    return (
      <div className="flex justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  if (error) {
    return (
      <Alert variant="error">
        <AlertDescription>
          Failed to load log: {error instanceof Error ? error.message : 'Unknown error'}
        </AlertDescription>
      </Alert>
    )
  }

  return (
    <Card className="h-full flex flex-col">
      <div className="p-2 sm:p-4 flex items-center justify-between border-b border-border flex-wrap sm:flex-nowrap gap-2">
        <h3 className="text-base sm:text-lg font-semibold">{logName}.log</h3>
        <div className="flex items-center gap-1 sm:gap-2">
          <label className="flex items-center gap-2 text-xs sm:text-sm cursor-pointer">
            <Switch
              checked={follow}
              onCheckedChange={setFollow}
            />
            <span className="flex items-center gap-1">
              Follow
              {isStreaming && (
                <span className="inline-block w-2 h-2 rounded-full bg-success animate-pulse-dot" />
              )}
            </span>
          </label>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon-sm" onClick={scrollToBottom}>
                <ArrowDownToLine className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Scroll to bottom</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon-sm" onClick={() => refetch()}>
                <RotateCcw className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Refresh</TooltipContent>
          </Tooltip>
        </div>
      </div>
      <div
        ref={logContainerRef}
        className="flex-1 overflow-auto bg-[#0d1117] p-2 sm:p-4 font-mono text-[0.7rem] sm:text-[0.85rem] leading-relaxed min-h-[300px] sm:min-h-[400px] max-h-[calc(100vh-250px)] sm:max-h-[calc(100vh-300px)]"
      >
        {allLines.map((line, index) => (
          <div
            key={index}
            className={cn(
              'whitespace-pre-wrap break-all',
              (line.includes('ERROR') || line.includes('error'))
                ? 'text-error'
                : (line.includes('WARN') || line.includes('warning'))
                ? 'text-warning'
                : 'text-text-primary'
            )}
          >
            {line}
          </div>
        ))}
      </div>
      <div className="px-2 py-1 sm:px-4 sm:py-2 border-t border-border">
        <span className="text-[0.65rem] sm:text-xs text-text-secondary">
          {data?.total_lines || 0} total | {allLines.length} shown
          {follow && ' | Live'}
        </span>
      </div>
    </Card>
  )
}
