// Offline package. Build with the game archive as the resource named Game.zip.
using System;
using System.IO;
using System.IO.Compression;
using System.Text;
using System.Reflection;
using System.Windows.Forms;
using System.Diagnostics;

[assembly: AssemblyTitle("风雪山神庙 v0.2.0 · 离线安装")]
[assembly: AssemblyProduct("水浒 · 风雪山神庙")]
[assembly: AssemblyVersion("0.2.0.0")]

internal static class Install
{
    private const string Target = @"D:\Desktop\postgraudate\game\风雪山神庙_v0.2.0";
    private const string Title = "水浒 · 风雪山神庙 v0.2.0";
    private const string Prefix = "风雪山神庙_v0.2.0/";
    private const string Entry = "风雪山神庙_v0.2.0.exe";

    // Read only the embedded archive. Do not replace existing files or follow linked folders.
    private static string Extract(string folder)
    {
        string root = Path.GetFullPath(folder).TrimEnd('\\') + "\\";
        Directory.CreateDirectory(root);
        var dir = new DirectoryInfo(root);
        if ((dir.Attributes & FileAttributes.ReparsePoint) != 0)
            throw new IOException("目标文件夹指向另一位置，未写入。");
        if (dir.GetFileSystemInfos().Length != 0)
            throw new IOException("目标文件夹已有内容。为保留原文件，本次没有写入。可以直接在现有游戏目录启动游戏，或将 ZIP 包解压到其他空文件夹。");

        using (var payload = Assembly.GetExecutingAssembly().GetManifestResourceStream("Game.zip"))
        using (var zip = new ZipArchive(payload, ZipArchiveMode.Read, false, Encoding.UTF8))
        {
            if (zip.GetEntry(Prefix + Entry) == null || zip.GetEntry(Prefix + "游戏工程/index.html") == null)
                throw new InvalidDataException("游戏包不完整。");
            foreach (ZipArchiveEntry file in zip.Entries)
            {
                if (!file.FullName.StartsWith(Prefix, StringComparison.Ordinal)) throw new InvalidDataException("版本路径无效。");
                string leaf = file.FullName.Substring(Prefix.Length).Replace('/','\\');
                string dest = Path.GetFullPath(Path.Combine(root, leaf));
                if (Path.IsPathRooted(leaf) || leaf.Contains(":") ||
                    !dest.StartsWith(root, StringComparison.OrdinalIgnoreCase))
                    throw new InvalidDataException("游戏包中的路径无效。");
                if (String.IsNullOrEmpty(file.Name)) continue;
                Directory.CreateDirectory(Path.GetDirectoryName(dest));
                using (var src = file.Open())
                using (var dst = new FileStream(dest,FileMode.CreateNew,FileAccess.Write,FileShare.None))
                    src.CopyTo(dst);
                if (new FileInfo(dest).Length != file.Length)
                    throw new IOException("文件解压不完整。");
            }
        }
        return Path.Combine(root,Entry);
    }

    [STAThread]
    public static int Main()
    {
        Application.EnableVisualStyles();
        try
        {
            var confirm = MessageBox.Show("将游戏、源码、Git 记录及实机演示放入\r\n\r\n" + Target +
                "\r\n\r\n只写入该版本的空目录，不影响其他版本。是否继续？", Title, MessageBoxButtons.OKCancel, MessageBoxIcon.Information);
            if (confirm != DialogResult.OK) return 0;
            var exe = Extract(Target);
            if (MessageBox.Show("文件已就位。以后双击「" + Entry + "」即可开始。\r\n\r\n现在启动游戏吗？",
                Title, MessageBoxButtons.YesNo, MessageBoxIcon.Information) == DialogResult.Yes)
                using (var process = Process.Start(new ProcessStartInfo(exe) { WorkingDirectory = Target, UseShellExecute = false })) {}
            return 0;
        }
        catch (Exception ex)
        {
            MessageBox.Show(ex.Message + "\r\n\r\n" + Target,Title,MessageBoxButtons.OK,MessageBoxIcon.Warning);
            return 1;
        }
    }
}
