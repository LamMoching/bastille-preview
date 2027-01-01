using System; using System.IO; using System.Linq; using System.Numerics; using System.Text; using System.Collections.Generic; using SoulsFormats; using Havok; using Havok.Files; using Havok.hk2018;
// Mover：把《黑暗之魂2》的一块墙或者一整张地图，搬进《黑夜君临》西南角那一格（m60_42_36）。
// 所有东西都从读者自己的两份游戏里现算，写进读者自己的项目文件夹。游戏文件夹只读。
//
//   Mover list  <魂2> <地图>                                   列出这张地图有哪些块，多大
//   Mover wall  <黑夜君临> <魂2> <项目> <地图> <块名> <层> x y z 转角 大小 双面
//   Mover city  <黑夜君临> <魂2> <项目> <地图> <不要的块,逗号分开> <层> x y z 转角 大小 双面 中心x,y,z
//
// 步骤：1 读魂2的布局和模型  2 拼起来、按材质分组、切成大块  3 转贴图，写 keys.tsv
//       4 写模型  5 写碰撞  6 写布局  7（只有整图移植）写远处看到的那一份

// ---------- 贴图：魂2 的 DXT 贴图换成黑夜君临地形用的三张一组 ----------
static class Dxt {
  static void Rgb(ushort c, int[] o) { o[0] = (c >> 11) * 255 / 31; o[1] = ((c >> 5) & 63) * 255 / 63; o[2] = (c & 31) * 255 / 31; }
  static ushort To565(int[] c) { return (ushort)(((c[0] * 31 + 127) / 255 << 11) | ((c[1] * 63 + 127) / 255 << 5) | ((c[2] * 31 + 127) / 255)); }
  static int[][] Palette(ushort c0, ushort c1, bool four) { var a = new int[3]; var b = new int[3]; Rgb(c0, a); Rgb(c1, b); var p = new[] { a, b, new int[3], new int[3] };
    for (int k = 0; k < 3; k++) { p[2][k] = four ? (2 * a[k] + b[k]) / 3 : (a[k] + b[k]) / 2; p[3][k] = four ? (a[k] + 2 * b[k]) / 3 : 0; } return p; }
  // 一格 4x4 像素，读成 r g b a
  static int[][] Decode(byte[] s, int o, string fmt) { var px = new int[16][]; int co = fmt == "DXT1" ? o : o + 8; ushort c0 = BitConverter.ToUInt16(s, co), c1 = BitConverter.ToUInt16(s, co + 2);
    var p = Palette(c0, c1, fmt != "DXT1" || c0 > c1); uint bits = BitConverter.ToUInt32(s, co + 4); for (int i = 0; i < 16; i++) { var c = p[(bits >> (2 * i)) & 3]; px[i] = new[] { c[0], c[1], c[2], 255 }; }
    if (fmt == "DXT3") for (int i = 0; i < 16; i++) px[i][3] = ((s[o + i / 2] >> (4 * (i % 2))) & 15) * 17;
    if (fmt == "DXT5") { int a0 = s[o], a1 = s[o + 1]; var al = new int[8]; al[0] = a0; al[1] = a1; if (a0 > a1) for (int i = 1; i < 7; i++) al[i + 1] = ((7 - i) * a0 + i * a1) / 7; else { for (int i = 1; i < 5; i++) al[i + 1] = ((5 - i) * a0 + i * a1) / 5; al[7] = 255; }
      ulong ab = 0; for (int i = 0; i < 6; i++) ab |= (ulong)s[o + 2 + i] << (8 * i); for (int i = 0; i < 16; i++) px[i][3] = al[(int)((ab >> (3 * i)) & 7)]; }
    return px; }
  static void Encode(int[][] px, byte[] d, int o) { var mn = new[] { 255, 255, 255 }; var mx = new int[3]; foreach (var q in px) for (int c = 0; c < 3; c++) { mn[c] = Math.Min(mn[c], q[c]); mx[c] = Math.Max(mx[c], q[c]); }
    ushort e0 = To565(mx), e1 = To565(mn); if (e0 < e1) { var t = e0; e0 = e1; e1 = t; } uint bits = 0;
    if (e0 != e1) { var p = Palette(e0, e1, true); for (int i = 0; i < 16; i++) { int best = 0, bd = int.MaxValue; for (int k = 0; k < 4; k++) { int r = px[i][0] - p[k][0], g = px[i][1] - p[k][1], b = px[i][2] - p[k][2], dd = r * r + g * g + b * b; if (dd < bd) { bd = dd; best = k; } } bits |= (uint)best << (2 * i); } }
    BitConverter.GetBytes(e0).CopyTo(d, o); BitConverter.GetBytes(e1).CopyTo(d, o + 2); BitConverter.GetBytes(bits).CopyTo(d, o + 4); }
  public static string Fmt(byte[] dds) { return Encoding.ASCII.GetString(dds, 84, 4); }
  // normal：魂2 的 DXT5 法线把 X 放在透明通道里，要挪回红色；蓝色在黑夜君临里不是法线，填一个固定值
  public static byte[] ToBc1(byte[] dds, bool normal) { string f = Fmt(dds); if (f != "DXT1" && f != "DXT3" && f != "DXT5") return null; if (f == "DXT1" && !normal) return dds;
    int bs = f == "DXT1" ? 8 : 16, h = BitConverter.ToInt32(dds, 12), w = BitConverter.ToInt32(dds, 16), mips = Math.Max(1, BitConverter.ToInt32(dds, 28)), n = 0; for (int m = 0, mw = w, mh = h; m < mips; m++) { n += Math.Max(1, (mw + 3) / 4) * Math.Max(1, (mh + 3) / 4); mw = Math.Max(1, mw / 2); mh = Math.Max(1, mh / 2); }
    if (128 + n * bs > dds.Length) return null; var o = new byte[128 + n * 8]; Array.Copy(dds, o, 128); BitConverter.GetBytes(0x31545844).CopyTo(o, 84); BitConverter.GetBytes(Math.Max(1, (w + 3) / 4) * Math.Max(1, (h + 3) / 4) * 8).CopyTo(o, 20);
    for (int b = 0; b < n; b++) { var px = Decode(dds, 128 + b * bs, f); if (normal) foreach (var q in px) { if (f == "DXT5") q[0] = q[3]; q[2] = 40; } Encode(px, o, 128 + b * 8); } return o; }
  // 去掉最大的几级，直到宽高都不超过 max
  public static byte[] Shrink(byte[] d, int max) { int h = BitConverter.ToInt32(d, 12), w = BitConverter.ToInt32(d, 16), mips = BitConverter.ToInt32(d, 28), skip = 0; while ((w > max || h > max) && mips > 1) { skip += Math.Max(1, (w + 3) / 4) * Math.Max(1, (h + 3) / 4) * 8; w = Math.Max(1, w / 2); h = Math.Max(1, h / 2); mips--; }
    if (skip == 0) return d; var o = new byte[d.Length - skip]; Array.Copy(d, 0, o, 0, 128); Array.Copy(d, 128 + skip, o, 128, d.Length - 128 - skip); BitConverter.GetBytes(h).CopyTo(o, 12); BitConverter.GetBytes(w).CopyTo(o, 16); BitConverter.GetBytes(Math.Max(1, (w + 3) / 4) * Math.Max(1, (h + 3) / 4) * 8).CopyTo(o, 20); BitConverter.GetBytes(mips).CopyTo(o, 28); return o; }
  // 颜色图要标成 sRGB
  public static byte[] Srgb(byte[] o) { var n = new byte[o.Length + 20]; Array.Copy(o, n, 128); Array.Copy(o, 128, n, 148, o.Length - 128); BitConverter.GetBytes(0x30315844).CopyTo(n, 84); BitConverter.GetBytes(72).CopyTo(n, 128); BitConverter.GetBytes(3).CopyTo(n, 132); BitConverter.GetBytes(1).CopyTo(n, 140); return n; }
  // 4x4 的纯色小图
  public static byte[] Solid(int fourcc, byte[] block) { var b = new byte[128 + block.Length]; var w = new BinaryWriter(new MemoryStream(b)); w.Write(0x20534444); w.Write(124); w.Write(0x81007); w.Write(4); w.Write(4); w.Write(block.Length); w.Write(0); w.Write(1); w.BaseStream.Position = 76; w.Write(32); w.Write(4); w.Write(fourcc); w.BaseStream.Position = 108; w.Write(0x1000); Array.Copy(block, 0, b, 128, block.Length); return b; }
  public static byte[] SolidRgb(int r, int g, int b) { var px = Enumerable.Range(0, 16).Select(i => new[] { r, g, b, 255 }).ToArray(); var d = new byte[8]; Encode(px, d, 0); return Solid(0x31545844, d); } }

class Key { public string Aet, Diffuse, Normal; public int Idx; }
class Bucket { public List<FLVER.Vertex> V = new List<FLVER.Vertex>(); public List<int> I = new List<int>(); }
class Chunk { public Vector3 Org; public string Name; public Dictionary<string, List<Bucket>> Meshes = new Dictionary<string, List<Bucket>>(); public List<Vector3[]> Col = new List<Vector3[]>(); public string Id; }
class Part { public string Name, Model; public Vector3 Pos, Rot, Scl; }

class Mover {
  const string Area = "m60_42_36_"; static string G, D, Pj, Map; static BXF4 mapB; static Dictionary<string, FLVER2> cache = new Dictionary<string, FLVER2>(StringComparer.OrdinalIgnoreCase);
  static Vector3 V3(float x) { return new Vector3(x); }
  static void Say(string s) { Console.WriteLine(s); }
  static BXF4 Bhd(string f) { return BXF4.Read(f, f.Substring(0, f.Length - 3) + "bdt"); }
  static string FileName(string n) { return Path.GetFileName(n.Replace('\\', '/')); }
  // 项目里已经有这个文件就接着改它，没有才从游戏里拿
  static string Src(string rel) { var p = Path.Combine(Pj, rel); return File.Exists(p) ? p : Path.Combine(G, rel); }
  static string Dst(string rel) { var p = Path.Combine(Pj, rel); Directory.CreateDirectory(Path.GetDirectoryName(p)); return p; }
  static byte[] Unpack(byte[] b) { return b.Length > 4 && b[0] == 'D' && b[1] == 'C' && b[2] == 'X' ? DCX.Decompress(b).ToArray() : b; }

  // ---------- 1 读魂2 ----------
  static void OpenMap() { if (mapB == null) mapB = Bhd(D + "\\model\\map\\" + Map + ".mapbhd"); }
  static FLVER2 Model(string name) { OpenMap(); FLVER2 f; if (cache.TryGetValue(name, out f)) return f; var e = mapB.Files.FirstOrDefault(x => FileName(x.Name).StartsWith(name + ".flv", StringComparison.OrdinalIgnoreCase)); f = e == null ? null : FLVER2.Read(Unpack(e.Bytes.ToArray())); cache[name] = f; return f; }
  static List<Part> Layout() { var f = D + "\\map\\" + Map + "\\" + Map + ".msb"; if (!File.Exists(f)) throw new Exception("找不到魂2 的布局文件 " + f); return MSB2.Read(f).Parts.MapPieces.Select(p => new Part { Name = p.Name, Model = p.ModelName, Pos = p.Position, Rot = p.Rotation * (float)(Math.PI / 180), Scl = p.Scale }).ToList(); }
  static Matrix4x4 Turn(Vector3 r) { return Matrix4x4.CreateRotationX(r.X) * Matrix4x4.CreateRotationZ(r.Z) * Matrix4x4.CreateRotationY(r.Y); }
  static string Tex(FLVER2.Material mt, string kind) { var t = mt.Textures.FirstOrDefault(x => x.ParamName.Contains(kind) && !x.ParamName.Contains("Detail")); return t == null || string.IsNullOrEmpty(t.Path) ? "" : Path.GetFileNameWithoutExtension(t.Path.Replace('\\', '/')); }
  // 水、草、布、半透明、贴花这些材质在黑夜君临里没有对应的做法，先不搬
  static bool Skip(string mtd) { var m = mtd.ToLowerInvariant(); return new[] { "_alp", "decal", "nolit", "skydome", "water", "grass", "cloth" }.Any(m.Contains) || m.StartsWith("c[") || m.StartsWith("w["); }

  // ---------- 2 拼起来、分组、切块 ----------
  static List<Chunk> Bake(List<Part> parts, Vector3 pivot, float scale, float cell, float minArea, Dictionary<string, Key> keys, bool both, bool newKeys, FLVER.Vertex template) {
    var chunks = new Dictionary<string, Chunk>(); int tris = 0, skipped = 0, missing = 0; var wl = new Dictionary<string, int>();
    foreach (var p in parts) { var fl = Model(p.Model); if (fl == null) { missing++; continue; } var R = Turn(p.Rot); var M = Matrix4x4.CreateScale(p.Scl) * R * Matrix4x4.CreateTranslation(p.Pos - pivot) * Matrix4x4.CreateScale(scale);
      foreach (var me in fl.Meshes) { var mt = fl.Materials[me.MaterialIndex]; string dif = Tex(mt, "Diffuse"); if (Skip(FileName(mt.MTD)) || dif == "" || me.FaceSets.Count == 0) { skipped++; continue; }
        string nrm = Tex(mt, "Bumpmap"); if (nrm.StartsWith("dummy", StringComparison.OrdinalIgnoreCase)) nrm = ""; Key k; var kn = dif + "|" + nrm;
        if (!keys.TryGetValue(kn, out k)) { if (!newKeys) { skipped++; continue; } int next = keys.Count == 0 ? 100 : keys.Values.Max(x => int.Parse(x.Aet.Substring(7))) + 1; if (next > 999) throw new Exception("贴图太多，编号用完了"); k = new Key { Aet = "AET912_" + next.ToString("000"), Diffuse = dif, Normal = nrm, Idx = keys.Count }; keys[kn] = k; }
        var tx = mt.Textures.FirstOrDefault(x => x.ParamName.Contains("Diffuse")); var tl = tx == null || tx.TilingScale.X == 0 ? Vector2.One : tx.TilingScale;
        var idx = me.FaceSets[0].Triangulate(me.Vertices.Count < 65535, false); var share = new Dictionary<string, int>(); Bucket last = null;
        for (int t = 0; t + 2 < idx.Count; t += 3) { var s = new[] { me.Vertices[idx[t]], me.Vertices[idx[t + 1]], me.Vertices[idx[t + 2]] }; var w = s.Select(v => Vector3.Transform(v.Position, M)).ToArray();
          var cr = Vector3.Cross(w[1] - w[0], w[2] - w[0]); float len = Math.Max((w[1] - w[0]).Length(), Math.Max((w[2] - w[0]).Length(), (w[2] - w[1]).Length())); if (len < 1e-5f || cr.Length() / len < .0005f) continue; if (cr.Length() * .5f < minArea) continue; /* 没有面积的三角形会把人顶起来 */
          var c = (w[0] + w[1] + w[2]) / 3; int cx = cell <= 0 ? 0 : (int)Math.Round(c.X / cell), cz = cell <= 0 ? 0 : (int)Math.Round(c.Z / cell), g = k.Idx / 8; var ck = cx + "_" + cz + "_" + g; Chunk ch; if (!chunks.TryGetValue(ck, out ch)) chunks[ck] = ch = new Chunk { Name = ck, Org = new Vector3(cx * cell, 0, cz * cell) };
          List<Bucket> bl; if (!ch.Meshes.TryGetValue(k.Aet, out bl)) ch.Meshes[k.Aet] = bl = new List<Bucket> { new Bucket() }; var b = bl[bl.Count - 1]; if (b.V.Count > (both ? 32000 : 64000)) bl.Add(b = new Bucket()); if (b != last) { share.Clear(); last = b; }
          var uv = s.Select(v => v.UVs.Count > 0 ? new Vector2(v.UVs[0].X * tl.X, v.UVs[0].Y * tl.Y) : Vector2.Zero).ToArray(); bool moved = false; if (uv.Any(u => Math.Abs(u.X) > 15 || Math.Abs(u.Y) > 15)) { var sh = new Vector2((float)Math.Floor(uv.Min(u => u.X)), (float)Math.Floor(uv.Min(u => u.Y))); for (int i = 0; i < 3; i++) uv[i] -= sh; moved = true; }
          for (int i = 0; i < 3; i++) { int got; var sk = ck + ":" + idx[t + i]; if (!moved && share.TryGetValue(sk, out got)) { b.I.Add(got); continue; }
            var v = new FLVER.Vertex(template); v.Position = w[i] - ch.Org; v.Normal = Vector3.Normalize(Vector3.TransformNormal(s[i].Normal, R)); v.NormalW = template.NormalW; var st = s[i].Tangents.Count > 0 ? s[i].Tangents[0] : new Vector4(1, 0, 0, 1); var tt = Vector3.TransformNormal(new Vector3(st.X, st.Y, st.Z), R); if (tt.LengthSquared() > 1e-8) tt = Vector3.Normalize(tt);
            v.Tangents = new List<Vector4> { new Vector4(tt, st.W == 0 ? 1 : st.W) }; v.UVs = new List<Vector3> { new Vector3(uv[i], 0) }; v.Colors = new List<FLVER.VertexColor>(template.Colors); if (!moved) share[sk] = b.V.Count; b.I.Add(b.V.Count); b.V.Add(v); }
          // 碰撞：三角形的绕向要和画面朝向一致，不然人会从地板掉下去
          var dn = Vector3.TransformNormal(s[0].Normal + s[1].Normal + s[2].Normal, R); ch.Col.Add(Vector3.Dot(cr, dn) < 0 ? new[] { w[0] - ch.Org, w[2] - ch.Org, w[1] - ch.Org } : w.Select(q => q - ch.Org).ToArray()); tris++; } } }
    Say("  拼好 " + parts.Count + " 块，" + tris + " 个三角形，切成 " + chunks.Count + " 大块；没搬的材质 " + skipped + " 处" + (missing > 0 ? "，找不到模型的 " + missing + " 块" : "")); if (chunks.Count == 0) throw new Exception("没有能搬的三角形"); return chunks.Values.OrderBy(x => x.Name, StringComparer.Ordinal).ToList(); }

  // ---------- 3 贴图和 keys.tsv ----------
  static string KeysFile { get { return Path.Combine(Pj, "_搬运记录", "keys.tsv"); } }
  static Dictionary<string, Key> LoadKeys() { var r = new Dictionary<string, Key>(); if (File.Exists(KeysFile)) foreach (var l in File.ReadAllLines(KeysFile).Where(x => x.Trim() != "")) { var c = l.Split('\t'); r[c[1] + "|" + c[2]] = new Key { Aet = c[0], Diffuse = c[1], Normal = c[2], Idx = r.Count }; } return r; }
  static void Textures(Dictionary<string, Key> keys) { Directory.CreateDirectory(Path.GetDirectoryName(KeysFile)); File.WriteAllLines(KeysFile, keys.Values.Select(k => k.Aet + "\t" + k.Diffuse + "\t" + k.Normal));
    var tb = Bhd(D + "\\model\\map\\t" + Map.Substring(1) + ".tpfbhd"); var by = new Dictionary<string, BinderFile>(StringComparer.OrdinalIgnoreCase); foreach (var f in tb.Files) by[FileName(f.Name).Split('.')[0]] = f;
    Func<string, byte[]> load = n => { BinderFile f; if (n == "" || !by.TryGetValue(n, out f)) return null; var t = TPF.Read(Unpack(f.Bytes.ToArray())); return t.Textures.Count == 0 ? null : t.Textures[0].Bytes.ToArray(); };
    var shell = Directory.GetFiles(G + "\\asset\\aet", "*_l.tpf.dcx", SearchOption.AllDirectories).First(); int made = 0, grey = 0;
    foreach (var k in keys.Values) { var big = Path.Combine("asset\\aet\\aet912", k.Aet.ToLowerInvariant() + ".tpf.dcx"); if (File.Exists(Path.Combine(Pj, big))) continue; if (File.Exists(Path.Combine(G, big))) throw new Exception("游戏自己已经有 " + big + "，编号撞了");
      var d = load(k.Diffuse); var a = d == null ? null : Dxt.ToBc1(d, false); if (a == null) { grey++; Say("  颜色图转不了，先用灰色：" + k.Diffuse); a = Dxt.SolidRgb(128, 128, 128); } var nd = load(k.Normal); var n = (nd == null ? null : Dxt.ToBc1(nd, true)) ?? Dxt.SolidRgb(128, 128, 40); var m = Dxt.Solid(0x31495441, new byte[8]);
      foreach (var sfx in new[] { "", "_l" }) { int lim = sfx == "" ? 2048 : 256; /* 不带 _l 的是近看用的大图 */ var t = TPF.Read(shell); t.Textures.Clear(); t.Textures.Add(new TPF.Texture(k.Aet + "_a" + sfx, 0, 0, Dxt.Srgb(Dxt.Shrink(a, lim)), TPF.TPFPlatform.PC)); t.Textures.Add(new TPF.Texture(k.Aet + "_m" + sfx, 103, 0, m, TPF.TPFPlatform.PC)); t.Textures.Add(new TPF.Texture(k.Aet + "_n" + sfx, 108, 0, Dxt.Shrink(n, lim), TPF.TPFPlatform.PC)); foreach (var q in t.Textures) q.Mipmaps = (byte)Math.Max(1, BitConverter.ToInt32(q.Bytes.ToArray(), 28)); t.Write(Dst(big.Replace(".tpf", sfx + ".tpf")), DCX.Type.DCX_KRAK); } made++; }
    Say("  贴图 " + keys.Count + " 组，这次新做 " + made + " 组" + (grey > 0 ? "，其中 " + grey + " 组用了灰色" : "")); }

  // ---------- 4 模型 ----------
  static byte[] donorRaw; static FLVER2 Donor() { if (donorRaw == null) donorRaw = BND4.Read(G + "\\map\\m60\\m60_00_00_99\\m60_00_00_99_911313.mapbnd.dcx").Files.First(f => f.Name.EndsWith(".flver")).Bytes.ToArray(); return FLVER2.Read(donorRaw); }
  // 顶点缓冲的槽位编号写出来会变成 0 1 2 3 4，游戏要的是原版那几个数，按样板改回去
  static int Vb(byte[] b) { Func<int, int> I = o => BitConverter.ToInt32(b, o); return 0x80 + I(0x14) * 0x40 + I(0x18) * 0x20 + I(0x1C) * 0x80 + I(0x20) * 0x30 + I(0x50) * 0x20; }
  static void Slots(byte[] b) { var map = new Dictionary<int, int>(); int o = Vb(donorRaw); for (int i = 0; i < BitConverter.ToInt32(donorRaw, 0x24); i++) { int lay = BitConverter.ToInt32(donorRaw, o + i * 32 + 4); if (!map.ContainsKey(lay)) map[lay] = BitConverter.ToInt32(donorRaw, o + i * 32); }
    o = Vb(b); for (int i = 0; i < BitConverter.ToInt32(b, 0x24); i++) { int lay = BitConverter.ToInt32(b, o + i * 32 + 4); if (map.ContainsKey(lay)) BitConverter.GetBytes(map[lay]).CopyTo(b, o + i * 32); }
    int mo = 0x80 + BitConverter.ToInt32(b, 0x14) * 0x40 + BitConverter.ToInt32(b, 0x18) * 0x20 + BitConverter.ToInt32(b, 0x1C) * 0x80; for (int i = 0; i < BitConverter.ToInt32(b, 0x20); i++) if (BitConverter.ToInt32(b, mo + i * 0x30 + 0x14) == 0) BitConverter.GetBytes(0).CopyTo(b, mo + i * 0x30 + 0x1C); }
  static byte[] Flver(Chunk ch, string name, bool both) { var fl = Donor(); var m0 = fl.Meshes[0]; var t0 = fl.Materials[0]; var fs = m0.FaceSets[0]; var node = fl.Nodes[0]; while (fl.BufferLayouts.Count > 5) fl.BufferLayouts.RemoveAt(fl.BufferLayouts.Count - 1); fl.Meshes.Clear(); fl.Materials.Clear(); fl.Nodes.Clear(); fl.Nodes.Add(node); var lo = V3(float.MaxValue); var hi = V3(float.MinValue);
    foreach (var kv in ch.Meshes.OrderBy(x => x.Key, StringComparer.Ordinal)) { int mi = fl.Materials.Count; var mat = new FLVER2.Material(kv.Key, t0.MTD, 0); mat.Index = mi; mat.GXIndex = t0.GXIndex; /* 每个材质要有自己的序号，不然贴图会乱跳 */ foreach (var t in t0.Textures) { var path = t.Path; foreach (var z in new[] { "Albedo_a", "Metallic_m", "Normal_n" }) if (t.ParamName.Contains(z.Split('_')[0] + "Map")) path = kv.Key + "_" + z.Split('_')[1] + ".tif"; mat.Textures.Add(new FLVER2.Texture(t.ParamName, path, Vector2.One, t.TilingTypeU, t.TilingTypeV, t.Unk14, t.Unk18, t.Unk1C)); } fl.Materials.Add(mat);
      foreach (var b in kv.Value) { var V = new List<FLVER.Vertex>(b.V); var I = new List<int>(b.I); if (both) { int n = V.Count, c = I.Count; for (int q = 0; q < n; q++) { var v = new FLVER.Vertex(V[q]); v.Normal = -V[q].Normal; v.Tangents = new List<Vector4> { -V[q].Tangents[0] }; V.Add(v); } for (int q = 0; q < c; q += 3) { I.Add(I[q] + n); I.Add(I[q + 2] + n); I.Add(I[q + 1] + n); } }
        var m = new FLVER2.Mesh(); m.MaterialIndex = mi; m.NodeIndex = 0; m.Dynamic = m0.Dynamic; m.UseBoneWeights = m0.UseBoneWeights; m.BoneIndices = new List<int>(); m.VertexBuffers = m0.VertexBuffers.Select(x => new FLVER2.VertexBuffer(x.LayoutIndex)).ToList(); m.FaceSets = new List<FLVER2.FaceSet> { new FLVER2.FaceSet(fs.Flags, false, fs.CullBackfaces, fs.Unk06, I) }; m.Vertices = V;
        var mn = V.Select(v => v.Position).Aggregate(Vector3.Min); var mx = V.Select(v => v.Position).Aggregate(Vector3.Max); m.BoundingBox = new FLVER2.Mesh.BoundingBoxes { Min = (mx - mn) * .5f, Max = Vector3.Zero, Unk = (mx + mn) * .5f }; /* 游戏要的是 半尺寸、0、中心，写错了模型几乎不显示 */ lo = Vector3.Min(lo, mn); hi = Vector3.Max(hi, mx); fl.Meshes.Add(m); } }
    node.Name = name; node.BoundingBoxMin = lo; node.BoundingBoxMax = hi; fl.Header.BoundingBoxMin = lo; fl.Header.BoundingBoxMax = hi; var raw = fl.Write(DCX.Type.None); Slots(raw); return raw; }
  static void WriteModel(Chunk ch, string tile, string id, bool both, string shellRel, string shellName) { var b = BND4.Read(G + "\\" + shellRel); b.Files.RemoveAll(f => !f.Name.EndsWith(".flver")); var nm = tile + "_" + id; var e = b.Files.Single(); e.Name = e.Name.Replace(shellName, nm).Replace(shellName.Substring(0, 12), tile); e.Bytes = Flver(ch, nm, both); b.Write(Dst("map\\m60\\" + tile + "\\" + nm + ".mapbnd.dcx"), DCX.Type.DCX_KRAK); }

  // ---------- 5 碰撞 ----------
  static List<List<Vector3[]>> Split(List<Vector3[]> f, int max) { if (f.Count <= max) return new List<List<Vector3[]>> { f }; Func<Vector3[], Vector3> c = t => t[0] + t[1] + t[2]; bool x = f.Max(t => c(t).X) - f.Min(t => c(t).X) >= f.Max(t => c(t).Z) - f.Min(t => c(t).Z); var o = f.OrderBy(t => x ? c(t).X : c(t).Z).ToList(); int h = o.Count / 2; return Split(o.Take(h).ToList(), max).Concat(Split(o.Skip(h).ToList(), max)).ToList(); }
  static void Collision(string layer, List<KeyValuePair<string, List<Vector3[]>>> pieces) { foreach (var k in new[] { "h", "l" }) { /* h 和 l 两套都要：人走路用的是 l */ var arc = k + Area.Substring(1) + layer; var rel = "map\\m60\\" + Area + layer + "\\" + arc + ".hkxbhd"; var b = Bhd(Src(rel)); var comp = HavokFile.ReadCompendium(Unpack(b.Files.First(f => f.Name.Contains("compendium")).Bytes.ToArray()), HavokProfile.NR); var tf = b.Files.First(f => f.Name.EndsWith(arc + "_423650.hkx.dcx")); DCX.Type dt; var traw = DCX.Decompress(tf.Bytes.ToArray(), out dt).ToArray();
      foreach (var p in pieces) { var doc = HavokFile.Read(traw, HavokProfile.NR, comp); var body = doc.ObjectsOf<hknpPhysicsSystemData>().First().m_bodyCinfos[0]; var v = p.Value.SelectMany(t => t).ToList(); var shape = Havok.hk2018.Builders.CollisionShapeBuilder.BuildCompressedMeshShape(v, Enumerable.Range(0, v.Count).ToList(), Enumerable.Repeat(3u, v.Count / 3).ToList(), 3u, 0f);
        shape.m_pParam.m_vertexDataStride = 0; foreach (var q in shape.m_pParam.m_primitiveDataArray) q.m_vertexData.Clear(); /* 原版没有这份数据，留着会闪退 */ body.m_shape = shape; body.m_name = k + p.Key; body.m_position = new Vector4(0, 0, 0, 1);
        b.Files.Add(new BinderFile(tf.Flags, 0, tf.Name.Replace("_423650.", "_" + p.Key + "."), DCX.Compress(HavokFile.Write(doc), dt).ToArray()) { CompressionType = tf.CompressionType }); }
      b.Files = b.Files.OrderBy(f => f.Name, StringComparer.Ordinal).ToList(); for (int i = 0; i < b.Files.Count; i++) b.Files[i].ID = i; /* 要按名字排好、编号连续 */ var o = Dst(rel); b.Write(o + ".new", o + ".newdt"); foreach (var z in new[] { new[] { ".new", o }, new[] { ".newdt", o.Substring(0, o.Length - 3) + "bdt" } }) { File.Delete(z[1]); File.Move(o + z[0], z[1]); } } }

  // ---------- 6 布局 ----------
  class Put { public string Id; public Vector3 Pos; public bool OnlyCol; }
  static void Place(string tile, string mpDonor, string colDonor, List<Put> puts, float rotY) { var rel = "map\\mapstudio\\" + tile + ".msb.dcx"; var m = MSB_NR.Read(Src(rel)); var mm = m.Models.MapPieces.First(x => x.Name == mpDonor); var mp = m.Parts.MapPieces.First(x => x.ModelName == mpDonor); var r = new Vector3(0, rotY, 0);
    foreach (var p in puts) { if (!p.OnlyCol) { var a = (MSB_NR.Model.MapPiece)mm.DeepCopy(); a.Name = "m" + p.Id; a.SibPath = a.SibPath.Replace(mpDonor.Substring(1), p.Id); m.Models.MapPieces.Add(a); var q = (MSB_NR.Part.MapPiece)mp.DeepCopy(); q.Name = "m" + p.Id + "_0000"; q.ModelName = a.Name; q.Position = p.Pos; q.Rotation = r; m.Parts.MapPieces.Add(q); }
      if (colDonor != null) { var cm = (MSB_NR.Model.Collision)m.Models.Collisions.First(x => x.Name == colDonor).DeepCopy(); cm.Name = "h" + p.Id; cm.SibPath = cm.SibPath.Replace(colDonor.Substring(1), p.Id); m.Models.Collisions.Add(cm); var c = (MSB_NR.Part.Collision)m.Parts.Collisions.First(x => x.ModelName == colDonor).DeepCopy(); c.Name = "h" + p.Id + "_0000"; c.ModelName = cm.Name; c.Position = p.Pos; c.Rotation = r; m.Parts.Collisions.Add(c); } }
    var o = Dst(rel); m.Write(o + ".new", DCX.Type.DCX_KRAK); MSB_NR.Read(o + ".new"); File.Delete(o); File.Move(o + ".new", o); }
  static Queue<string> FreeIds(string[] layers) { var used = new HashSet<string>(); foreach (var l in layers) { var m = MSB_NR.Read(Src("map\\mapstudio\\" + Area + l + ".msb.dcx")); foreach (var x in m.Models.MapPieces) used.Add(x.Name.Substring(1)); foreach (var x in m.Models.Collisions) used.Add(x.Name.Substring(1)); foreach (var root in new[] { G, Pj }) { var d = root + "\\map\\m60\\" + Area + l; if (Directory.Exists(d)) foreach (var f in Directory.GetFiles(d, "*.mapbnd.dcx")) used.Add(Path.GetFileName(f).Split('.')[0].Split('_').Last()); } }
    return new Queue<string>(Enumerable.Range(11, 89).Where(i => i < 50 || i > 55).Select(i => "4236" + i).Where(i => !used.Contains(i))); }

  static int Main(string[] a) { System.Globalization.CultureInfo.CurrentCulture = System.Globalization.CultureInfo.InvariantCulture; try { return Go(a); } catch (Exception e) { Console.Error.WriteLine("出错：" + e.Message); if (e.GetType() != typeof(Exception)) Console.Error.WriteLine(e.StackTrace); return 1; } }
  static int Go(string[] a) {
    if (a[0] == "list") { D = a[1]; Map = a[2]; var ps = Layout(); var nl = new List<string>(); OpenMap(); var use = ps.ToLookup(p => p.Model); foreach (var key in mapB.Files.Select(x => FileName(x.Name)).Where(x => x.IndexOf(".flv", StringComparison.OrdinalIgnoreCase) > 0).Select(x => x.Split('.')[0].ToLowerInvariant()).Concat(use.Select(x => x.Key)).Distinct().OrderBy(x => x, StringComparer.Ordinal)) { var g = use[key].ToList(); var f = Model(key); if (f == null) continue; var v = f.Meshes.Where(m => !Skip(FileName(f.Materials[m.MaterialIndex].MTD)) && Tex(f.Materials[m.MaterialIndex], "Diffuse") != "").SelectMany(m => m.Vertices).Select(x => x.Position).ToList(); if (v.Count == 0) continue; var s = v.Aggregate(Vector3.Max) - v.Aggregate(Vector3.Min); var p = g.Count > 0 ? g[0].Pos : Vector3.Zero; nl.Add(key + "\t" + (g.Count > 0 ? "用了 " + g.Count + " 次" : "没有用上") + "\t宽 " + s.X.ToString("0.0") + "  高 " + s.Y.ToString("0.0") + "  深 " + s.Z.ToString("0.0") + " 米" + (g.Count > 0 ? "\t第一处在 " + p.X.ToString("0") + " " + p.Y.ToString("0") + " " + p.Z.ToString("0") : "")); } nl.ForEach(Say); return 0; }
    bool city = a[0] == "city"; G = a[1]; D = a[2]; Pj = a[3]; Map = a[4]; var layers = a[6].Split(','); var at = new Vector3(float.Parse(a[7]), float.Parse(a[8]), float.Parse(a[9])); float ry = float.Parse(a[10]), scale = float.Parse(a[11]); bool both = a[12] == "1"; List<Part> parts; Vector3 pivot;
    if (Path.GetFullPath(Pj + "\\").StartsWith(Path.GetFullPath(G + "\\"), StringComparison.OrdinalIgnoreCase)) throw new Exception("项目文件夹不能在游戏文件夹里");
    foreach (var l in layers) if (!File.Exists(Src("map\\mapstudio\\" + Area + l + ".msb.dcx"))) throw new Exception("没有这一层：" + l);
    if (city) foreach (var l in layers) foreach (var x in new[] { "m60_21_18_" + l.Substring(0, 1) + "1", "m60_10_09_" + l.Substring(0, 1) + "2" }) { var q = Src("map\\mapstudio\\" + x + ".msb.dcx"); if (File.Exists(q) && MSB_NR.Read(q).Models.MapPieces.Any(y => y.Name == "m24423660")) throw new Exception("这个项目里已经放过一座城了。想重来，换一个空的项目文件夹"); }
    Say("第 1 步 读魂2");
    if (city) { var no = a[5].Split(','); parts = Layout().Where(p => !no.Contains(p.Model)).ToList(); var c = a[13].Split(',').Select(float.Parse).ToArray(); pivot = new Vector3(c[0], c[1], c[2]); }
    else { var f = Model(a[5]); if (f == null) throw new Exception("魂2 的 " + Map + " 里没有这块：" + a[5]); parts = new List<Part> { new Part { Name = a[5], Model = a[5], Scl = Vector3.One } }; var v = f.Meshes.SelectMany(m => m.Vertices).Select(x => x.Position).ToList(); var lo = v.Aggregate(Vector3.Min); var hi = v.Aggregate(Vector3.Max); pivot = new Vector3((lo.X + hi.X) / 2, lo.Y, (lo.Z + hi.Z) / 2); }
    Say("第 2 步 拼起来、分组、切块"); var template = Donor().Meshes[0].Vertices[0]; var keys = LoadKeys(); var chunks = Bake(parts, pivot, scale, city ? 384 : 0, 0, keys, both, true, template);
    List<Chunk> far = null; if (city) { Say("  远处看到的那一份：去掉小于 1 平方米的三角形"); far = Bake(parts, pivot, scale, 512, 1, keys, both, false, template); if (far.Count > 39) throw new Exception("远处那份切出 " + far.Count + " 块，最多 39 块"); }
    Say("第 3 步 贴图，记录写在 " + KeysFile); Textures(keys);
    var ids = FreeIds(layers); var pieces = new List<KeyValuePair<string, List<Vector3[]>>>(); var puts = new List<Put>(); double r = ry * Math.PI / 180; Func<Vector3, Vector3> W = o => new Vector3((float)(o.X * Math.Cos(r) + o.Z * Math.Sin(r)), o.Y, (float)(-o.X * Math.Sin(r) + o.Z * Math.Cos(r))) + at;
    foreach (var ch in chunks) { bool first = true; foreach (var p in Split(ch.Col, 40000)) { if (ids.Count == 0) throw new Exception("编号用完了，这一格放不下这么多块"); var id = ids.Dequeue(); if (first) ch.Id = id; pieces.Add(new KeyValuePair<string, List<Vector3[]>>(id, p)); puts.Add(new Put { Id = id, Pos = W(ch.Org), OnlyCol = !first }); first = false; } }
    foreach (var l in layers) { Say("第 4 步 模型 " + Area + l); foreach (var ch in chunks) WriteModel(ch, Area + l, ch.Id, both, "map\\m60\\m60_42_36_00\\m60_42_36_00_423603.mapbnd.dcx", "m60_42_36_00_423603"); Say("第 5 步 碰撞 " + pieces.Count + " 块"); Collision(l, pieces); Say("第 6 步 布局"); Place(Area + l, "m423603", "h423690", puts, ry); }
    if (city) { Say("第 7 步 远处看到的那一份"); int n = 60; foreach (var ch in far) ch.Id = "244236" + n++;
      foreach (var l in layers) foreach (var z in new[] { new { T = "m60_21_18_", S = "1", X = -128f, Z = -128f }, new { T = "m60_10_09_", S = "2", X = 128f, Z = -384f } }) { var tile = z.T + l.Substring(0, 1) + z.S; var bas = z.T + "0" + z.S; var rel = "map\\mapstudio\\" + tile + ".msb.dcx"; if (!File.Exists(Src(rel))) { Say("  没有 " + tile + "，跳过"); continue; } foreach (var ch in far) WriteModel(ch, tile, ch.Id, both, "map\\m60\\" + bas + "\\" + bas + "_24423600.mapbnd.dcx", bas + "_24423600"); Place(tile, "m24423600", null, far.Select(ch => new Put { Id = ch.Id, Pos = W(ch.Org) + new Vector3(z.X, 0, z.Z) }).ToList(), ry); } }
    Say("做好了。新编号：" + string.Join(" ", pieces.Select(p => p.Key))); return 0; } }
