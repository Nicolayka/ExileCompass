param([switch]$Check, [switch]$ReadAtlas, [switch]$ReadRoomTooltip, [switch]$ReadGroundItem, [switch]$ReadTrialMap, [switch]$ReadSkillName, [switch]$Library, [ValidateSet('ru','en')][string]$SkillLanguage = 'en')
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Storage.Streams.InMemoryRandomAccessStream, Windows.Storage.Streams, ContentType=WindowsRuntime]
$null = [Windows.Storage.Streams.DataWriter, Windows.Storage.Streams, ContentType=WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics.Imaging, ContentType=WindowsRuntime]
$null = [Windows.Graphics.Imaging.SoftwareBitmap, Windows.Graphics.Imaging, ContentType=WindowsRuntime]
$null = [Windows.Media.Ocr.OcrEngine, Windows.Media.Ocr, ContentType=WindowsRuntime]
$null = [Windows.Media.Ocr.OcrResult, Windows.Media.Ocr, ContentType=WindowsRuntime]
$null = [Windows.Globalization.Language, Windows.Globalization, ContentType=WindowsRuntime]

$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.IsGenericMethodDefinition -and $_.GetParameters().Length -eq 1 -and
    $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
} | Select-Object -First 1

function Await-Result($operation, [type]$resultType) {
    $task = $asTask.MakeGenericMethod($resultType).Invoke($null, @($operation))
    return $task.GetAwaiter().GetResult()
}

$engines = @()
foreach ($tag in @('en-US', 'ru-RU')) {
    if ($ReadSkillName -and !$tag.StartsWith($SkillLanguage)) { continue }
    $language = [Windows.Globalization.Language]::new($tag)
    if ([Windows.Media.Ocr.OcrEngine]::IsLanguageSupported($language)) {
        $engines += [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($language)
    }
}
if (!$engines.Count) { [Console]::WriteLine('unavailable'); exit 0 }

function Read-GameText([System.Drawing.Bitmap]$bitmap) {
    $prepared = $null
    if ($ReadRoomTooltip -or $ReadGroundItem) {
        # Game tooltips use small coloured serif text. Enlarge and boost luminance
        # before OCR.
        $scale = [Math]::Min(2.5, [Windows.Media.Ocr.OcrEngine]::MaxImageDimension / [double][Math]::Max($bitmap.Width, $bitmap.Height))
        $prepared = [System.Drawing.Bitmap]::new([int][Math]::Floor($bitmap.Width*$scale), [int][Math]::Floor($bitmap.Height*$scale))
        $prepareGraphics = [System.Drawing.Graphics]::FromImage($prepared)
        $attributes = [System.Drawing.Imaging.ImageAttributes]::new()
        try {
            $prepareGraphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
            $matrix = [System.Drawing.Imaging.ColorMatrix]::new()
            $matrix.Matrix00=0.45; $matrix.Matrix01=0.45; $matrix.Matrix02=0.45
            $matrix.Matrix10=0.88; $matrix.Matrix11=0.88; $matrix.Matrix12=0.88
            $matrix.Matrix20=0.17; $matrix.Matrix21=0.17; $matrix.Matrix22=0.17
            $attributes.SetColorMatrix($matrix)
            $prepareGraphics.DrawImage($bitmap, [System.Drawing.Rectangle]::new(0,0,$prepared.Width,$prepared.Height), 0,0,$bitmap.Width,$bitmap.Height,[System.Drawing.GraphicsUnit]::Pixel,$attributes)
        } finally { $attributes.Dispose(); $prepareGraphics.Dispose() }
    }
    $memory = [System.IO.MemoryStream]::new()
    $stream = [Windows.Storage.Streams.InMemoryRandomAccessStream]::new()
    $writer = [Windows.Storage.Streams.DataWriter]::new($stream)
    try {
        $(if ($prepared) { $prepared } else { $bitmap }).Save($memory, [System.Drawing.Imaging.ImageFormat]::Bmp)
        $writer.WriteBytes($memory.ToArray())
        $null = Await-Result ($writer.StoreAsync()) ([uint32])
        $null = $writer.DetachStream()
        $stream.Seek(0)
        $decoder = Await-Result ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
        $pixels = Await-Result ($decoder.GetSoftwareBitmapAsync([Windows.Graphics.Imaging.BitmapPixelFormat]::Bgra8, [Windows.Graphics.Imaging.BitmapAlphaMode]::Ignore)) ([Windows.Graphics.Imaging.SoftwareBitmap])
        try {
            foreach ($engine in $engines) {
                $result = Await-Result ($engine.RecognizeAsync($pixels)) ([Windows.Media.Ocr.OcrResult])
                foreach ($line in $result.Lines) { $line.Text }
            }
        } finally { $pixels.Dispose() }
    } finally { $writer.Dispose(); $stream.Dispose(); $memory.Dispose(); if ($prepared) { $prepared.Dispose() } }
}

function Read-GroundItemText([System.Drawing.Bitmap]$bitmap) {
    if ($bitmap.Width -le 1600) { Read-GameText $bitmap; return }
    $tileWidth = 1440
    $stride = 960
    for ($left = 0; $left -lt $bitmap.Width; $left += $stride) {
        $width = [Math]::Min($tileWidth, $bitmap.Width - $left)
        $tile = $bitmap.Clone([System.Drawing.Rectangle]::new($left, 0, $width, $bitmap.Height), $bitmap.PixelFormat)
        try { Read-GameText $tile } finally { $tile.Dispose() }
        if ($left + $width -ge $bitmap.Width) { break }
    }
}

if ($Library) { return }

function Test-PauseBanner([System.Drawing.Bitmap]$bitmap) {
    foreach ($line in (Read-GameText $bitmap)) {
        $banner = $line -replace '[^\p{L}]', ''
        if ($banner -match '^(gamepaused|gameispaused|играприостановлена|игранапаузе|играпоставленанапаузу)$') { return $true }
    }
    return $false
}

if ($ReadSkillName) {
    $request = ConvertFrom-Json -InputObject ([Console]::ReadLine())
    $memory = [System.IO.MemoryStream]::new([Convert]::FromBase64String($request.image))
    $bitmap = [System.Drawing.Bitmap]::new($memory)
    $region = [System.Drawing.Rectangle]::new([int]$request.x, [int]$request.y, [int]$request.width, [int]$request.height)
    $crop = $bitmap.Clone($region, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $scaled = [System.Drawing.Bitmap]::new($crop.Width * 3, $crop.Height * 3)
    $graphics = [System.Drawing.Graphics]::FromImage($scaled)
    try {
        for ($y = 0; $y -lt $crop.Height; $y++) {
            for ($x = 0; $x -lt $crop.Width; $x++) {
                $c = $crop.GetPixel($x, $y)
                $ink = $c.G -gt 85 -and $c.B -gt 75 -and $c.G -gt $c.R * 1.25 -and $c.B -gt $c.R * 1.2 -and [Math]::Abs($c.G - $c.B) -lt 65
                $crop.SetPixel($x, $y, $(if ($ink) { [System.Drawing.Color]::Black } else { [System.Drawing.Color]::White }))
            }
        }
        $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
        $graphics.DrawImage($crop, 0, 0, $scaled.Width, $scaled.Height)
        $names = @(Read-GameText $scaled | Where-Object { $_ -match '^[\p{L}][\p{L} \-\x27\u2019]{1,79}$' } | Select-Object -Unique)
        [Console]::WriteLine((ConvertTo-Json -Compress -InputObject $names))
    } finally { $graphics.Dispose(); $scaled.Dispose(); $crop.Dispose(); $bitmap.Dispose(); $memory.Dispose() }
    exit 0
}

if ($Check) {
    $sample = [System.Drawing.Bitmap]::new(700, 160)
    $graphics = [System.Drawing.Graphics]::FromImage($sample)
    $font = [System.Drawing.Font]::new('Arial', 36)
    try {
        $graphics.Clear([System.Drawing.Color]::Black)
        $graphics.DrawString('GAME PAUSED', $font, [System.Drawing.Brushes]::White, 100, 40)
        if (!(Test-PauseBanner $sample)) { throw 'Synthetic pause banner was not recognised' }
        $graphics.Clear([System.Drawing.Color]::Black)
        $graphics.DrawString('GAME RUNNING', $font, [System.Drawing.Brushes]::White, 100, 40)
        if (Test-PauseBanner $sample) { throw 'Unexpected pause result' }
        if ($ReadRoomTooltip) {
            $graphics.Clear([System.Drawing.Color]::Black)
            $graphics.DrawString('Ritual Trial', $font, [System.Drawing.Brushes]::White, 100, 40)
            if ((Read-GameText $sample) -notcontains 'Ritual Trial') { throw 'Synthetic room title was not recognised' }
        }
        if ($ReadGroundItem) {
            $wide = [System.Drawing.Bitmap]::new(2200, 180)
            $wideGraphics = [System.Drawing.Graphics]::FromImage($wide)
            try {
                $wideGraphics.Clear([System.Drawing.Color]::Black)
                $wideGraphics.DrawString("Geofri's Sanctuary", $font, [System.Drawing.Brushes]::Orange, 1570, 45)
                $wideGraphics.DrawString('Прибежище Джофри', $font, [System.Drawing.Brushes]::Orange, 1570, 105)
                $titles = @(Read-GroundItemText $wide)
                if (-not ($titles | Where-Object { $_ -match 'Geofri.s Sanctuary' })) {
                    throw 'Synthetic title on the far edge was not recognised'
                }
                if ([Windows.Media.Ocr.OcrEngine]::IsLanguageSupported([Windows.Globalization.Language]::new('ru-RU')) -and
                    -not ($titles | Where-Object { $_ -match 'Прибежище Джофри' })) {
                    throw 'Synthetic Russian title on the far edge was not recognised'
                }
            } finally { $wideGraphics.Dispose(); $wide.Dispose() }
        }
        [Console]::WriteLine('ok')
    } finally { $font.Dispose(); $graphics.Dispose(); $sample.Dispose() }
    exit 0
}

Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class MarketRitualPauseWindow {
    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr handle, out uint pid);
    [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
}
'@
$null = [MarketRitualPauseWindow]::SetProcessDPIAware()
while ($null -ne ($request = [Console]::ReadLine())) {
    try {
        $region = ConvertFrom-Json -InputObject $request
        $target = [MarketRitualPauseWindow]::GetForegroundWindow()
        $processId = [uint32]0
        $null = [MarketRitualPauseWindow]::GetWindowThreadProcessId($target, [ref]$processId)
        if (!$target.ToInt64() -or $processId -ne $region.pid) { [Console]::WriteLine('unknown'); continue }
        $bitmap = [System.Drawing.Bitmap]::new([int]$region.width, [int]$region.height)
        $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
        try {
            $graphics.CopyFromScreen([int]$region.x, [int]$region.y, 0, 0, $bitmap.Size)
            if ([MarketRitualPauseWindow]::GetForegroundWindow() -ne $target) { [Console]::WriteLine('unknown'); continue }
            if ($ReadGroundItem) {
                $lines = @(Read-GroundItemText $bitmap | Select-Object -Unique)
                if ([MarketRitualPauseWindow]::GetForegroundWindow() -ne $target) { [Console]::WriteLine('[]'); continue }
                [Console]::WriteLine((ConvertTo-Json -InputObject $lines -Compress))
            } elseif ($ReadRoomTooltip) {
                $lines = @(Read-GameText $bitmap)
                if ([MarketRitualPauseWindow]::GetForegroundWindow() -ne $target) { [Console]::WriteLine('[]'); continue }
                [Console]::WriteLine((ConvertTo-Json -InputObject $lines -Compress))
            } elseif ($ReadAtlas -or $ReadTrialMap) {
                $lines = @(Read-GameText $bitmap)
                if ([MarketRitualPauseWindow]::GetForegroundWindow() -ne $target) { [Console]::WriteLine('[]'); continue }
                [Console]::WriteLine((ConvertTo-Json -InputObject $lines -Compress))
            } elseif (Test-PauseBanner $bitmap) { [Console]::WriteLine('paused') }
            else { [Console]::WriteLine('running') }
        } finally { $graphics.Dispose(); $bitmap.Dispose() }
    } catch { [Console]::WriteLine('unknown') }
}
