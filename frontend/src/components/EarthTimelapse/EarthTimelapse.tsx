import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Box,
  Card,
  CardContent,
  Typography,
  IconButton,
  Slider,
  CircularProgress,
  ToggleButton,
  ToggleButtonGroup,
  Button,
  LinearProgress,
  FormControl,
  Select,
  MenuItem,
} from '@mui/material'
import {
  PlayArrow,
  Pause,
  SkipPrevious,
  SkipNext,
  Speed,
  Download,
} from '@mui/icons-material'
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
  filenameFilter?: string // Regex pattern to filter filenames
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
  useOriginals?: boolean // Skip thumbnails and use original images directly
  imageTypes?: ImageType[] // Available image types to toggle between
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

  // Convert day of year to month/day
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

// Get date strings for the last N days (YYYY-MM-DD format)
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
  const [timeRange, setTimeRange] = useState<TimeRange>('24h')
  const [currentIndex, setCurrentIndex] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false) // Start paused until precached
  const [speed, setSpeed] = useState(100) // ms between frames (max speed)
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
  const daysNeeded = Math.ceil(hoursMap[timeRange] / 24) + 1 // +1 for partial days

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
            // Filter by filename pattern if specified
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

    // Abort any previous precaching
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

      // Load images in batches for better performance (larger batches since thumbnails are small)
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
        setIsPlaying(true) // Auto-play once precached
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

  const handleTimeRangeChange = (
    _: React.MouseEvent<HTMLElement>,
    newValue: TimeRange | null
  ) => {
    if (newValue) {
      setTimeRange(newValue)
    }
  }

  const handleSpeedChange = (_: Event, value: number | number[]) => {
    setSpeed(1100 - (value as number)) // Invert so higher = faster
  }

  const generateGif = useCallback(async () => {
    if (images.length === 0) return

    setIsGeneratingGif(true)
    setGifProgress(0)
    setIsPlaying(false)

    try {
      // Load first image to get dimensions (use precached if available)
      const firstImg = new Image()
      firstImg.crossOrigin = 'anonymous'
      await new Promise<void>((resolve, reject) => {
        firstImg.onload = () => resolve()
        firstImg.onerror = reject
        firstImg.src = precachedImages.get(images[0].path) || `/api/files/preview/${encodeURIComponent(images[0].path)}`
      })

      // Scale down for reasonable GIF size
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

      // Load and add each frame (use precached if available)
      for (let i = 0; i < images.length; i++) {
        const img = new Image()
        img.crossOrigin = 'anonymous'
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve()
          img.onerror = reject
          img.src = precachedImages.get(images[i].path) || `/api/files/preview/${encodeURIComponent(images[i].path)}`
        })

        // Draw image
        ctx.fillStyle = '#000'
        ctx.fillRect(0, 0, width, height)
        ctx.drawImage(img, 0, 0, width, height)

        // Draw timestamp overlay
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

  // Get the image source - prefer precached blob URL, fall back to appropriate endpoint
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
      <CardContent sx={{ p: { xs: 1, sm: 2 } }}>
        <Box display="flex" alignItems="center" justifyContent="space-between" mb={1} flexWrap="wrap" gap={1}>
          <Typography variant="h6" sx={{ fontSize: { xs: '1rem', sm: '1.25rem' } }}>
            {title}
          </Typography>
          <Box display="flex" alignItems="center" gap={1} flexWrap="wrap">
            {imageTypes.length > 1 && (
              <FormControl size="small" sx={{ minWidth: 120 }}>
                <Select
                  value={selectedTypeId}
                  onChange={(e) => setSelectedTypeId(e.target.value)}
                  disabled={isGeneratingGif || isPrecaching}
                  sx={{ fontSize: '0.875rem' }}
                >
                  {imageTypes.map((type) => (
                    <MenuItem key={type.id} value={type.id}>
                      {type.label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            )}
            <ToggleButtonGroup
              value={timeRange}
              exclusive
              onChange={handleTimeRangeChange}
              size="small"
              disabled={isGeneratingGif}
            >
              <ToggleButton value="24h" sx={{ px: { xs: 1, sm: 2 } }}>
                24h
              </ToggleButton>
              <ToggleButton value="48h" sx={{ px: { xs: 1, sm: 2 } }}>
                48h
              </ToggleButton>
              <ToggleButton value="72h" sx={{ px: { xs: 1, sm: 2 } }}>
                72h
              </ToggleButton>
            </ToggleButtonGroup>
            <Button
              variant="outlined"
              size="small"
              startIcon={<Download />}
              onClick={generateGif}
              disabled={isGeneratingGif || images.length === 0}
              sx={{ minWidth: 'auto', px: { xs: 1, sm: 2 } }}
            >
              <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
                GIF
              </Box>
            </Button>
          </Box>
        </Box>

        {isGeneratingGif && (
          <Box mb={2}>
            <Typography variant="body2" color="text.secondary" mb={0.5}>
              Generating GIF... {Math.round(gifProgress)}%
            </Typography>
            <LinearProgress variant="determinate" value={gifProgress} />
          </Box>
        )}

        {isLoading ? (
          <Box display="flex" justifyContent="center" alignItems="center" height={300}>
            <CircularProgress />
          </Box>
        ) : isPrecaching ? (
          <Box display="flex" flexDirection="column" justifyContent="center" alignItems="center" height={300}>
            <CircularProgress variant="determinate" value={precacheProgress} size={60} />
            <Typography variant="body2" color="text.secondary" mt={2}>
              Loading frames... {Math.round(precacheProgress)}%
            </Typography>
            <Typography variant="caption" color="text.secondary" mt={0.5}>
              {Math.round((precacheProgress / 100) * images.length)} / {images.length}
            </Typography>
          </Box>
        ) : images.length > 0 && currentImage ? (
          <Box position="relative">
            {/* Image container with timestamp overlay */}
            <Box
              position="relative"
              sx={{
                backgroundColor: '#000',
                borderRadius: 1,
                overflow: 'hidden',
              }}
            >
              <Box
                component="img"
                src={getImageSrc(currentImage.path)}
                alt="Earth from GOES-19"
                sx={{
                  width: '100%',
                  height: 'auto',
                  maxHeight: { xs: 300, sm: 400, md: 500 },
                  objectFit: 'contain',
                  display: 'block',
                }}
              />
              {/* Timestamp overlay */}
              {timestamp && (
                <Box
                  position="absolute"
                  bottom={8}
                  right={8}
                  sx={{
                    backgroundColor: 'rgba(0, 0, 0, 0.7)',
                    color: '#fff',
                    px: 1.5,
                    py: 0.5,
                    borderRadius: 1,
                    fontFamily: 'monospace',
                    fontSize: { xs: '0.75rem', sm: '0.875rem' },
                  }}
                >
                  {formatLocalTime(timestamp)}
                </Box>
              )}
              {/* Frame counter */}
              <Box
                position="absolute"
                top={8}
                left={8}
                sx={{
                  backgroundColor: 'rgba(0, 0, 0, 0.7)',
                  color: '#fff',
                  px: 1,
                  py: 0.25,
                  borderRadius: 1,
                  fontSize: { xs: '0.65rem', sm: '0.75rem' },
                }}
              >
                {currentIndex + 1} / {images.length}
              </Box>
            </Box>

            {/* Controls */}
            <Box
              display="flex"
              alignItems="center"
              justifyContent="center"
              gap={1}
              mt={1}
            >
              <IconButton onClick={handlePrevious} size="small" disabled={isGeneratingGif}>
                <SkipPrevious />
              </IconButton>
              <IconButton
                onClick={() => setIsPlaying(!isPlaying)}
                color="primary"
                disabled={isGeneratingGif}
              >
                {isPlaying ? <Pause /> : <PlayArrow />}
              </IconButton>
              <IconButton onClick={handleNext} size="small" disabled={isGeneratingGif}>
                <SkipNext />
              </IconButton>
              <Box display="flex" alignItems="center" gap={1} ml={2} sx={{ width: 120 }}>
                <Speed fontSize="small" color="action" />
                <Slider
                  value={1100 - speed}
                  onChange={handleSpeedChange}
                  min={100}
                  max={1000}
                  size="small"
                  aria-label="Speed"
                  disabled={isGeneratingGif}
                />
              </Box>
            </Box>
          </Box>
        ) : (
          <Typography color="text.secondary" textAlign="center" py={4}>
            No images found for the last {timeRange}.
          </Typography>
        )}
        <canvas ref={canvasRef} style={{ display: 'none' }} />
      </CardContent>
    </Card>
  )
}
