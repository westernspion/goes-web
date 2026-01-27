import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Box,
  Breadcrumbs,
  Card,
  CircularProgress,
  Dialog,
  DialogContent,
  IconButton,
  Link,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Paper,
  Typography,
  Alert,
} from '@mui/material'
import {
  Folder as FolderIcon,
  Image as ImageIcon,
  InsertDriveFile as FileIcon,
  Download as DownloadIcon,
  Close as CloseIcon,
  Home as HomeIcon,
} from '@mui/icons-material'

interface FileInfo {
  name: string
  path: string
  is_dir: boolean
  size: number | null
  modified: number | null
  extension: string | null
  is_image: boolean
}

interface DirectoryListing {
  path: string
  parent: string | null
  items: FileInfo[]
}

function formatSize(bytes: number | null): string {
  if (bytes === null) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`
}

function formatDate(timestamp: number | null): string {
  if (timestamp === null) return ''
  return new Date(timestamp * 1000).toLocaleString()
}

interface FileBrowserProps {
  currentPath: string
  onNavigate: (path: string) => void
}

export default function FileBrowser({ currentPath, onNavigate }: FileBrowserProps) {
  const [previewImage, setPreviewImage] = useState<string | null>(null)

  const { data, isLoading, error } = useQuery<DirectoryListing>({
    queryKey: ['files', currentPath],
    queryFn: async () => {
      const response = await fetch(`/api/files/browse?path=${encodeURIComponent(currentPath)}`)
      if (!response.ok) throw new Error('Failed to fetch directory')
      return response.json()
    },
  })

  const handleItemClick = (item: FileInfo) => {
    if (item.is_dir) {
      onNavigate(item.path)
    } else if (item.is_image) {
      setPreviewImage(item.path)
    }
  }

  const handleDownload = (e: React.MouseEvent, path: string) => {
    e.stopPropagation()
    window.open(`/api/files/download/${encodeURIComponent(path)}`, '_blank')
  }

  const pathParts = currentPath ? currentPath.split('/') : []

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
        Failed to load directory: {error instanceof Error ? error.message : 'Unknown error'}
      </Alert>
    )
  }

  return (
    <Box>
      <Paper sx={{ p: { xs: 1, sm: 2 }, mb: 2, overflow: 'auto' }}>
        <Breadcrumbs sx={{ fontSize: { xs: '0.8rem', sm: '1rem' } }}>
          <Link
            component="button"
            variant="body2"
            onClick={() => onNavigate('')}
            sx={{ display: 'flex', alignItems: 'center', cursor: 'pointer', fontSize: 'inherit' }}
            underline="hover"
          >
            <HomeIcon sx={{ mr: 0.5, fontSize: { xs: '1rem', sm: '1.25rem' } }} />
            Root
          </Link>
          {pathParts.map((part, index) => {
            const path = pathParts.slice(0, index + 1).join('/')
            const isLast = index === pathParts.length - 1
            return isLast ? (
              <Typography key={path} color="text.primary" sx={{ fontSize: 'inherit' }}>
                {part}
              </Typography>
            ) : (
              <Link
                key={path}
                component="button"
                variant="body2"
                onClick={() => onNavigate(path)}
                underline="hover"
                sx={{ cursor: 'pointer', fontSize: 'inherit' }}
              >
                {part}
              </Link>
            )
          })}
        </Breadcrumbs>
      </Paper>

      {data?.items.length === 0 ? (
        <Alert severity="info">This directory is empty</Alert>
      ) : (
        <Card>
          <List dense>
            {data?.items.map((item) => (
              <ListItem
                key={item.path}
                disablePadding
                secondaryAction={
                  !item.is_dir && (
                    <IconButton
                      edge="end"
                      onClick={(e) => handleDownload(e, item.path)}
                      title="Download"
                      size="small"
                    >
                      <DownloadIcon fontSize="small" />
                    </IconButton>
                  )
                }
              >
                <ListItemButton onClick={() => handleItemClick(item)} sx={{ py: { xs: 0.5, sm: 1 } }}>
                  <ListItemIcon sx={{ minWidth: { xs: 36, sm: 56 } }}>
                    {item.is_dir ? (
                      <FolderIcon color="primary" fontSize="small" />
                    ) : item.is_image ? (
                      <ImageIcon color="secondary" fontSize="small" />
                    ) : (
                      <FileIcon fontSize="small" />
                    )}
                  </ListItemIcon>
                  <ListItemText
                    primary={item.name}
                    secondary={
                      !item.is_dir
                        ? `${formatSize(item.size)} - ${formatDate(item.modified)}`
                        : formatDate(item.modified)
                    }
                    primaryTypographyProps={{
                      sx: {
                        fontSize: { xs: '0.85rem', sm: '1rem' },
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }
                    }}
                    secondaryTypographyProps={{
                      sx: {
                        fontSize: { xs: '0.7rem', sm: '0.875rem' },
                        display: { xs: 'none', sm: 'block' }
                      }
                    }}
                  />
                </ListItemButton>
              </ListItem>
            ))}
          </List>
        </Card>
      )}

      <Dialog
        open={!!previewImage}
        onClose={() => setPreviewImage(null)}
        maxWidth="xl"
        fullWidth
      >
        <DialogContent sx={{ p: 0, position: 'relative', bgcolor: 'black' }}>
          <IconButton
            onClick={() => setPreviewImage(null)}
            sx={{
              position: 'absolute',
              right: 8,
              top: 8,
              color: 'white',
              bgcolor: 'rgba(0,0,0,0.5)',
              '&:hover': { bgcolor: 'rgba(0,0,0,0.7)' },
            }}
          >
            <CloseIcon />
          </IconButton>
          {previewImage && (
            <Box
              component="img"
              src={`/api/files/preview/${encodeURIComponent(previewImage)}`}
              alt="Preview"
              sx={{
                width: '100%',
                height: 'auto',
                maxHeight: '90vh',
                objectFit: 'contain',
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </Box>
  )
}
