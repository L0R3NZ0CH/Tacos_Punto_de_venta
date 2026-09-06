import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

/**
 * Imprime bytes RAW (ESC/POS tal cual, sin pasar por GDI) en una impresora
 * instalada en Windows, identificada por su nombre exacto en "Dispositivos
 * e impresoras" — el caso por defecto mientras no se confirme la variante de
 * interfaz de la TM-T20 (§10: "asumo USB con el driver de Epson instalado en
 * Windows, controlador de cola RAW").
 *
 * Sin módulos nativos (§ README): en vez de un binding de Node a winspool.drv,
 * se manda un script de PowerShell —incluido en Windows— que hace el P/Invoke
 * a la API de impresión clásica (OpenPrinter/StartDocPrinter/WritePrinter).
 * Es la misma técnica documentada por Microsoft (KB Q322091) para imprimir
 * RAW sin driver de impresión de por medio.
 */
const RAW_PRINT_SCRIPT = `
param(
  [Parameter(Mandatory=$true)][string]$PrinterName,
  [Parameter(Mandatory=$true)][string]$FilePath
)

Add-Type @"
using System;
using System.Runtime.InteropServices;

public class TacoOsRawPrinter
{
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Ansi)]
    public class DOCINFOA
    {
        [MarshalAs(UnmanagedType.LPStr)] public string pDocName;
        [MarshalAs(UnmanagedType.LPStr)] public string pOutputFile;
        [MarshalAs(UnmanagedType.LPStr)] public string pDataType;
    }

    [DllImport("winspool.drv", EntryPoint = "OpenPrinterA", SetLastError = true, CharSet = CharSet.Ansi, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
    public static extern bool OpenPrinter(string szPrinter, out IntPtr hPrinter, IntPtr pd);

    [DllImport("winspool.drv", EntryPoint = "ClosePrinter", SetLastError = true, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
    public static extern bool ClosePrinter(IntPtr hPrinter);

    [DllImport("winspool.drv", EntryPoint = "StartDocPrinterA", SetLastError = true, CharSet = CharSet.Ansi, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
    public static extern bool StartDocPrinter(IntPtr hPrinter, int level, [In] DOCINFOA di);

    [DllImport("winspool.drv", EntryPoint = "EndDocPrinter", SetLastError = true, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
    public static extern bool EndDocPrinter(IntPtr hPrinter);

    [DllImport("winspool.drv", EntryPoint = "StartPagePrinter", SetLastError = true, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
    public static extern bool StartPagePrinter(IntPtr hPrinter);

    [DllImport("winspool.drv", EntryPoint = "EndPagePrinter", SetLastError = true, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
    public static extern bool EndPagePrinter(IntPtr hPrinter);

    [DllImport("winspool.drv", EntryPoint = "WritePrinter", SetLastError = true, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
    public static extern bool WritePrinter(IntPtr hPrinter, IntPtr pBytes, int dwCount, out int dwWritten);

    public static bool SendBytesToPrinter(string printerName, byte[] bytes)
    {
        IntPtr hPrinter;
        DOCINFOA di = new DOCINFOA();
        di.pDocName = "TacoOS ticket";
        di.pDataType = "RAW";
        bool ok = OpenPrinter(printerName, out hPrinter, IntPtr.Zero);
        if (!ok) return false;
        try
        {
            ok = StartDocPrinter(hPrinter, 1, di);
            if (!ok) return false;
            try
            {
                ok = StartPagePrinter(hPrinter);
                if (!ok) return false;
                IntPtr pUnmanagedBytes = Marshal.AllocHGlobal(bytes.Length);
                Marshal.Copy(bytes, 0, pUnmanagedBytes, bytes.Length);
                int written;
                ok = WritePrinter(hPrinter, pUnmanagedBytes, bytes.Length, out written);
                Marshal.FreeHGlobal(pUnmanagedBytes);
                EndPagePrinter(hPrinter);
            }
            finally { EndDocPrinter(hPrinter); }
        }
        finally { ClosePrinter(hPrinter); }
        return ok;
    }
}
"@

$bytes = [System.IO.File]::ReadAllBytes($FilePath)
$result = [TacoOsRawPrinter]::SendBytesToPrinter($PrinterName, $bytes)
if (-not $result) {
  Write-Error "No se pudo imprimir en '$PrinterName'. Verifica que el nombre coincida exactamente con el de Windows."
  exit 1
}
exit 0
`;

export async function printRawWindows(printerName: string, buffer: Buffer): Promise<void> {
  if (process.platform !== "win32") {
    throw new Error("El driver windows_raw solo funciona en Windows.");
  }

  const tmp = os.tmpdir();
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const dataPath = path.join(tmp, `tacoos-print-${stamp}.prn`);
  const scriptPath = path.join(tmp, `tacoos-print-${stamp}.ps1`);

  await fs.writeFile(dataPath, buffer);
  await fs.writeFile(scriptPath, RAW_PRINT_SCRIPT, "utf-8");

  try {
    await execFileAsync("powershell.exe", [
      "-NoProfile",
      "-NonInteractive",
      "-ExecutionPolicy",
      "Bypass",
      "-File",
      scriptPath,
      "-PrinterName",
      printerName,
      "-FilePath",
      dataPath,
    ]);
  } catch (err) {
    const stderr = err && typeof err === "object" && "stderr" in err ? String((err as { stderr: unknown }).stderr) : "";
    throw new Error(`No se pudo imprimir en "${printerName}": ${stderr || (err as Error).message}`);
  } finally {
    await fs.rm(dataPath, { force: true });
    await fs.rm(scriptPath, { force: true });
  }
}
