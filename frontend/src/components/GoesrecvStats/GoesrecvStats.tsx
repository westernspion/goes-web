import { useQuery } from '@tanstack/react-query'
import { Signal, SignalZero } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

interface GoesrecvStatsResponse {
  connected: boolean
  last_update: string | null
  stats: {
    timestamp?: string
    frequency?: number
    gain?: number
    omega?: number
    viterbi_errors?: number
    reed_solomon_errors?: number
    packets_ok?: number
    packets_dropped?: number
  }
}

function getViterbiQuality(viterbi: number): { label: string; variant: 'success' | 'warning' | 'error' } {
  if (viterbi < 50) return { label: 'Excellent', variant: 'success' }
  if (viterbi < 200) return { label: 'Good', variant: 'success' }
  if (viterbi < 400) return { label: 'Fair', variant: 'warning' }
  return { label: 'Poor', variant: 'error' }
}

export default function GoesrecvStats() {
  const { data, isLoading } = useQuery<GoesrecvStatsResponse>({
    queryKey: ['goesrecv-stats'],
    queryFn: async () => {
      const response = await fetch('/api/services/goesrecv/stats')
      if (!response.ok) throw new Error('Failed to fetch stats')
      return response.json()
    },
    refetchInterval: 1000,
  })

  const stats = data?.stats || {}
  const connected = data?.connected || false
  const viterbi = stats.viterbi_errors ?? 0
  const quality = getViterbiQuality(viterbi)

  return (
    <Card>
      <CardContent className="p-3 sm:p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            {connected ? (
              <Signal className="h-5 w-5 text-success" />
            ) : (
              <SignalZero className="h-5 w-5 text-text-muted" />
            )}
            <h3 className="text-base sm:text-lg font-semibold">goesrecv</h3>
          </div>
          <Badge variant={connected ? 'success' : 'default'}>
            {connected ? 'Connected' : 'Disconnected'}
          </Badge>
        </div>

        {isLoading ? (
          <Progress value={undefined} className="h-1.5" />
        ) : connected && Object.keys(stats).length > 0 ? (
          <div>
            {/* Viterbi - main signal quality indicator */}
            <div className="mb-4">
              <div className="flex justify-between items-center mb-1">
                <span className="text-sm text-text-secondary">
                  Viterbi Error Rate
                </span>
                <Badge variant={quality.variant}>{quality.label}</Badge>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-mono font-semibold">
                  {viterbi}
                </span>
                <span className="text-sm text-text-secondary">errors/s</span>
              </div>
              <Tooltip>
                <TooltipTrigger asChild>
                  <div>
                    <Progress
                      value={Math.min(100, (viterbi / 500) * 100)}
                      className="h-1.5 mt-1"
                      indicatorClassName={cn(
                        quality.variant === 'success' && 'bg-success',
                        quality.variant === 'warning' && 'bg-warning',
                        quality.variant === 'error' && 'bg-error'
                      )}
                    />
                  </div>
                </TooltipTrigger>
                <TooltipContent>
                  Lower is better. &lt;50 excellent, &lt;200 good, &lt;400 fair
                </TooltipContent>
              </Tooltip>
            </div>

            {/* Other stats in a grid */}
            <div className="grid grid-cols-2 gap-3">
              {stats.frequency !== undefined && (
                <div>
                  <span className="text-xs text-text-secondary">Freq Offset</span>
                  <p className="text-sm font-mono">
                    {(stats.frequency / 1000).toFixed(1)} kHz
                  </p>
                </div>
              )}

              {stats.gain !== undefined && (
                <div>
                  <span className="text-xs text-text-secondary">Gain</span>
                  <p className="text-sm font-mono">
                    {stats.gain.toFixed(1)} dB
                  </p>
                </div>
              )}

              {stats.omega !== undefined && (
                <div>
                  <span className="text-xs text-text-secondary">Omega</span>
                  <p className="text-sm font-mono">
                    {stats.omega.toFixed(3)}
                  </p>
                </div>
              )}

              {stats.reed_solomon_errors !== undefined && (
                <div>
                  <span className="text-xs text-text-secondary">RS Errors</span>
                  <p className="text-sm font-mono">
                    {stats.reed_solomon_errors}
                  </p>
                </div>
              )}

              {stats.packets_ok !== undefined && (
                <div>
                  <span className="text-xs text-text-secondary">Packets OK</span>
                  <p className="text-sm font-mono text-success">
                    {stats.packets_ok}
                  </p>
                </div>
              )}

              {stats.packets_dropped !== undefined && (
                <div>
                  <span className="text-xs text-text-secondary">Dropped</span>
                  <p className={cn(
                    'text-sm font-mono',
                    stats.packets_dropped > 0 ? 'text-warning' : 'text-text-primary'
                  )}>
                    {stats.packets_dropped}
                  </p>
                </div>
              )}
            </div>

            {data?.last_update && (
              <p className="text-xs text-text-secondary mt-3">
                Updated: {new Date(data.last_update).toLocaleTimeString()}
              </p>
            )}
          </div>
        ) : (
          <p className="text-sm text-text-secondary">
            {connected ? 'Waiting for stats...' : 'goesrecv not available'}
          </p>
        )}
      </CardContent>
    </Card>
  )
}
