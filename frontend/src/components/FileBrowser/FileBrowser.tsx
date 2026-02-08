import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Folder,
  Image,
  File,
  Download,
  X,
  Home,
  Loader2,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'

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
      <div className="flex justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  if (error) {
    return (
      <Alert variant="error">
        <AlertDescription>
          Failed to load directory: {error instanceof Error ? error.message : 'Unknown error'}
        </AlertDescription>
      </Alert>
    )
  }

  return (
    <div>
      <div className="rounded-lg border border-glass-border bg-glass backdrop-blur-sm p-2 sm:p-4 mb-4 overflow-auto">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink
                onClick={() => onNavigate('')}
                className="flex items-center gap-1"
              >
                <Home className="h-4 w-4" />
                Root
              </BreadcrumbLink>
            </BreadcrumbItem>
            {pathParts.map((part, index) => {
              const path = pathParts.slice(0, index + 1).join('/')
              const isLast = index === pathParts.length - 1
              return (
                <span key={path} className="contents">
                  <BreadcrumbSeparator />
                  <BreadcrumbItem>
                    {isLast ? (
                      <BreadcrumbPage>{part}</BreadcrumbPage>
                    ) : (
                      <BreadcrumbLink onClick={() => onNavigate(path)}>
                        {part}
                      </BreadcrumbLink>
                    )}
                  </BreadcrumbItem>
                </span>
              )
            })}
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {data?.items.length === 0 ? (
        <Alert variant="info">
          <AlertDescription>This directory is empty</AlertDescription>
        </Alert>
      ) : (
        <Card>
          <div className="divide-y divide-border">
            {data?.items.map((item) => (
              <div
                key={item.path}
                className="flex items-center gap-3 px-3 sm:px-4 py-2 sm:py-3 hover:bg-glass-hover cursor-pointer transition-colors"
                onClick={() => handleItemClick(item)}
              >
                <div className="shrink-0">
                  {item.is_dir ? (
                    <Folder className="h-5 w-5 text-primary" />
                  ) : item.is_image ? (
                    <Image className="h-5 w-5 text-secondary" />
                  ) : (
                    <File className="h-5 w-5 text-text-muted" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className={cn(
                    'text-sm sm:text-base truncate',
                    item.is_dir && 'font-medium'
                  )}>
                    {item.name}
                  </p>
                  {!item.is_dir ? (
                    <p className="text-xs text-text-secondary hidden sm:block">
                      {formatSize(item.size)} - {formatDate(item.modified)}
                    </p>
                  ) : item.modified && (
                    <p className="text-xs text-text-secondary hidden sm:block">
                      {formatDate(item.modified)}
                    </p>
                  )}
                </div>
                {!item.is_dir && (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={(e) => handleDownload(e, item.path)}
                    title="Download"
                  >
                    <Download className="h-4 w-4" />
                  </Button>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      <Dialog open={!!previewImage} onOpenChange={(open) => !open && setPreviewImage(null)}>
        <DialogContent className="max-w-[90vw] p-0 bg-black border-border overflow-hidden">
          <DialogTitle className="sr-only">Image Preview</DialogTitle>
          <Button
            variant="ghost"
            size="icon"
            className="absolute right-2 top-2 z-10 text-white bg-black/50 hover:bg-black/70"
            onClick={() => setPreviewImage(null)}
          >
            <X className="h-5 w-5" />
          </Button>
          {previewImage && (
            <img
              src={`/api/files/preview/${encodeURIComponent(previewImage)}`}
              alt="Preview"
              className="w-full h-auto max-h-[90vh] object-contain"
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
