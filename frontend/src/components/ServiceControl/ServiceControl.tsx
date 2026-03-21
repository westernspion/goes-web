import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Play, Square, RotateCcw, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'

interface ServiceStatus {
  name: string
  active: boolean
  status: string
  description: string | null
  uptime: string | null
  memory: string | null
  controllable: boolean
}

interface ServiceAction {
  success: boolean
  message: string
}

export default function ServiceControl() {
  const queryClient = useQueryClient()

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
      if (data.success) {
        toast.success(data.message)
      } else {
        toast.error(data.message)
      }
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : 'Unknown error')
    },
  })

  const getStatusVariant = (status: string): 'success' | 'error' | 'warning' | 'default' => {
    switch (status) {
      case 'running':
      case 'connected':
        return 'success'
      case 'stopped':
      case 'inactive':
      case 'no data':
        return 'default'
      case 'failed':
        return 'error'
      default:
        return 'warning'
    }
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
          Failed to load services: {error instanceof Error ? error.message : 'Unknown error'}
        </AlertDescription>
      </Alert>
    )
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
      {services?.map((service) => (
        <Card key={service.name}>
          <CardContent className="p-4 sm:p-6">
            <div className="flex justify-between items-start mb-4">
              <div>
                <h3 className="text-base sm:text-lg font-semibold mb-1">
                  {service.name}
                </h3>
                <Badge variant={getStatusVariant(service.status)}>
                  {service.status}
                </Badge>
              </div>
            </div>

            {service.description && (
              <p className="text-xs sm:text-sm text-text-secondary mb-2">
                {service.description}
              </p>
            )}

            {service.active && (
              <div className="mb-4">
                {service.uptime && (
                  <p className="text-[0.7rem] sm:text-sm text-text-secondary">
                    Started: {service.uptime}
                  </p>
                )}
                {service.memory && (
                  <p className="text-[0.7rem] sm:text-sm text-text-secondary">
                    Memory: {service.memory}
                  </p>
                )}
              </div>
            )}

            {service.controllable ? (
              <div className="flex gap-2 mt-4 flex-wrap">
                <Button
                  variant="success"
                  size="sm"
                  disabled={service.active || actionMutation.isPending}
                  onClick={() => actionMutation.mutate({ name: service.name, action: 'start' })}
                >
                  <Play className="h-4 w-4" />
                  Start
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  disabled={!service.active || actionMutation.isPending}
                  onClick={() => actionMutation.mutate({ name: service.name, action: 'stop' })}
                >
                  <Square className="h-4 w-4" />
                  Stop
                </Button>
                <Button
                  variant="warning"
                  size="sm"
                  disabled={!service.active || actionMutation.isPending}
                  onClick={() => actionMutation.mutate({ name: service.name, action: 'restart' })}
                >
                  <RotateCcw className="h-4 w-4" />
                  Restart
                </Button>
              </div>
            ) : (
              <p className="text-xs text-text-secondary mt-4">
                Remote service — not controllable from here
              </p>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
