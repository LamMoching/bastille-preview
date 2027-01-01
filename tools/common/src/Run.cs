using System; using System.IO; using System.Linq; using System.Reflection; using System.Runtime.Loader; using System.Runtime.InteropServices;
// Run <Smithbox folder> <tool.dll> [arguments...]
// Starts one of the book's tools. Libraries are taken from the reader's own Smithbox folder, nothing is copied.
class Run {
  static string sb, libs, toolDir;
  static Assembly Find(AssemblyLoadContext c, AssemblyName n) {
    foreach (var d in new[] { toolDir, libs }) { var f = Path.Combine(d, n.Name + ".dll"); if (File.Exists(f)) return c.LoadFromAssemblyPath(f); }
    return null; }
  static IntPtr FindNative(Assembly a, string name) {
    var n = name.EndsWith(".dll", StringComparison.OrdinalIgnoreCase) ? name : name + ".dll";
    foreach (var d in new[] { sb, libs }) { var f = Path.Combine(d, n); IntPtr h; if (File.Exists(f) && NativeLibrary.TryLoad(f, out h)) return h; }
    return IntPtr.Zero; }
  static int Main(string[] a) {
    Console.OutputEncoding = new System.Text.UTF8Encoding(false);
    if (a.Length < 2) { Console.Error.WriteLine("Run <Smithbox> <tool.dll> [arguments]"); return 2; }
    sb = Path.GetFullPath(a[0]).TrimEnd('\\', '/'); libs = Path.Combine(sb, "Libs"); var tool = Path.GetFullPath(a[1]); toolDir = Path.GetDirectoryName(tool);
    System.Globalization.CultureInfo.DefaultThreadCurrentCulture = System.Globalization.CultureInfo.InvariantCulture; System.Globalization.CultureInfo.CurrentCulture = System.Globalization.CultureInfo.InvariantCulture;
    /* the Havok library looks for its Res folder next to the program */
    AppContext.SetData("APP_CONTEXT_BASE_DIRECTORY", sb + "\\");
    AssemblyLoadContext.Default.Resolving += Find; AssemblyLoadContext.Default.ResolvingUnmanagedDll += FindNative;
    try { var m = AssemblyLoadContext.Default.LoadFromAssemblyPath(tool).EntryPoint; var r = m.Invoke(null, m.GetParameters().Length == 0 ? null : new object[] { a.Skip(2).ToArray() }); return r is int ? (int)r : Environment.ExitCode; }
    catch (TargetInvocationException e) { Console.Error.WriteLine(e.InnerException); return 1; }
    catch (Exception e) { Console.Error.WriteLine(e); return 1; } } }
