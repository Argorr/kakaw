param([string]$src, [string]$dst)
Add-Type -AssemblyName System.Drawing
New-Item -ItemType Directory -Force $dst | Out-Null
$codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$params = New-Object System.Drawing.Imaging.EncoderParameters 1
$params.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality), 84L
$jobs = @{
  'home-hero' = $null; 'flavors' = $null; 'box-builder' = $null; 'box-promo' = $null; 'subscription-product' = $null;
  'home-en-gb' = $null; 'product' = $null; 'cart-drawer' = $null; 'recipe' = $null; 'home-phone' = $null; 'product-phone' = $null;
  'editions-cards' = @('editions', 0, 310, 1440, 480); 'checkout' = @('checkout-full', 200, 0, 1040, 1380)
}
foreach ($name in $jobs.Keys) {
  $crop = $jobs[$name]
  $file = if ($crop) { $crop[0] } else { $name }
  $img = [System.Drawing.Image]::FromFile((Join-Path $src "$file.png"))
  if ($crop) {
    $bmp = New-Object System.Drawing.Bitmap $crop[3], $crop[4]
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.DrawImage($img, (New-Object System.Drawing.Rectangle 0, 0, $crop[3], $crop[4]), (New-Object System.Drawing.Rectangle $crop[1], $crop[2], $crop[3], $crop[4]), [System.Drawing.GraphicsUnit]::Pixel)
    $g.Dispose()
  } else { $bmp = New-Object System.Drawing.Bitmap $img }
  $bmp.Save((Join-Path $dst "$name.jpg"), $codec, $params)
  "{0} {1}x{2}" -f $name, $bmp.Width, $bmp.Height
  $bmp.Dispose(); $img.Dispose()
}
