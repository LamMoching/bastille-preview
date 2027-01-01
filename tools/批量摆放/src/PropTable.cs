using System; using System.IO; using System.Linq; using System.Text; using System.Numerics; using System.Globalization; using System.Collections.Generic; using System.Text.RegularExpressions; using SoulsFormats; using Ass = SoulsFormats.MSB_NR.Part.Asset; using Mod = SoulsFormats.MSB_NR.Model.Asset;
// PropTable put  <Game> <项目> <表.tsv>            : puts every line of the table into the maps of the project. What an earlier run has put there is taken out first, so the table is always the whole truth
// PropTable list <Game> <项目> <地图> <写到哪里.tsv> : which things a map already uses, how often, one example place
// Table columns (UTF-8, tabs, no header): line number, maps, model, X, height, Z, turn, size
class PropTable {
  const int First = 9600; static string G, Pj;
  static string Rel(string map) { return Path.Combine("map", "mapstudio", map + ".msb.dcx"); }
  static string MapFile(string map) { var p = Path.Combine(Pj, Rel(map)); if (File.Exists(p)) return p; p = Path.Combine(G, Rel(map)); if (!File.Exists(p)) throw new Exception("没有这张地图：" + map); return p; }
  static string Geom(string root, string m) { m = m.ToLowerInvariant(); return Path.Combine(root, "asset", "aeg", m.Substring(0, 6), m + ".geombnd.dcx"); }
  static string Diary { get { return Path.Combine(Pj, "_摆放记录", "placed.tsv"); } }
  static MSB_NR Load(string map, out DCX.Type t) { DCX.Decompress(File.ReadAllBytes(MapFile(map)), out t); return MSB_NR.Read(MapFile(map)); }

  class Line { public string No, Model; public string[] Maps; public Vector3 P; public float Turn, Size; }
  static List<Line> ReadTable(string file) {
    var L = new List<Line>(); var bad = new List<string>(); var col = new[] { "X", "高度", "Z", "转向", "大小" };
    foreach (var raw in File.ReadAllLines(file, Encoding.UTF8)) {
      var c = raw.Split('\t'); if (c.Length < 8) continue; var at = "第 " + c[0] + " 行："; var n = new float[5]; bool ok = true;
      for (int i = 0; i < 5; i++) { var s = c[3 + i].Trim(); if (s == "" && i > 2) { n[i] = i == 4 ? 1 : 0; continue; }
        if (!float.TryParse(s, NumberStyles.Float, CultureInfo.InvariantCulture, out n[i]) || float.IsNaN(n[i]) || float.IsInfinity(n[i])) { bad.Add(at + col[i] + " 要填数字，现在是「" + s + "」"); ok = false; } }
      var maps = c[1].ToLowerInvariant().Split(new[] { ' ', ',', ';', '、', '，' }, StringSplitOptions.RemoveEmptyEntries).Distinct().ToArray();
      if (maps.Length == 0) { bad.Add(at + "没有填地图"); ok = false; }
      foreach (var m in maps) if (!Regex.IsMatch(m, @"^m\d\d_\d\d_\d\d_\d\d$")) { bad.Add(at + "地图的写法是 m60_42_36_00 这样，现在是「" + m + "」"); ok = false; }
      var o = c[2].Trim().ToUpperInvariant();
      if (!Regex.IsMatch(o, @"^AEG\d{3}_\d{3}$")) { bad.Add(at + "物件的写法是 AEG099_001 这样，现在是「" + c[2] + "」"); ok = false; }
      else if (!File.Exists(Geom(Pj, o)) && !File.Exists(Geom(G, o))) { bad.Add(at + "游戏里和你的项目里都没有 " + o); ok = false; }
      if (ok && !(n[4] > 0)) { bad.Add(at + "大小要比 0 大"); ok = false; }
      if (ok) L.Add(new Line { No = c[0], Model = o, Maps = maps, P = new Vector3(n[0], n[1], n[2]), Turn = n[3], Size = n[4] }); }
    if (bad.Count > 0) throw new Exception("表里有 " + bad.Count + " 处要改，什么都没写：\n  " + string.Join("\n  ", bad.Take(30)));
    return L; }

  static bool Plain(Ass x) { return x.EntityData.EntityID == 0 && x.EntityData.EntityGroupIDs.All(g => (long)g <= 0) && x.AssetSfxParamRelativeID == -1 && x.PartName4 == x.Name && x.PartName5 == x.Name && x.PartName6 == x.Name; }

  // An original example of each model gives its entry in the model list and the number of its own effect (a flame, for instance)
  static Dictionary<string, KeyValuePair<Mod, short>> Examples(List<Line> L, Dictionary<string, MSB_NR> open) {
    var want = new HashSet<string>(L.Select(x => x.Model).Where(m => File.Exists(Geom(G, m)))); var got = new Dictionary<string, KeyValuePair<Mod, short>>();
    Action<MSB_NR> look = m => { foreach (var x in m.Parts.Assets) if (want.Contains(x.ModelName) && !got.ContainsKey(x.ModelName) && x.EntityData.EntityID == 0) { var e = m.Models.Assets.FirstOrDefault(q => q.Name == x.ModelName); if (e != null) got[x.ModelName] = new KeyValuePair<Mod, short>(e, x.AssetSfxParamRelativeID); } };
    foreach (var m in open.Values) look(m);
    var near = open.Keys.Select(k => k.Substring(0, 6)).ToArray();
    if (want.Any(w => !got.ContainsKey(w))) {
      Console.WriteLine("  在别的地图里找 " + string.Join(" ", want.Where(w => !got.ContainsKey(w))) + " 的例子，可能要等一会儿");
      foreach (var f in Directory.GetFiles(Path.Combine(G, "map", "mapstudio"), "*.msb.dcx").OrderBy(f => near.Any(k => Path.GetFileName(f).StartsWith(k)) ? 0 : 1).ThenBy(f => f)) { if (want.All(w => got.ContainsKey(w))) break; MSB_NR b = null; try { b = MSB_NR.Read(f); } catch (Exception) { } if (b != null) look(b); } }
    foreach (var m in L.Select(x => x.Model).Distinct().Where(m => !got.ContainsKey(m)).ToList()) {
      var any = open.Values.SelectMany(q => q.Models.Assets).First(); var e = (Mod)any.DeepCopy();
      foreach (var pn in new[] { "SibPath", "SourcePath" }) { var pi = e.GetType().GetProperty(pn); var s = pi == null ? null : pi.GetValue(e, null) as string; if (s != null) pi.SetValue(e, s.Replace(any.Name, m).Replace(any.Name.ToLowerInvariant(), m.ToLowerInvariant()).Replace(any.Name.Substring(0, 6), m.Substring(0, 6)).Replace(any.Name.Substring(0, 6).ToLowerInvariant(), m.Substring(0, 6).ToLowerInvariant()), null); }
      e.Name = m; got[m] = new KeyValuePair<Mod, short>(e, -1); Console.WriteLine("  " + m + (want.Contains(m) ? " 在原版地图里没有例子，按没有特效的摆" : " 是你自己做的")); }
    return got; }

  static void Put(string table) {
    var L = ReadTable(table); var old = File.Exists(Diary) ? File.ReadAllLines(Diary, Encoding.UTF8).Select(l => l.Split('\t')).Where(c => c.Length == 2).ToList() : new List<string[]>();
    if (L.Count == 0 && old.Count == 0) throw new Exception("表是空的，以前也没有摆过东西");
    var maps = L.SelectMany(x => x.Maps).Concat(old.Select(c => c[0])).Distinct().OrderBy(m => m).ToList();
    var open = new Dictionary<string, MSB_NR>(); var zip = new Dictionary<string, DCX.Type>(); var gone = new Dictionary<string, int>(); var done = new Dictionary<string, int>(); var diary = new List<string>();
    foreach (var m in maps) { DCX.Type t; var b = Load(m, out t); var mine = new HashSet<string>(old.Where(c => c[0] == m).Select(c => c[1])); gone[m] = b.Parts.Assets.RemoveAll(x => mine.Contains(x.Name)); open[m] = b; zip[m] = t; }
    var ex = L.Count == 0 ? null : Examples(L, open);
    foreach (var m in maps) {
      var b = open[m]; var todo = L.Where(x => x.Maps.Contains(m)).ToList(); done[m] = todo.Count; if (todo.Count == 0) continue;
      var names = new HashSet<string>(b.Parts.GetEntries().Select(p => p.Name)); var num = new Dictionary<string, int>();
      var tpl = b.Parts.Assets.FirstOrDefault(Plain); if (tpl == null) throw new Exception(m + " 里没有可以照抄的普通物件，这张地图用不了这个程序");
      foreach (var x in todo) {
        if (!num.ContainsKey(x.Model)) num[x.Model] = First;
        while (names.Contains(x.Model + "_" + num[x.Model])) num[x.Model]++;
        var n = (Ass)tpl.DeepCopy(); n.ModelName = x.Model; n.InstanceID = num[x.Model]; n.Name = x.Model + "_" + num[x.Model]; names.Add(n.Name); n.PartName4 = n.PartName5 = n.PartName6 = n.Name;
        n.Position = x.P; n.Rotation = new Vector3(0, x.Turn, 0); n.Scale = new Vector3(x.Size); n.AssetSfxParamRelativeID = ex[x.Model].Value;
        if (!b.Models.Assets.Any(q => q.Name == x.Model)) b.Models.Assets.Add((Mod)ex[x.Model].Key.DeepCopy());
        b.Parts.Assets.Add(n); diary.Add(m + "\t" + n.Name);
        if (m.StartsWith("m60") && m.EndsWith("0") && (Math.Abs(x.P.X) > 128 || Math.Abs(x.P.Z) > 128)) Console.WriteLine("  提醒：第 " + x.No + " 行超出了这一格（X 和 Z 在 -128 到 128 之间），离远了可能看不见"); } }
    // everything is ready in memory: now write beside the old files, read back, and only then replace
    foreach (var m in maps) { var o = Path.Combine(Pj, Rel(m)); Directory.CreateDirectory(Path.GetDirectoryName(o)); open[m].Write(o + ".new", zip[m]); var r = MSB_NR.Read(o + ".new"); if (r.Parts.Assets.Count != open[m].Parts.Assets.Count) throw new Exception(m + " 写完读回来不一样，没有替换原来的"); }
    foreach (var m in maps) { var o = Path.Combine(Pj, Rel(m)); File.Delete(o); File.Move(o + ".new", o); Console.WriteLine("  " + m + "：拿掉上次的 " + gone[m] + " 件，这次摆了 " + done[m] + " 件，这张地图一共 " + open[m].Parts.Assets.Count + " 件"); }
    Directory.CreateDirectory(Path.GetDirectoryName(Diary)); File.WriteAllLines(Diary, diary, new UTF8Encoding(false));
    Console.WriteLine("做好了。表里 " + L.Count + " 行都摆好了"); }

  static void Listing(string map, string o) {
    DCX.Type t; var b = Load(map, out t); Func<float, string, string> f = (v, k) => v.ToString(k, CultureInfo.InvariantCulture);
    var q = b.Parts.Assets.GroupBy(x => x.ModelName).OrderByDescending(g => g.Count()).ThenBy(g => g.Key).Select(g => { var x = g.First(); return string.Join("\t", new[] { map, x.ModelName, f(x.Position.X, "0.00"), f(x.Position.Y, "0.00"), f(x.Position.Z, "0.00"), f(x.Rotation.Y, "0.#"), f(x.Scale.X, "0.##"), g.Count().ToString() }); }).ToList();
    File.WriteAllLines(o, q, new UTF8Encoding(false)); Console.WriteLine("  " + map + " 用了 " + q.Count + " 种物件，一共 " + b.Parts.Assets.Count + " 件"); }

  static int Main(string[] a) {
    try { G = a[1]; Pj = a[2]; if (a[0] == "put") Put(a[3]); else Listing(a[3].ToLowerInvariant(), a[4]); return 0; }
    catch (Exception e) { Console.Error.WriteLine("出错：" + e.Message); if (e.GetType() != typeof(Exception)) Console.Error.WriteLine(e.StackTrace); return 1; } } }
