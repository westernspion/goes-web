import { useNavigate, useLocation } from 'react-router-dom'
import FileBrowserComponent from '@/components/FileBrowser/FileBrowser'

export default function FileBrowserPage() {
  const navigate = useNavigate()
  const location = useLocation()

  const currentPath = location.pathname.replace(/^\/files\/?/, '')

  const handleNavigate = (path: string) => {
    if (path) {
      navigate(`/files/${path}`)
    } else {
      navigate('/files')
    }
  }

  return (
    <div>
      <h1 className="text-2xl sm:text-3xl font-bold mb-4 sm:mb-6">File Browser</h1>
      <FileBrowserComponent currentPath={currentPath} onNavigate={handleNavigate} />
    </div>
  )
}
