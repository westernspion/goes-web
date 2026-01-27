import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Grid,
  Typography,
  Alert,
  Snackbar,
} from '@mui/material'
import {
  PlayArrow as StartIcon,
  Stop as StopIcon,
  Refresh as RestartIcon,
} from '@mui/icons-material'

interface ServiceStatus {
  name: string
  active: boolean
  status: string
  description: string | null
  uptime: string | null
  memory: string | null
}

interface ServiceAction {
  success: boolean
  message: string
}

export default function ServiceControl() {
  const queryClient = useQueryClient()
  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({
    open: false,
    message: '',
    severity: 'success',
  })

  const { data: services, isLoading, error } = useQuery<ServiceStatus[]>({
    queryKey: ['services'],
    queryFn: async () => {
      const response = await fetch('/api/services/status')
      if (!response.ok) throw new Error('Failed to fetch services')
      return response.json()
    },
    refetchInterval: 5000,
  })

  const actionMutation = useMutation({
    mutationFn: async ({ name, action }: { name: string; action: 'start' | 'stop' | 'restart' }) => {
      const response = await fetch(`/api/services/${name}/${action}`, { method: 'POST' })
      if (!response.ok) throw new Error('Failed to perform action')
      return response.json() as Promise<ServiceAction>
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['services'] })
      setSnackbar({
        open: true,
        message: data.message,
        severity: data.success ? 'success' : 'error',
      })
    },
    onError: (error) => {
      setSnackbar({
        open: true,
        message: error instanceof Error ? error.message : 'Unknown error',
        severity: 'error',
      })
    },
  })

  const getStatusColor = (status: string): 'success' | 'error' | 'warning' | 'default' => {
    switch (status) {
      case 'running':
        return 'success'
      case 'stopped':
      case 'inactive':
        return 'default'
      case 'failed':
        return 'error'
      default:
        return 'warning'
    }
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
        Failed to load services: {error instanceof Error ? error.message : 'Unknown error'}
      </Alert>
    )
  }

  return (
    <Box>
      <Grid container spacing={{ xs: 2, md: 3 }}>
        {services?.map((service) => (
          <Grid item xs={12} md={6} key={service.name}>
            <Card>
              <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
                <Box display="flex" justifyContent="space-between" alignItems="flex-start" mb={2}>
                  <Box>
                    <Typography variant="h6" gutterBottom sx={{ fontSize: { xs: '1rem', sm: '1.25rem' } }}>
                      {service.name}
                    </Typography>
                    <Chip
                      label={service.status}
                      color={getStatusColor(service.status)}
                      size="small"
                    />
                  </Box>
                </Box>

                {service.description && (
                  <Typography variant="body2" color="text.secondary" mb={1} sx={{ fontSize: { xs: '0.75rem', sm: '0.875rem' } }}>
                    {service.description}
                  </Typography>
                )}

                {service.active && (
                  <Box mb={2}>
                    {service.uptime && (
                      <Typography variant="body2" color="text.secondary" sx={{ fontSize: { xs: '0.7rem', sm: '0.875rem' } }}>
                        Started: {service.uptime}
                      </Typography>
                    )}
                    {service.memory && (
                      <Typography variant="body2" color="text.secondary" sx={{ fontSize: { xs: '0.7rem', sm: '0.875rem' } }}>
                        Memory: {service.memory}
                      </Typography>
                    )}
                  </Box>
                )}

                <Box display="flex" gap={1} mt={2} flexWrap="wrap">
                  <Button
                    variant="contained"
                    color="success"
                    size="small"
                    startIcon={<StartIcon />}
                    disabled={service.active || actionMutation.isPending}
                    onClick={() => actionMutation.mutate({ name: service.name, action: 'start' })}
                    sx={{ fontSize: { xs: '0.7rem', sm: '0.8125rem' }, minWidth: { xs: 'auto', sm: 64 } }}
                  >
                    Start
                  </Button>
                  <Button
                    variant="contained"
                    color="error"
                    size="small"
                    startIcon={<StopIcon />}
                    disabled={!service.active || actionMutation.isPending}
                    onClick={() => actionMutation.mutate({ name: service.name, action: 'stop' })}
                    sx={{ fontSize: { xs: '0.7rem', sm: '0.8125rem' }, minWidth: { xs: 'auto', sm: 64 } }}
                  >
                    Stop
                  </Button>
                  <Button
                    variant="contained"
                    color="warning"
                    size="small"
                    startIcon={<RestartIcon />}
                    disabled={!service.active || actionMutation.isPending}
                    onClick={() => actionMutation.mutate({ name: service.name, action: 'restart' })}
                    sx={{ fontSize: { xs: '0.7rem', sm: '0.8125rem' }, minWidth: { xs: 'auto', sm: 64 } }}
                  >
                    Restart
                  </Button>
                </Box>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
      >
        <Alert
          onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
          severity={snackbar.severity}
          sx={{ width: '100%' }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  )
}
