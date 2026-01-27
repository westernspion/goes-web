import { useNavigate, useLocation } from 'react-router-dom'
import { Box, Typography } from '@mui/material'
import FileBrowserComponent from '../components/FileBrowser/FileBrowser'

export default function FileBrowserPage() {
  const navigate = useNavigate()
  const location = useLocation()

  // Extract path from URL: /files/goes19/fd -> goes19/fd
  const currentPath = location.pathname.replace(/^\/files\/?/, '')

  const handleNavigate = (path: string) => {
    if (path) {
      navigate(`/files/${path}`)
    } else {
      navigate('/files')
    }
  }

  return (
    <Box>
      <Typography variant="h4" gutterBottom sx={{ fontSize: { xs: '1.5rem', sm: '2rem', md: '2.125rem' } }}>
        File Browser
      </Typography>
      <FileBrowserComponent currentPath={currentPath} onNavigate={handleNavigate} />
    </Box>
  )
}
