// Windows PowerShell 5.1, from the game folder. Regenerate the optional icon.
// Add-Type -TypeDefinition ("#define MAKE_ICON" + [Environment]::NewLine + (Get-Content .\docs\Launcher.cs -Raw -Encoding UTF8)) -ReferencedAssemblies System.Drawing.dll
// [ShrineIcon]::Save((Join-Path $PWD 'assets\shrine.ico'))
// Build the standalone launcher.
// & "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:anycpu /optimize+ /codepage:65001 /win32icon:assets\shrine.ico /out:风雪山神庙.exe /reference:System.Windows.Forms.dll docs\Launcher.cs

using System;
using System.IO;

#if MAKE_ICON
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;

public static class ShrineIcon
{
    private static void Fill(Graphics g, Brush brush, params int[] xy)
    {
        var pts = new Point[xy.Length/2];
        for (int i=0; i<pts.Length; i++)
            pts[i] = new Point(xy[2*i], xy[2*i+1]);
        g.FillPolygon(brush, pts);
    }

    private static byte[] Draw(int size)
    {
        using (var bitmap = new Bitmap(size, size, PixelFormat.Format32bppArgb))
        using (var g = Graphics.FromImage(bitmap))
        using (var output = new MemoryStream())
        using (var ink = new SolidBrush(Color.FromArgb(19, 28, 39)))
        using (var mist = new SolidBrush(Color.FromArgb(52, 72, 87)))
        using (var snow = new SolidBrush(Color.FromArgb(255, 244, 212)))
        using (var gold = new SolidBrush(Color.FromArgb(214, 162, 87)))
        using (var silk = new SolidBrush(Color.FromArgb(245, 71, 45)))
        using (var sun = new LinearGradientBrush(new Point(90,20), new Point(130,206),
            Color.FromArgb(250,125,63), Color.FromArgb(143,23,28)))
        {
            g.Clear(Color.Transparent);
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.PixelOffsetMode = PixelOffsetMode.HighQuality;
            g.ScaleTransform(size/256f,size/256f);
            g.FillEllipse(ink,3,3,250,250);
            g.FillEllipse(gold,10,10,236,236);
            g.FillEllipse(ink,15,15,226,226);
            g.FillEllipse(sun,34,34,188,188);
            // A snowy douli against the setting sun.
            Fill(g,ink,40,131,119,50,208,129,165,146,145,151,138,173,
                191,206,159,229,108,232,63,211,50,191,92,164,91,142);
            Fill(g,ink,20,123,115,58,135,58,223,124,180,130,100,133);
            Fill(g,snow,20,122,106,66,120,55,133,63,222,123,159,116,100,116);
            Fill(g,gold,34,119,113,70,78,103,100,96,91,108,169,111,154,102,176,108,143,78,210,120,145,115,88,115);
            Fill(g,snow,80,137,113,144,110,148,99,148);
            Fill(g,snow,132,144,151,139,141,148,132,148);
            Fill(g,mist,33,190,89,169,117,231,74,218);
            Fill(g,mist,138,179,177,194,195,211,150,228);
            Fill(g,silk,69,151,113,166,155,152,181,149,231,168,243,164,
                220,181,171,168,150,177,106,189,83,174);
            Fill(g,silk,136,177,174,173,202,184,229,190,201,195,165,187,147,186);
            if (size >= 32)
            {
                Fill(g,snow,49,57,52,67,62,70,52,73,49,84,46,73,36,70,46,67);
                g.FillEllipse(snow,181,49,9,9);
                g.FillEllipse(snow,207,80,6,6);
                g.FillEllipse(snow,64,145,7,7);
                g.FillEllipse(snow,33,159,5,5);
            }
            bitmap.Save(output,ImageFormat.Png);
            return output.ToArray();
        }
    }

    public static void Save(string path)
    {
        int[] sizes = {16,24,32,48,64,128,256};
        byte[][] images = Array.ConvertAll<int,byte[]>(sizes, Draw);
        using (var w = new BinaryWriter(File.Create(path)))
        {
            w.Write((ushort)0); w.Write((ushort)1); w.Write((ushort)images.Length);
            int offset = 6 + 16 * images.Length;
            for (int i = 0; i < sizes.Length; i++)
            {
                byte size = (byte)(sizes[i] & 255);
                w.Write(size); w.Write(size); w.Write((ushort)0);
                w.Write((ushort)1); w.Write((ushort)32);
                w.Write(images[i].Length); w.Write(offset);
                offset += images[i].Length;
            }
            foreach (var bytes in images) w.Write(bytes);
        }
    }
}
#else
using System.Diagnostics;
using System.Reflection;
using System.Windows.Forms;

[assembly: AssemblyTitle("风雪山神庙 v0.2.0")]
[assembly: AssemblyProduct("水浒 · 风雪山神庙")]
[assembly: AssemblyDescription("在 Google Chrome 独立窗口打开本地游戏")]
[assembly: AssemblyVersion("0.2.0.0")]

internal static class Launcher
{
    private const string Title = "水浒 · 风雪山神庙";

    private static string FindChrome()
    {
        var folders = new[] {
            Environment.SpecialFolder.ProgramFiles,
            Environment.SpecialFolder.ProgramFilesX86,
            Environment.SpecialFolder.LocalApplicationData
        };
        foreach (var folder in folders)
        {
            string root = Environment.GetFolderPath(folder);
            if (String.IsNullOrWhiteSpace(root)) continue;
            string path = Path.Combine(root, "Google", "Chrome", "Application", "chrome.exe");
            if (File.Exists(path)) return path;
        }
        return null;
    }

    private static ProcessStartInfo ChromeWindow(string directory, string chrome)
    {
        string page = Path.GetFullPath(Path.Combine(directory, "index.html"));
        string address = new Uri(page, UriKind.Absolute).AbsoluteUri;
        return new ProcessStartInfo
        {
            FileName = chrome,
            Arguments = "--app=\"" + address + "\" --start-maximized",
            WorkingDirectory = directory,
            UseShellExecute = false
        };
    }

    [STAThread]
    private static int Main()
    {
        try
        {
            string directory = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "游戏工程");
            if (!File.Exists(Path.Combine(directory, "index.html")))
                throw new FileNotFoundException("找不到游戏首页 index.html。请完整解压，并保留「游戏工程」子目录。");
            string chrome = FindChrome();
            if (chrome == null)
                throw new FileNotFoundException("未找到 Google Chrome。请先安装 Chrome，或用已安装的 Chrome 手动打开「游戏工程」目录中的 index.html。");
            using (Process process = Process.Start(ChromeWindow(directory, chrome))) { }
            return 0;
        }
        catch (Exception ex)
        {
            MessageBox.Show("游戏未能启动。\r\n\r\n" + ex.Message, Title,
                MessageBoxButtons.OK, MessageBoxIcon.Warning);
            return 1;
        }
    }
}
#endif
