import { useState, useEffect, useRef, useCallback } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Box,
  Card,
  CircularProgress,
  FormControlLabel,
  IconButton,
  Switch,
  Typography,
  Alert,
  Tooltip,
} from '@mui/material'
import {
  Refresh as RefreshIcon,
  VerticalAlignBottom as ScrollBottomIcon,
} from '@mui/icons-material'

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
      <Alert severity="info">Select a log file to view</Alert>
    )
  }

  if (isLoading) {
    return (
      <Box display="flex" justifyContent="center" p={4}>
        <CircularProgress />
      </Box>
    )
  }

  if (error) {
    return (
      <Alert severity="error">
        Failed to load log: {error instanceof Error ? error.message : 'Unknown error'}
      </Alert>
    )
  }

  return (
    <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <Box
        sx={{
          p: { xs: 1, sm: 2 },
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: 1,
          borderColor: 'divider',
          flexWrap: { xs: 'wrap', sm: 'nowrap' },
          gap: 1,
        }}
      >
        <Typography variant="h6" sx={{ fontSize: { xs: '1rem', sm: '1.25rem' } }}>
          {logName}.log
        </Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 0.5, sm: 1 } }}>
          <FormControlLabel
            control={
              <Switch
                checked={follow}
                onChange={(e) => setFollow(e.target.checked)}
                color="primary"
                size="small"
              />
            }
            label={
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, fontSize: { xs: '0.75rem', sm: '0.875rem' } }}>
                Follow
                {isStreaming && (
                  <Box
                    sx={{
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      bgcolor: 'success.main',
                      animation: 'pulse 1s infinite',
                      '@keyframes pulse': {
                        '0%, 100%': { opacity: 1 },
                        '50%': { opacity: 0.5 },
                      },
                    }}
                  />
                )}
              </Box>
            }
            sx={{ mr: { xs: 0, sm: 1 } }}
          />
          <Tooltip title="Scroll to bottom">
            <IconButton onClick={scrollToBottom} size="small">
              <ScrollBottomIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Refresh">
            <IconButton onClick={() => refetch()} size="small">
              <RefreshIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      </Box>
      <Box
        ref={logContainerRef}
        sx={{
          flex: 1,
          overflow: 'auto',
          bgcolor: '#0d1117',
          p: { xs: 1, sm: 2 },
          fontFamily: 'monospace',
          fontSize: { xs: '0.7rem', sm: '0.85rem' },
          lineHeight: 1.5,
          minHeight: { xs: 300, sm: 400 },
          maxHeight: { xs: 'calc(100vh - 250px)', sm: 'calc(100vh - 300px)' },
        }}
      >
        {allLines.map((line, index) => (
          <Box
            key={index}
            sx={{
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-all',
              color: line.includes('ERROR') || line.includes('error')
                ? 'error.main'
                : line.includes('WARN') || line.includes('warning')
                ? 'warning.main'
                : 'text.primary',
            }}
          >
            {line}
          </Box>
        ))}
      </Box>
      <Box sx={{ p: { xs: 0.5, sm: 1 }, borderTop: 1, borderColor: 'divider' }}>
        <Typography variant="caption" color="text.secondary" sx={{ fontSize: { xs: '0.65rem', sm: '0.75rem' } }}>
          {data?.total_lines || 0} total | {allLines.length} shown
          {follow && ' | Live'}
        </Typography>
      </Box>
    </Card>
  )
}
