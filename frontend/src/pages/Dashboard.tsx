import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { HardDrive, Satellite, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Alert, AlertDescription } from '@/components/ui/alert'
import EarthTimelapse, { DEFAULT_IMAGE_TYPES, CONUS_IMAGE_TYPES } from '@/components/EarthTimelapse/EarthTimelapse'
import GoesrecvStats from '@/components/GoesrecvStats/GoesrecvStats'

interface StorageStats {
  disk: {
    total: number
    used: number
    free: number
    percent: number
  }
  directories: {
    [key: string]: {
      size: number
      size_human: string
    }
  }
}

interface ServiceStatus {
  name: string
  active: boolean
  status: string
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`
}

export default function Dashboard() {
  const navigate = useNavigate()

  const { data: storage, isLoading: storageLoading } = useQuery<StorageStats>({
    queryKey: ['storage'],
    queryFn: async () => {
      const response = await fetch('/api/storage')
      if (!response.ok) throw new Error('Failed to fetch storage')
      return response.json()
    },
  })

  const { data: services, isLoading: servicesLoading } = useQuery<ServiceStatus[]>({
    queryKey: ['services'],
    queryFn: async () => {
      const response = await fetch('/api/services/status')
      if (!response.ok) throw new Error('Failed to fetch services')
      return response.json()
    },
    refetchInterval: 5000,
  })

  const getStatusVariant = (status: string): 'success' | 'error' | 'default' => {
    switch (status) {
      case 'running':
      case 'connected':
        return 'success'
      case 'stopped':
      case 'inactive':
      case 'no data':
        return 'default'
      default:
        return 'error'
    }
  }

  return (
    <div>
      <h1 className="text-2xl sm:text-3xl font-bold mb-4 sm:mb-6">Dashboard</h1>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6">
        {/* Earth Timelapse - Full Disk */}
        <EarthTimelapse imageTypes={DEFAULT_IMAGE_TYPES} />

        {/* CONUS Regional Timelapse */}
        <EarthTimelapse
          title="CONUS"
          basePath="goes19/false-color/conus"
          gifFilename="goes19-conus"
          useOriginals={true}
          imageTypes={CONUS_IMAGE_TYPES}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6 mt-4 md:mt-6">
        {/* goesrecv Stats */}
        <GoesrecvStats />

        {/* Service Status */}
        <Card>
          <CardContent className="p-4 sm:p-6">
            <div className="flex items-center gap-2 mb-4">
              <Satellite className="h-5 w-5 text-primary" />
              <h3 className="text-lg font-semibold">Service Status</h3>
            </div>
            {servicesLoading ? (
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            ) : (
              <div className="flex gap-2 flex-wrap">
                {services?.map((service) => (
                  <Badge
                    key={service.name}
                    variant={getStatusVariant(service.status)}
                    className="cursor-pointer"
                    onClick={() => navigate('/services')}
                  >
                    {service.name}: {service.status}
                  </Badge>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Storage Stats */}
        <Card>
          <CardContent className="p-4 sm:p-6">
            <div className="flex items-center gap-2 mb-4">
              <HardDrive className="h-5 w-5 text-primary" />
              <h3 className="text-lg font-semibold">Storage</h3>
            </div>
            {storageLoading ? (
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            ) : storage?.disk ? (
              <div>
                <div className="flex justify-between mb-2">
                  <span className="text-sm">
                    {formatBytes(storage.disk.used)} / {formatBytes(storage.disk.total)}
                  </span>
                  <span className="text-sm">{storage.disk.percent}%</span>
                </div>
                <Progress
                  value={storage.disk.percent}
                  className="h-2"
                  indicatorClassName={cn(
                    storage.disk.percent > 90 ? 'bg-error' : storage.disk.percent > 70 ? 'bg-warning' : 'bg-primary'
                  )}
                />
                <div className="mt-4 space-y-1">
                  {Object.entries(storage.directories || {}).map(([name, info]) => (
                    <p key={name} className="text-sm text-text-secondary">
                      {name}: {info.size_human}
                    </p>
                  ))}
                </div>
              </div>
            ) : (
              <Alert variant="warning">
                <AlertDescription>Unable to load storage stats</AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Quick Links */}
      <Card className="mt-4 md:mt-6">
        <CardContent className="p-4 sm:p-6">
          <h3 className="text-lg font-semibold mb-3">Quick Links</h3>
          <div className="flex gap-2 flex-wrap">
            <button
              onClick={() => navigate('/files/goes19')}
              className="inline-flex items-center rounded-md border border-primary/30 px-3 py-1 text-xs sm:text-sm text-primary hover:bg-primary/10 transition-colors"
            >
              GOES-19 Images
            </button>
            <button
              onClick={() => navigate('/files/emwin')}
              className="inline-flex items-center rounded-md border border-primary/30 px-3 py-1 text-xs sm:text-sm text-primary hover:bg-primary/10 transition-colors"
            >
              EMWIN Data
            </button>
            <button
              onClick={() => navigate('/files/nws')}
              className="inline-flex items-center rounded-md border border-primary/30 px-3 py-1 text-xs sm:text-sm text-primary hover:bg-primary/10 transition-colors"
            >
              NWS Products
            </button>
            <button
              onClick={() => navigate('/logs/goesproc')}
              className="inline-flex items-center rounded-md border border-secondary/30 px-3 py-1 text-xs sm:text-sm text-secondary hover:bg-secondary/10 transition-colors"
            >
              goesproc Log
            </button>
            <button
              onClick={() => navigate('/logs/goesrecv')}
              className="inline-flex items-center rounded-md border border-secondary/30 px-3 py-1 text-xs sm:text-sm text-secondary hover:bg-secondary/10 transition-colors"
            >
              goesrecv Log
            </button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
