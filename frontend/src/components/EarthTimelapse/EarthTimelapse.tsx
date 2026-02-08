import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Gauge,
  Download,
  Loader2,
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Slider } from '@/components/ui/slider'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import GIF from 'gif.js'

interface FileInfo {
  name: string
  path: string
  is_image: boolean
  modified: number
}

interface DirectoryListing {
  items: FileInfo[]
}

interface DateListing {
  items: { name: string; path: string }[]
}

type TimeRange = '24h' | '48h' | '72h'

interface ImageType {
  id: string
  label: string
  basePath: string
  filenameFilter?: string
}

export const DEFAULT_IMAGE_TYPES: ImageType[] = [
  { id: 'false-color', label: 'False Color', basePath: 'goes19/false-color/fd' },
  { id: 'ch02', label: 'Visible (C02)', basePath: 'goes19/fd', filenameFilter: 'M6C02' },
  { id: 'ch07', label: 'Shortwave IR (C07)', basePath: 'goes19/fd', filenameFilter: 'M6C07' },
  { id: 'ch08', label: 'Water Vapor Upper (C08)', basePath: 'goes19/fd', filenameFilter: 'M6C08' },
  { id: 'ch09', label: 'Water Vapor Mid (C09)', basePath: 'goes19/fd', filenameFilter: 'M6C09' },
  { id: 'ch13', label: 'IR Clean (C13)', basePath: 'goes19/fd', filenameFilter: 'M6C13' },
  { id: 'ch14', label: 'IR Longwave (C14)', basePath: 'goes19/fd', filenameFilter: 'M6C14' },
  { id: 'ch15', label: 'IR Dirty (C15)', basePath: 'goes19/fd', filenameFilter: 'M6C15' },
]

export const CONUS_IMAGE_TYPES: ImageType[] = [
  { id: 'false-color', label: 'False Color', basePath: 'goes19/false-color/conus' },
  { id: 'ch02', label: 'Visible (C02)', basePath: 'goes19/conus/ch02' },
  { id: 'ch07', label: 'Shortwave IR (C07)', basePath: 'goes19/conus/ch07' },
  { id: 'ch08', label: 'Water Vapor Upper (C08)', basePath: 'goes19/conus/ch08' },
  { id: 'ch09', label: 'Water Vapor Mid (C09)', basePath: 'goes19/conus/ch09' },
  { id: 'ch13', label: 'IR Clean (C13)', basePath: 'goes19/conus/ch13' },
  { id: 'ch14', label: 'IR Longwave (C14)', basePath: 'goes19/conus/ch14' },
  { id: 'ch15', label: 'IR Dirty (C15)', basePath: 'goes19/conus/ch15' },
]

interface TimelapseProps {
  title?: string
  basePath?: string
  gifFilename?: string
  thumbnailSize?: number
  useOriginals?: boolean
  imageTypes?: ImageType[]
}

// Parse GOES filename timestamp to Date object
// Format: OR_ABI-L2-CMIPF-M6CFC_G19_s20260300000213_e...
// s20260300000213 = year 2026, day 030, time 00:00:21.3 UTC
function parseGoesTimestamp(filename: string): Date | null {
  const match = filename.match(/_s(\d{4})(\d{3})(\d{2})(\d{2})(\d{2})/)
  if (!match) return null

  const [, yearStr, dayStr, hourStr, minStr, secStr] = match
  const year = parseInt(yearStr, 10)
  const dayOfYear = parseInt(dayStr, 10)
  const hour = parseInt(hourStr, 10)
  const min = parseInt(minStr, 10)
  const sec = parseInt(secStr, 10)

  const date = new Date(Date.UTC(year, 0, dayOfYear, hour, min, sec))
  return date
}

function formatLocalTime(date: Date): string {
  return date.toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  })
}

function formatTimestampForGif(date: Date): string {
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })
}

function getRecentDates(days: number): string[] {
  const dates: string[] = []
  const now = new Date()
  for (let i = 0; i < days; i++) {
    const d = new Date(now)
    d.setDate(d.getDate() - i)
    dates.push(d.toISOString().split('T')[0])
  }
  return dates
}

export default function EarthTimelapse({
  title = 'Earth Timelapse',
  basePath = 'goes19/false-color/fd',
  gifFilename = 'goes19-earth',
  thumbnailSize = 800,
  useOriginals = false,
  imageTypes = DEFAULT_IMAGE_TYPES,
}: TimelapseProps) {
  const [timeRange, setTimeRange] = useState<TimeRange>('72h')
  const [currentIndex, setCurrentIndex] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [speed, setSpeed] = useState(100)
  const [isGeneratingGif, setIsGeneratingGif] = useState(false)
  const [gifProgress, setGifProgress] = useState(0)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  // Image type selection
  const [selectedTypeId, setSelectedTypeId] = useState(imageTypes[0]?.id || 'false-color')
  const selectedType = imageTypes.find(t => t.id === selectedTypeId) || imageTypes[0]
  const effectiveBasePath = selectedType?.basePath || basePath

  // Precaching state
  const [isPrecaching, setIsPrecaching] = useState(false)
  const [precacheProgress, setPrecacheProgress] = useState(0)
  const [precachedImages, setPrecachedImages] = useState<Map<string, string>>(new Map())
  const precacheAbortRef = useRef<AbortController | null>(null)

  const hoursMap: Record<TimeRange, number> = { '24h': 24, '48h': 48, '72h': 72 }
  const daysNeeded = Math.ceil(hoursMap[timeRange] / 24) + 1

  // Fetch available dates
  const { data: datesData } = useQuery<DateListing>({
    queryKey: ['timelapse-dates', effectiveBasePath],
    queryFn: async () => {
      const response = await fetch(`/api/files/browse?path=${encodeURIComponent(effectiveBasePath)}`)
      if (!response.ok) throw new Error('Failed to fetch dates')
      return response.json()
    },
  })

  const availableDates = useMemo(() => {
    const recentDates = getRecentDates(daysNeeded)
    const existingDates = new Set(
      datesData?.items
        ?.filter((item) => /^\d{4}-\d{2}-\d{2}$/.test(item.name))
        .map((item) => item.name) || []
    )
    return recentDates.filter((d) => existingDates.has(d))
  }, [datesData, daysNeeded])

  // Fetch images for all relevant dates
  const { data: allImagesData, isLoading } = useQuery<FileInfo[]>({
    queryKey: ['timelapse-images', effectiveBasePath, selectedType?.filenameFilter, availableDates.join(',')],
    queryFn: async () => {
      const allImages: FileInfo[] = []
      for (const date of availableDates) {
        try {
          const response = await fetch(
            `/api/files/browse?path=${encodeURIComponent(effectiveBasePath)}/${date}`
          )
          if (response.ok) {
            const data: DirectoryListing = await response.json()
            const filtered = selectedType?.filenameFilter
              ? data.items.filter(item => item.name.includes(selectedType.filenameFilter!))
              : data.items
            allImages.push(...filtered)
          }
        } catch {
          // Skip failed fetches
        }
      }
      return allImages
    },
    enabled: availableDates.length > 0,
  })

  // Filter and sort images by timestamp within the selected time range
  const images = useMemo(() => {
    if (!allImagesData) return []

    const now = Date.now()
    const cutoff = now - hoursMap[timeRange] * 60 * 60 * 1000

    return allImagesData
      .filter((f) => f.is_image && f.name.endsWith('.png'))
      .map((f) => ({ ...f, timestamp: parseGoesTimestamp(f.name) }))
      .filter((f) => f.timestamp && f.timestamp.getTime() >= cutoff)
      .sort((a, b) => (a.timestamp?.getTime() || 0) - (b.timestamp?.getTime() || 0))
  }, [allImagesData, timeRange])

  // Reset index and precache when time range or image type changes
  useEffect(() => {
    setCurrentIndex(0)
    setPrecachedImages(new Map())
    setPrecacheProgress(0)
  }, [timeRange, selectedTypeId])

  // Precache images when they change
  useEffect(() => {
    if (images.length === 0) return

    if (precacheAbortRef.current) {
      precacheAbortRef.current.abort()
    }

    const abortController = new AbortController()
    precacheAbortRef.current = abortController

    const precacheAllImages = async () => {
      setIsPrecaching(true)
      setPrecacheProgress(0)
      setIsPlaying(false)

      const newCache = new Map<string, string>()
      let loaded = 0

      const batchSize = 10
      for (let i = 0; i < images.length; i += batchSize) {
        if (abortController.signal.aborted) return

        const batch = images.slice(i, i + batchSize)
        const loadPromises = batch.map(async (img) => {
          try {
            const url = useOriginals
              ? `/api/files/preview/${encodeURIComponent(img.path)}`
              : `/api/files/thumbnail/${encodeURIComponent(img.path)}?size=${thumbnailSize}`
            const response = await fetch(url, { signal: abortController.signal })
            if (response.ok) {
              const blob = await response.blob()
              const objectUrl = URL.createObjectURL(blob)
              return { path: img.path, url: objectUrl }
            }
          } catch {
            // Ignore aborted or failed requests
          }
          return null
        })

        const results = await Promise.all(loadPromises)
        for (const result of results) {
          if (result) {
            newCache.set(result.path, result.url)
          }
          loaded++
          setPrecacheProgress((loaded / images.length) * 100)
        }
      }

      if (!abortController.signal.aborted) {
        setPrecachedImages(newCache)
        setIsPrecaching(false)
        setIsPlaying(true)
      }
    }

    precacheAllImages()

    return () => {
      abortController.abort()
    }
  }, [images, thumbnailSize, useOriginals])

  // Animation loop
  useEffect(() => {
    if (!isPlaying || images.length === 0) return

    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % images.length)
    }, speed)

    return () => clearInterval(interval)
  }, [isPlaying, images.length, speed])

  const handlePrevious = useCallback(() => {
    setCurrentIndex((prev) => (prev - 1 + images.length) % images.length)
  }, [images.length])

  const handleNext = useCallback(() => {
    setCurrentIndex((prev) => (prev + 1) % images.length)
  }, [images.length])

  const handleSpeedChange = (value: number[]) => {
    setSpeed(1100 - value[0]) // Invert so higher = faster
  }

  const generateGif = useCallback(async () => {
    if (images.length === 0) return

    setIsGeneratingGif(true)
    setGifProgress(0)
    setIsPlaying(false)

    try {
      const firstImg = new Image()
      firstImg.crossOrigin = 'anonymous'
      await new Promise<void>((resolve, reject) => {
        firstImg.onload = () => resolve()
        firstImg.onerror = reject
        firstImg.src = precachedImages.get(images[0].path) || `/api/files/preview/${encodeURIComponent(images[0].path)}`
      })

      const scale = Math.min(1, 600 / Math.max(firstImg.width, firstImg.height))
      const width = Math.round(firstImg.width * scale)
      const height = Math.round(firstImg.height * scale)

      const gif = new GIF({
        workers: 2,
        quality: 10,
        width,
        height,
        workerScript: '/gif.worker.js',
      })

      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')!

      for (let i = 0; i < images.length; i++) {
        const img = new Image()
        img.crossOrigin = 'anonymous'
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve()
          img.onerror = reject
          img.src = precachedImages.get(images[i].path) || `/api/files/preview/${encodeURIComponent(images[i].path)}`
        })

        ctx.fillStyle = '#000'
        ctx.fillRect(0, 0, width, height)
        ctx.drawImage(img, 0, 0, width, height)

        const timestamp = images[i].timestamp
        if (timestamp) {
          const text = formatTimestampForGif(timestamp)
          ctx.font = `bold ${Math.round(14 * scale)}px monospace`
          const textWidth = ctx.measureText(text).width
          const padding = 6 * scale
          const boxX = width - textWidth - padding * 3
          const boxY = height - 24 * scale

          ctx.fillStyle = 'rgba(0, 0, 0, 0.7)'
          ctx.fillRect(boxX, boxY, textWidth + padding * 2, 20 * scale)
          ctx.fillStyle = '#fff'
          ctx.fillText(text, boxX + padding, boxY + 15 * scale)
        }

        gif.addFrame(ctx, { copy: true, delay: 200 })
        setGifProgress(((i + 1) / images.length) * 80)
      }

      gif.on('progress', (p: number) => {
        setGifProgress(80 + p * 20)
      })

      gif.on('finished', (blob: Blob) => {
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `${gifFilename}-${timeRange}.gif`
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        URL.revokeObjectURL(url)
        setIsGeneratingGif(false)
        setGifProgress(0)
      })

      gif.render()
    } catch (error) {
      console.error('Failed to generate GIF:', error)
      setIsGeneratingGif(false)
      setGifProgress(0)
    }
  }, [images, timeRange, precachedImages, gifFilename])

  const currentImage = images[currentIndex]
  const timestamp = currentImage?.timestamp

  const getImageSrc = useCallback(
    (path: string) => {
      const fallback = useOriginals
        ? `/api/files/preview/${encodeURIComponent(path)}`
        : `/api/files/thumbnail/${encodeURIComponent(path)}?size=${thumbnailSize}`
      return precachedImages.get(path) || fallback
    },
    [precachedImages, thumbnailSize, useOriginals]
  )

  // Cleanup blob URLs when component unmounts or cache changes
  useEffect(() => {
    return () => {
      precachedImages.forEach((url) => {
        URL.revokeObjectURL(url)
      })
    }
  }, [precachedImages])

  return (
    <Card>
      <CardContent className="p-2 sm:p-4">
        <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
          <h3 className="text-base sm:text-lg font-semibold">{title}</h3>
          <div className="flex items-center gap-2 flex-wrap">
            {imageTypes.length > 1 && (
              <Select
                value={selectedTypeId}
                onValueChange={setSelectedTypeId}
                disabled={isGeneratingGif || isPrecaching}
              >
                <SelectTrigger className="w-[140px] h-8 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {imageTypes.map((type) => (
                    <SelectItem key={type.id} value={type.id}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <ToggleGroup
              type="single"
              value={timeRange}
              onValueChange={(value) => { if (value) setTimeRange(value as TimeRange) }}
              variant="outline"
              size="sm"
              disabled={isGeneratingGif}
            >
              <ToggleGroupItem value="24h">24h</ToggleGroupItem>
              <ToggleGroupItem value="48h">48h</ToggleGroupItem>
              <ToggleGroupItem value="72h">72h</ToggleGroupItem>
            </ToggleGroup>
            <Button
              variant="outline"
              size="sm"
              onClick={generateGif}
              disabled={isGeneratingGif || images.length === 0}
            >
              <Download className="h-4 w-4" />
              <span className="hidden sm:inline">GIF</span>
            </Button>
          </div>
        </div>

        {isGeneratingGif && (
          <div className="mb-4">
            <p className="text-sm text-text-secondary mb-1">
              Generating GIF... {Math.round(gifProgress)}%
            </p>
            <Progress value={gifProgress} />
          </div>
        )}

        {isLoading ? (
          <div className="flex justify-center items-center h-[300px]">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : isPrecaching ? (
          <div className="flex flex-col justify-center items-center h-[300px]">
            <div className="relative">
              <svg className="h-16 w-16" viewBox="0 0 36 36">
                <path
                  className="text-surface-alt"
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                />
                <path
                  className="text-primary"
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeDasharray={`${precacheProgress}, 100`}
                />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center text-xs font-mono">
                {Math.round(precacheProgress)}%
              </span>
            </div>
            <p className="text-sm text-text-secondary mt-3">
              Loading frames... {Math.round(precacheProgress)}%
            </p>
            <p className="text-xs text-text-secondary mt-1">
              {Math.round((precacheProgress / 100) * images.length)} / {images.length}
            </p>
          </div>
        ) : images.length > 0 && currentImage ? (
          <div className="relative">
            {/* Image container with timestamp overlay */}
            <div className="relative bg-black rounded overflow-hidden">
              <img
                src={getImageSrc(currentImage.path)}
                alt="Earth from GOES-19"
                className="w-full h-auto max-h-[300px] sm:max-h-[400px] md:max-h-[500px] object-contain block"
              />
              {/* Timestamp overlay */}
              {timestamp && (
                <div className="absolute bottom-2 right-2 bg-black/70 text-white px-3 py-1 rounded font-mono text-xs sm:text-sm">
                  {formatLocalTime(timestamp)}
                </div>
              )}
              {/* Frame counter */}
              <div className="absolute top-2 left-2 bg-black/70 text-white px-2 py-0.5 rounded text-[0.65rem] sm:text-xs">
                {currentIndex + 1} / {images.length}
              </div>
            </div>

            {/* Controls */}
            <div className="flex items-center justify-center gap-2 mt-2">
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={handlePrevious}
                disabled={isGeneratingGif}
              >
                <SkipBack className="h-5 w-5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setIsPlaying(!isPlaying)}
                disabled={isGeneratingGif}
                className="text-primary"
              >
                {isPlaying ? <Pause className="h-6 w-6" /> : <Play className="h-6 w-6" />}
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={handleNext}
                disabled={isGeneratingGif}
              >
                <SkipForward className="h-5 w-5" />
              </Button>
              <div className="flex items-center gap-2 ml-4 w-[120px]">
                <Gauge className="h-4 w-4 text-text-muted shrink-0" />
                <Slider
                  value={[1100 - speed]}
                  onValueChange={handleSpeedChange}
                  min={100}
                  max={1000}
                  step={1}
                  disabled={isGeneratingGif}
                  aria-label="Speed"
                />
              </div>
            </div>
          </div>
        ) : (
          <p className="text-text-secondary text-center py-8">
            No images found for the last {timeRange}.
          </p>
        )}
        <canvas ref={canvasRef} style={{ display: 'none' }} />
      </CardContent>
    </Card>
  )
}
