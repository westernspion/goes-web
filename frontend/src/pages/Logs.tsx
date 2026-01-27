import { useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Box,
  Card,
  CardContent,
  Grid,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Typography,
  Chip,
} from '@mui/material'
import { Article as ArticleIcon } from '@mui/icons-material'
import LogViewer from '../components/LogViewer/LogViewer'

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
    <Box>
      <Typography variant="h4" gutterBottom sx={{ fontSize: { xs: '1.5rem', sm: '2rem', md: '2.125rem' } }}>
        Log Viewer
      </Typography>

      {/* Mobile: horizontal log selector */}
      <Box sx={{ display: { xs: 'flex', md: 'none' }, gap: 1, mb: 2, flexWrap: 'wrap' }}>
        {logs?.map((log) => (
          <Chip
            key={log.name}
            label={log.name}
            color={name === log.name ? 'primary' : 'default'}
            variant={name === log.name ? 'filled' : 'outlined'}
            onClick={() => navigate(`/logs/${log.name}`)}
            disabled={!log.exists}
          />
        ))}
      </Box>

      <Grid container spacing={{ xs: 2, md: 3 }}>
        {/* Desktop: sidebar */}
        <Grid item md={3} sx={{ display: { xs: 'none', md: 'block' } }}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Available Logs
              </Typography>
              <List>
                {logs?.map((log) => (
                  <ListItem key={log.name} disablePadding>
                    <ListItemButton
                      selected={name === log.name}
                      onClick={() => navigate(`/logs/${log.name}`)}
                    >
                      <ListItemIcon>
                        <ArticleIcon color={log.exists ? 'primary' : 'disabled'} />
                      </ListItemIcon>
                      <ListItemText
                        primary={log.name}
                        secondary={
                          log.exists ? (
                            formatSize(log.size)
                          ) : (
                            <Chip label="Not found" size="small" color="warning" />
                          )
                        }
                      />
                    </ListItemButton>
                  </ListItem>
                ))}
              </List>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={9}>
          <LogViewer logName={name || ''} />
        </Grid>
      </Grid>
    </Box>
  )
}
