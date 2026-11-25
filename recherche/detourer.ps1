param([string]$Src, [string]$Out)
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
public static class Detour {
  // Encre -> alpha : blanc (>= hi) transparent, noir (<= lo) opaque, rampe entre les deux.
  public static void Run(string src, string dst, int r, int g, int b, int lo, int hi) {
    using (var bmp = new Bitmap(src)) {
      int w = bmp.Width, h = bmp.Height;
      var full = new Bitmap(w, h, PixelFormat.Format32bppArgb);
      var sd = bmp.LockBits(new Rectangle(0,0,w,h), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
      var dd = full.LockBits(new Rectangle(0,0,w,h), ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);
      byte[] s = new byte[sd.Stride*h]; byte[] d = new byte[dd.Stride*h];
      Marshal.Copy(sd.Scan0, s, 0, s.Length);
      int minX=w, minY=h, maxX=0, maxY=0;
      for (int y=0;y<h;y++) for (int x=0;x<w;x++) {
        int i = y*sd.Stride + x*4;
        double L = 0.114*s[i] + 0.587*s[i+1] + 0.299*s[i+2];
        double a = (hi - L) / (double)(hi - lo);
        if (a < 0) a = 0; if (a > 1) a = 1;
        byte A = (byte)Math.Round(a*255);
        d[i]=(byte)b; d[i+1]=(byte)g; d[i+2]=(byte)r; d[i+3]=A;
        if (A > 40) { if (x<minX) minX=x; if (x>maxX) maxX=x; if (y<minY) minY=y; if (y>maxY) maxY=y; }
      }
      Marshal.Copy(d, 0, dd.Scan0, d.Length);
      bmp.UnlockBits(sd); full.UnlockBits(dd);
      int m = 12;
      minX=Math.Max(0,minX-m); minY=Math.Max(0,minY-m); maxX=Math.Min(w-1,maxX+m); maxY=Math.Min(h-1,maxY+m);
      using (var crop = full.Clone(new Rectangle(minX,minY,maxX-minX+1,maxY-minY+1), PixelFormat.Format32bppArgb))
        crop.Save(dst, ImageFormat.Png);
      full.Dispose();
    }
  }
}
"@
New-Item -ItemType Directory -Force $Out | Out-Null
$colors = @{ vert = @(0x3b,0x5a,0x1d); cacao = @(0x2b,0x1d,0x16); blanc = @(0xff,0xff,0xff) }
foreach ($n in 1,2,3) {
  $f = Join-Path $Src "cabosse-${n}x.jpg"
  # La gravure (2) a un fond légèrement grisé et des hachures fines : seuil haut plus strict.
  $hi = if ($n -eq 2) { 215 } else { 225 }
  foreach ($c in $colors.Keys) {
    $rgb = $colors[$c]
    [Detour]::Run($f, (Join-Path $Out "cabosse-$n-$c.png"), $rgb[0], $rgb[1], $rgb[2], 70, $hi)
  }
}
Get-ChildItem $Out | Select-Object Name, Length
