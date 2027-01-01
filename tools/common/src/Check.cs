using System; using System.IO; using System.Linq; using SoulsFormats; using Havok; using Havok.Files; using Havok.hk2018;
// Check <黑夜君临 Game> [魂2 Game or -] : reads real files with the reader's own Smithbox libraries. Changes nothing.
class Check {
  static int bad = 0;
  static void Try(string what, Action act) { try { act(); Console.WriteLine("  好    " + what); } catch (Exception e) { bad++; Console.WriteLine("  不行  " + what + "：" + e.GetType().Name + " " + e.Message.Split('\n')[0].Trim()); } }
  static int Main(string[] a) { var G = a[0];
    Try("读写黑夜君临的地图布局", () => { var f = G + "\\map\\mapstudio\\m60_42_36_00.msb.dcx"; var raw = DCX.Decompress(f).ToArray(); if (!MSB_NR.Read(f).Write(DCX.Type.None).SequenceEqual(raw)) throw new Exception("写回去和原来不一样"); });
    Try("打开黑夜君临的数值表", () => { if (SFUtil.DecryptNightreignRegulation(G + "\\regulation.bin").Files.Count < 100) throw new Exception("表太少"); });
    Try("读黑夜君临的模型", () => { var f = Directory.GetFiles(G + "\\map\\m60\\m60_42_36_00", "*.mapbnd.dcx").First(); var b = BND4.Read(f); if (!b.Files.Any(x => x.Name.EndsWith(".flver"))) throw new Exception("里面没有模型"); FLVER2.Read(b.Files.First(x => x.Name.EndsWith(".flver")).Bytes); });
    Try("读写黑夜君临的碰撞", () => { var f = G + "\\map\\m60\\m60_42_36_00\\h60_42_36_00.hkxbhd"; var b = BXF4.Read(f, Path.ChangeExtension(f, ".hkxbdt")); var comp = HavokFile.ReadCompendium(DCX.Decompress(b.Files.First(x => x.Name.Contains("compendium")).Bytes.ToArray()).ToArray(), HavokProfile.NR); var h = b.Files.First(x => x.Name.EndsWith(".hkx.dcx")); var doc = HavokFile.Read(DCX.Decompress(h.Bytes.ToArray()).ToArray(), HavokProfile.NR, comp); if (!doc.ObjectsOf<hknpPhysicsSystemData>().Any()) throw new Exception("里面没有碰撞"); HavokFile.Write(doc); });
    if (a.Length > 1 && a[1] != "-") Try("读魂2的地图模型", () => { var f = a[1] + "\\model\\map\\m10_16_00_00.mapbhd"; var b = BXF4.Read(f, Path.ChangeExtension(f, ".mapbdt")); FLVER2.Read(b.Files.First(x => x.Name.Contains(".flv")).Bytes); });
    return bad; } }
