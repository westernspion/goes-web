import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import {
  Box,
  Card,
  CardContent,
  CardMedia,
  Chip,
  CircularProgress,
  Grid,
  LinearProgress,
  Typography,
  Alert,
} from '@mui/material'
import {
  Storage as StorageIcon,
  Satellite as SatelliteIcon,
} from '@mui/icons-material'
import EarthTimelapse from '../components/EarthTimelapse/EarthTimelapse'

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

interface FileInfo {
  name: string
  path: string
  is_image: boolean
  modified: number
}

interface DirectoryListing {
  items: FileInfo[]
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

  const { data: recentFiles } = useQuery<DirectoryListing>({
    queryKey: ['recent-files'],
    queryFn: async () => {
      const response = await fetch('/api/files/browse?path=goes19/fd')
      if (!response.ok) throw new Error('Failed to fetch files')
      return response.json()
    },
  })

  const recentImages = recentFiles?.items
    .filter((f) => f.is_image)
    .sort((a, b) => (b.modified || 0) - (a.modified || 0))
    .slice(0, 4)

  const getStatusColor = (status: string): 'success' | 'error' | 'default' => {
    switch (status) {
      case 'running':
        return 'success'
      case 'stopped':
      case 'inactive':
        return 'default'
      default:
        return 'error'
    }
  }

  return (
    <Box>
      <Typography variant="h4" gutterBottom sx={{ fontSize: { xs: '1.5rem', sm: '2rem', md: '2.125rem' } }}>
        Dashboard
      </Typography>

      <Grid container spacing={{ xs: 2, md: 3 }}>
        {/* Earth Timelapse - Full Disk */}
        <Grid item xs={12} lg={6}>
          <EarthTimelapse />
        </Grid>

        {/* Georgia / Southeast Regional Timelapse */}
        <Grid item xs={12} lg={6}>
          <EarthTimelapse
            title="Georgia / Southeast"
            basePath="goes19/false-color/southeast"
            gifFilename="goes19-georgia"
          />
        </Grid>

        {/* Service Status */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Box display="flex" alignItems="center" gap={1} mb={2}>
                <SatelliteIcon color="primary" />
                <Typography variant="h6">Service Status</Typography>
              </Box>
              {servicesLoading ? (
                <CircularProgress size={24} />
              ) : (
                <Box display="flex" gap={2} flexWrap="wrap">
                  {services?.map((service) => (
                    <Chip
                      key={service.name}
                      label={`${service.name}: ${service.status}`}
                      color={getStatusColor(service.status)}
                      onClick={() => navigate('/services')}
                      sx={{ cursor: 'pointer' }}
                    />
                  ))}
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Storage Stats */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Box display="flex" alignItems="center" gap={1} mb={2}>
                <StorageIcon color="primary" />
                <Typography variant="h6">Storage</Typography>
              </Box>
              {storageLoading ? (
                <CircularProgress size={24} />
              ) : storage?.disk ? (
                <Box>
                  <Box display="flex" justifyContent="space-between" mb={1}>
                    <Typography variant="body2">
                      {formatBytes(storage.disk.used)} / {formatBytes(storage.disk.total)}
                    </Typography>
                    <Typography variant="body2">{storage.disk.percent}%</Typography>
                  </Box>
                  <LinearProgress
                    variant="determinate"
                    value={storage.disk.percent}
                    color={storage.disk.percent > 90 ? 'error' : storage.disk.percent > 70 ? 'warning' : 'primary'}
                    sx={{ height: 8, borderRadius: 1 }}
                  />
                  <Box mt={2}>
                    {Object.entries(storage.directories || {}).map(([name, info]) => (
                      <Typography key={name} variant="body2" color="text.secondary">
                        {name}: {info.size_human}
                      </Typography>
                    ))}
                  </Box>
                </Box>
              ) : (
                <Alert severity="warning">Unable to load storage stats</Alert>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Recent Images */}
        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Recent Images
              </Typography>
              {recentImages && recentImages.length > 0 ? (
                <Grid container spacing={2}>
                  {recentImages.map((image) => (
                    <Grid item xs={6} sm={3} key={image.path}>
                      <Card
                        sx={{ cursor: 'pointer' }}
                        onClick={() => navigate(`/files/${image.path.split('/').slice(0, -1).join('/')}`)}
                      >
                        <CardMedia
                          component="img"
                          height="140"
                          image={`/api/files/preview/${encodeURIComponent(image.path)}`}
                          alt={image.name}
                          sx={{ objectFit: 'cover' }}
                        />
                        <CardContent sx={{ py: 1 }}>
                          <Typography variant="caption" noWrap>
                            {image.name}
                          </Typography>
                        </CardContent>
                      </Card>
                    </Grid>
                  ))}
                </Grid>
              ) : (
                <Typography color="text.secondary">
                  No recent images found. Check the goes19/fd directory.
                </Typography>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Quick Links */}
        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Quick Links
              </Typography>
              <Box display="flex" gap={1} flexWrap="wrap">
                <Chip
                  label="GOES-19 Images"
                  onClick={() => navigate('/files/goes19')}
                  color="primary"
                  variant="outlined"
                  size="small"
                  sx={{ fontSize: { xs: '0.75rem', sm: '0.8125rem' } }}
                />
                <Chip
                  label="EMWIN Data"
                  onClick={() => navigate('/files/emwin')}
                  color="primary"
                  variant="outlined"
                  size="small"
                  sx={{ fontSize: { xs: '0.75rem', sm: '0.8125rem' } }}
                />
                <Chip
                  label="NWS Products"
                  onClick={() => navigate('/files/nws')}
                  color="primary"
                  variant="outlined"
                  size="small"
                  sx={{ fontSize: { xs: '0.75rem', sm: '0.8125rem' } }}
                />
                <Chip
                  label="goesproc Log"
                  onClick={() => navigate('/logs/goesproc')}
                  color="secondary"
                  variant="outlined"
                  size="small"
                  sx={{ fontSize: { xs: '0.75rem', sm: '0.8125rem' } }}
                />
                <Chip
                  label="goesrecv Log"
                  onClick={() => navigate('/logs/goesrecv')}
                  color="secondary"
                  variant="outlined"
                  size="small"
                  sx={{ fontSize: { xs: '0.75rem', sm: '0.8125rem' } }}
                />
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  )
}
