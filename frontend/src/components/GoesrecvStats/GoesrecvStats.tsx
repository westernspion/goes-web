import { useQuery } from '@tanstack/react-query'
import {
  Box,
  Card,
  CardContent,
  Typography,
  Chip,
  LinearProgress,
  Tooltip,
} from '@mui/material'
import {
  SignalCellularAlt,
  SignalCellularConnectedNoInternet0Bar,
} from '@mui/icons-material'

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

function getViterbiQuality(viterbi: number): { label: string; color: 'success' | 'warning' | 'error' } {
  if (viterbi < 50) return { label: 'Excellent', color: 'success' }
  if (viterbi < 200) return { label: 'Good', color: 'success' }
  if (viterbi < 400) return { label: 'Fair', color: 'warning' }
  return { label: 'Poor', color: 'error' }
}

export default function GoesrecvStats() {
  const { data, isLoading } = useQuery<GoesrecvStatsResponse>({
    queryKey: ['goesrecv-stats'],
    queryFn: async () => {
      const response = await fetch('/api/services/goesrecv/stats')
      if (!response.ok) throw new Error('Failed to fetch stats')
      return response.json()
    },
    refetchInterval: 1000, // Update every second
  })

  const stats = data?.stats || {}
  const connected = data?.connected || false
  const viterbi = stats.viterbi_errors ?? 0
  const quality = getViterbiQuality(viterbi)

  return (
    <Card>
      <CardContent sx={{ p: { xs: 1.5, sm: 2 } }}>
        <Box display="flex" alignItems="center" justifyContent="space-between" mb={1.5}>
          <Box display="flex" alignItems="center" gap={1}>
            {connected ? (
              <SignalCellularAlt color="success" />
            ) : (
              <SignalCellularConnectedNoInternet0Bar color="disabled" />
            )}
            <Typography variant="h6" sx={{ fontSize: { xs: '1rem', sm: '1.25rem' } }}>
              goesrecv
            </Typography>
          </Box>
          <Chip
            label={connected ? 'Connected' : 'Disconnected'}
            color={connected ? 'success' : 'default'}
            size="small"
          />
        </Box>

        {isLoading ? (
          <LinearProgress />
        ) : connected && Object.keys(stats).length > 0 ? (
          <Box>
            {/* Viterbi - main signal quality indicator */}
            <Box mb={2}>
              <Box display="flex" justifyContent="space-between" alignItems="center" mb={0.5}>
                <Typography variant="body2" color="text.secondary">
                  Viterbi Error Rate
                </Typography>
                <Chip label={quality.label} color={quality.color} size="small" />
              </Box>
              <Box display="flex" alignItems="baseline" gap={1}>
                <Typography variant="h4" component="span" fontFamily="monospace">
                  {viterbi}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  errors/s
                </Typography>
              </Box>
              <Tooltip title="Lower is better. < 50 excellent, < 200 good, < 400 fair">
                <LinearProgress
                  variant="determinate"
                  value={Math.min(100, (viterbi / 500) * 100)}
                  color={quality.color}
                  sx={{ height: 6, borderRadius: 1, mt: 0.5 }}
                />
              </Tooltip>
            </Box>

            {/* Other stats in a grid */}
            <Box
              display="grid"
              gridTemplateColumns="repeat(2, 1fr)"
              gap={1.5}
              sx={{ fontSize: '0.875rem' }}
            >
              {stats.frequency !== undefined && (
                <Box>
                  <Typography variant="caption" color="text.secondary">
                    Freq Offset
                  </Typography>
                  <Typography variant="body2" fontFamily="monospace">
                    {(stats.frequency / 1000).toFixed(1)} kHz
                  </Typography>
                </Box>
              )}

              {stats.gain !== undefined && (
                <Box>
                  <Typography variant="caption" color="text.secondary">
                    Gain
                  </Typography>
                  <Typography variant="body2" fontFamily="monospace">
                    {stats.gain.toFixed(1)} dB
                  </Typography>
                </Box>
              )}

              {stats.omega !== undefined && (
                <Box>
                  <Typography variant="caption" color="text.secondary">
                    Omega
                  </Typography>
                  <Typography variant="body2" fontFamily="monospace">
                    {stats.omega.toFixed(3)}
                  </Typography>
                </Box>
              )}

              {stats.reed_solomon_errors !== undefined && (
                <Box>
                  <Typography variant="caption" color="text.secondary">
                    RS Errors
                  </Typography>
                  <Typography variant="body2" fontFamily="monospace">
                    {stats.reed_solomon_errors}
                  </Typography>
                </Box>
              )}

              {stats.packets_ok !== undefined && (
                <Box>
                  <Typography variant="caption" color="text.secondary">
                    Packets OK
                  </Typography>
                  <Typography variant="body2" fontFamily="monospace" color="success.main">
                    {stats.packets_ok}
                  </Typography>
                </Box>
              )}

              {stats.packets_dropped !== undefined && (
                <Box>
                  <Typography variant="caption" color="text.secondary">
                    Dropped
                  </Typography>
                  <Typography variant="body2" fontFamily="monospace" color={stats.packets_dropped > 0 ? 'warning.main' : 'text.primary'}>
                    {stats.packets_dropped}
                  </Typography>
                </Box>
              )}
            </Box>

            {data?.last_update && (
              <Typography variant="caption" color="text.secondary" display="block" mt={1.5}>
                Updated: {new Date(data.last_update).toLocaleTimeString()}
              </Typography>
            )}
          </Box>
        ) : (
          <Typography color="text.secondary" variant="body2">
            {connected ? 'Waiting for stats...' : 'goesrecv not available'}
          </Typography>
        )}
      </CardContent>
    </Card>
  )
}
