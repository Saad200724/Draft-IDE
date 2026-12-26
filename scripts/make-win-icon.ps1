Add-Type -AssemblyName System.Drawing

$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$srcPath = Join-Path $root 'public\draft-bolt-white.png'
$buildDir = Join-Path $root 'build'
$pngOut = Join-Path $buildDir 'icon.png'
$icoOut = Join-Path $buildDir 'icon.ico'

if (-not (Test-Path $srcPath)) {
  throw "Source logo not found: $srcPath"
}

if (-not (Test-Path $buildDir)) {
  New-Item -ItemType Directory -Path $buildDir | Out-Null
}

$size = 256
$bmp = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
$g.Clear([System.Drawing.Color]::Transparent)

# Rounded-square dark IDE badge (#141414 fill, subtle #2d2d2d stroke)
$radius = 54
$rect = New-Object System.Drawing.RectangleF(8, 8, ($size - 16), ($size - 16))
$path = New-Object System.Drawing.Drawing2D.GraphicsPath
$diam = $radius * 2
$path.AddArc($rect.X, $rect.Y, $diam, $diam, 180, 90)
$path.AddArc($rect.Right - $diam, $rect.Y, $diam, $diam, 270, 90)
$path.AddArc($rect.Right - $diam, $rect.Bottom - $diam, $diam, $diam, 0, 90)
$path.AddArc($rect.X, $rect.Bottom - $diam, $diam, $diam, 90, 90)
$path.CloseFigure()

$bgBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 20, 20, 20))
$borderPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 45, 45, 45), 3)
$g.FillPath($bgBrush, $path)
$g.DrawPath($borderPen, $path)

# Center the white bolt logo preserving aspect ratio
$logo = [System.Drawing.Image]::FromFile($srcPath)
$maxLogo = 160.0
$scale = [Math]::Min($maxLogo / $logo.Width, $maxLogo / $logo.Height)
$drawW = [int][Math]::Round($logo.Width * $scale)
$drawH = [int][Math]::Round($logo.Height * $scale)
$drawX = [int][Math]::Round(($size - $drawW) / 2.0)
$drawY = [int][Math]::Round(($size - $drawH) / 2.0)

$g.DrawImage($logo, $drawX, $drawY, $drawW, $drawH)

$bmp.Save($pngOut, [System.Drawing.Imaging.ImageFormat]::Png)

$logo.Dispose()
$borderPen.Dispose()
$bgBrush.Dispose()
$path.Dispose()
$g.Dispose()
$bmp.Dispose()

# Wrap 256x256 PNG into a valid Windows ICO container
$pngBytes = [System.IO.File]::ReadAllBytes($pngOut)
$icoBytes = New-Object System.IO.MemoryStream
$writer = New-Object System.IO.BinaryWriter($icoBytes)

# ICONDIR (6 bytes)
$writer.Write([uint16]0) # Reserved
$writer.Write([uint16]1) # Type: 1 = ICO
$writer.Write([uint16]1) # Image count

# ICONDIRENTRY (16 bytes)
$writer.Write([byte]0)                  # Width: 0 means 256px
$writer.Write([byte]0)                  # Height: 0 means 256px
$writer.Write([byte]0)                  # Color count
$writer.Write([byte]0)                  # Reserved
$writer.Write([uint16]1)                # Color planes
$writer.Write([uint16]32)               # Bits per pixel
$writer.Write([uint32]$pngBytes.Length) # Image data size
$writer.Write([uint32]22)               # Offset to PNG data (6 + 16)

# PNG payload
$writer.Write($pngBytes)
$writer.Flush()

[System.IO.File]::WriteAllBytes($icoOut, $icoBytes.ToArray())
$writer.Dispose()
$icoBytes.Dispose()

Write-Output "Generated $pngOut and $icoOut ($((Get-Item $icoOut).Length) bytes)"
