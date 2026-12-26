/* cdrai.top 实验室预设：每一个预设都是符合阿杰契约、可在 CDR 真实运行的 C# 5 插件 */
(function (global) {
  'use strict';

  function buildXaml(title, innerXml) {
    return '<Window xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"\n' +
      '        xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"\n' +
      '        Title="' + title + '" Width="360" SizeToContent="Height"\n' +
      '        WindowStyle="None" ResizeMode="NoResize"\n' +
      '        AllowsTransparency="True" Background="Transparent"\n' +
      '        ShowInTaskbar="False" SnapsToDevicePixels="True"\n' +
      '        FontFamily="Microsoft YaHei UI" FontSize="13" Foreground="#EDEFF2">\n' +
      '  <Window.Resources>\n' +
      '    <Style TargetType="Button">\n' +
      '      <Setter Property="Height" Value="32"/><Setter Property="Margin" Value="0,0,0,8"/>\n' +
      '      <Setter Property="Background" Value="#212730"/><Setter Property="Foreground" Value="#EDEFF2"/>\n' +
      '      <Setter Property="BorderBrush" Value="#D6B46A"/><Setter Property="BorderThickness" Value="1"/>\n' +
      '      <Setter Property="Cursor" Value="Hand"/>\n' +
      '    </Style>\n' +
      '    <Style TargetType="TextBox">\n' +
      '      <Setter Property="Height" Value="28"/><Setter Property="Margin" Value="0,0,0,8"/>\n' +
      '      <Setter Property="Background" Value="#0B0D10"/><Setter Property="Foreground" Value="#EDEFF2"/>\n' +
      '      <Setter Property="BorderBrush" Value="#2A3038"/><Setter Property="Padding" Value="6,3"/>\n' +
      '    </Style>\n' +
      '  </Window.Resources>\n' +
      '  <Border Background="#14181D" BorderBrush="#D6B46A" BorderThickness="1" CornerRadius="2" Padding="14">\n' +
      '    <StackPanel>\n' +
      '      <Grid Margin="0,0,0,10">\n' +
      '        <TextBlock Text="' + title + '" FontWeight="Bold" Foreground="#D6B46A" FontSize="15"/>\n' +
      '        <StackPanel Orientation="Horizontal" HorizontalAlignment="Right">\n' +
      '          <Button x:Name="btnToggle" Width="28" Height="24" Content="—" Padding="0" Margin="0,0,4,0"/>\n' +
      '          <Button x:Name="btnClose" Width="28" Height="24" Content="✕" Padding="0" Margin="0"/>\n' +
      '        </StackPanel>\n' +
      '      </Grid>\n' +
      '      <StackPanel x:Name="MainContent">\n' +
      innerXml + '\n' +
      '      </StackPanel>\n' +
      '    </StackPanel>\n' +
      '  </Border>\n' +
      '</Window>';
  }

  var HEAD = 'using System;\nusing System.Windows;\nusing System.Windows.Controls;\nusing System.Windows.Media;\nusing corel = Corel.Interop.VGCore;\n\n';

  function wrapCs(className, bodyFields, attachBody, methods) {
    return HEAD + 'public class ' + className + ' : ajie.IAiPluginBehavior\n{\n' +
      '    private ajie.AiPluginContext _context;\n' + (bodyFields || '') + '\n' +
      '    public void Attach(ajie.AiPluginContext context)\n    {\n' +
      '        _context = context;\n' + attachBody +
      '        var btnClose = _context.Find<Button>("btnClose");\n' +
      '        if (btnClose != null) btnClose.Click += (s, e) => _context.Close();\n' +
      '        var btnToggle = _context.Find<Button>("btnToggle");\n' +
      '        if (btnToggle != null) btnToggle.Click += (s, e) => Toggle();\n' +
      '        if (context.Window != null)\n' +
      '            context.Window.MouseLeftButtonDown += (s, e) =>\n' +
      '            {\n' +
      '                if (e.ButtonState == System.Windows.Input.MouseButtonState.Pressed)\n' +
      '                    _context.Window.DragMove();\n' +
      '            };\n' +
      '    }\n\n' +
      '    private void Toggle()\n    {\n' +
      '        var main = _context.Find<StackPanel>("MainContent");\n' +
      '        if (main != null) main.Visibility = main.Visibility == Visibility.Visible ? Visibility.Collapsed : Visibility.Visible;\n' +
      '    }\n\n' + methods + '\n}\n';
  }

  function txtBoxStatus() {
    return '        var txtStatus = _context.Find<TextBlock>("txtStatus");\n';
  }

  var PRESETS = [
    {
      id: 'circles', icon: '🔢', title: '批量编号圆生成器', short: '一键生成编号圆',
      tag: '生产标签',
      prompt: '帮我写一个批量编号圆生成器：能填起始编号、生成数量、每行几个、圆直径(mm)，点击后在当前页整齐排列画蓝底白字的编号圆，自动补零，带事务保护。',
      simType: 'circles',
      xaml: buildXaml('编号圆生成器',
        '        <TextBlock Text="起始编号" Margin="0,0,0,4"/><TextBox x:Name="txtStart" Text="1"/>\n' +
        '        <TextBlock Text="生成数量" Margin="0,0,0,4"/><TextBox x:Name="txtCount" Text="36"/>\n' +
        '        <UniformGrid Columns="2">\n' +
        '          <StackPanel Margin="0,0,4,0"><TextBlock Text="每行个数" Margin="0,0,0,4"/><TextBox x:Name="txtCols" Text="12"/></StackPanel>\n' +
        '          <StackPanel Margin="4,0,0,0"><TextBlock Text="圆直径(mm)" Margin="0,0,0,4"/><TextBox x:Name="txtSize" Text="14"/></StackPanel>\n' +
        '        </UniformGrid>\n' +
        '        <Button x:Name="btnRun" Content="开始生成编号圆" Background="#D6B46A" Foreground="#14181D" FontWeight="Bold" Margin="0,4,0,8"/>\n' +
        '        <TextBlock x:Name="txtStatus" Text="就绪：提示词由 AI 翻译成 98 行 C# 5 代码" Foreground="#8B949E" TextWrapping="Wrap"/>'),
      cs: wrapCs('NumberCircleAiPlugin', '', '',
        '        var btnRun = _context.Find<Button>("btnRun");\n' +
        '        if (btnRun != null) btnRun.Click += (s, e) => Run();\n',
        '    private void Run()\n    {\n' +
        '        var txtStart = _context.Find<TextBox>("txtStart");\n' +
        '        var txtCount = _context.Find<TextBox>("txtCount");\n' +
        '        var txtCols = _context.Find<TextBox>("txtCols");\n' +
        '        var txtSize = _context.Find<TextBox>("txtSize");\n' +
        txtBoxStatus() +
        '        try\n        {\n' +
        '            int start = int.Parse(txtStart != null ? txtStart.Text : "1");\n' +
        '            int count = int.Parse(txtCount != null ? txtCount.Text : "36");\n' +
        '            int cols = Math.Max(1, int.Parse(txtCols != null ? txtCols.Text : "12"));\n' +
        '            double d = double.Parse(txtSize != null ? txtSize.Text : "14");\n' +
        '            dynamic app = _context.CorelApp;\n' +
        '            if (app.ActiveDocument == null) { ajie.Ui.Say(_context.Window, "请先打开一个文档。"); return; }\n' +
        '            dynamic doc = app.ActiveDocument;\n' +
        '            object prevUnit = doc.Unit;\n' +
        '            doc.BeginCommandGroup("AI生成编号圆");\n' +
        '            try\n            {\n' +
        '                doc.Unit = corel.cdrUnit.cdrMillimeter;\n' +
        '                double cx0 = (double)app.ActivePage.SizeWidth / 2.0;\n' +
        '                double cy0 = (double)app.ActivePage.SizeHeight / 2.0;\n' +
        '                double gap = d * 1.25;\n' +
        '                dynamic layer = app.ActiveLayer;\n' +
        '                dynamic blue = app.CreateRGBColor(37, 99, 235);\n' +
        '                dynamic white = app.CreateRGBColor(255, 255, 255);\n' +
        '                for (int i = 0; i < count; i++)\n                {\n' +
        '                    int row = i / cols; int col = i % cols;\n' +
        '                    double cx = cx0 + (col - (cols - 1) / 2.0) * gap;\n' +
        '                    double cy = cy0 - row * gap;\n' +
        '                    dynamic c = layer.CreateEllipse(cx - d / 2, cy + d / 2, cx + d / 2, cy - d / 2, 0, 360, false);\n' +
        '                    c.Fill.ApplyUniformFill(blue); c.Outline.SetNoOutline();\n' +
        '                    dynamic t = layer.CreateArtisticText(cx, cy, (start + i).ToString());\n' +
        '                    t.Fill.ApplyUniformFill(white); t.Text.Story.Font = "Arial"; t.Text.Story.Size = d * 0.95;\n' +
        '                    t.CenterX = cx; t.CenterY = cy;\n' +
        '                }\n' +
        '            }\n' +
        '            finally { doc.Unit = prevUnit; doc.EndCommandGroup(); }\n' +
        '            if (txtStatus != null) txtStatus.Text = "完成：已生成 " + count + " 个编号圆！";\n' +
        '        }\n        catch (Exception ex) { ajie.Ui.Error(_context.Window, ex, "编号圆生成失败"); }\n' +
        '    }'),
      ui: [
        { type: 'row2', a: { label: '起始编号', val: '1' }, b: { label: '生成数量', val: '36' } },
        { type: 'row2', a: { label: '每行个数', val: '12' }, b: { label: '圆直径(mm)', val: '14' } },
        { type: 'button', label: '开始生成编号圆', primary: true, act: 'run' }
      ]
    },
    {
      id: 'border', icon: '🖼', title: '选中对象批量描边', short: '批量加描边',
      tag: '批量处理',
      prompt: '写个插件给选中的图形批量改轮廓线：可以填描边宽度(mm)，放红、科技蓝、黑三个颜色按钮，点了直接改选中对象轮廓颜色，包事务、记住报错提示。',
      simType: 'border',
      xaml: buildXaml('批量描边助手',
        '        <TextBlock Text="轮廓宽度 (mm)" Margin="0,0,0,4"/><TextBox x:Name="txtW" Text="0.6"/>\n' +
        '        <UniformGrid Columns="3">\n' +
        '          <Button x:Name="btnRed" Content="中国红" Margin="0,0,4,8"/>\n' +
        '          <Button x:Name="btnBlue" Content="科技蓝" Margin="0,2,4,6"/>\n' +
        '          <Button x:Name="btnBlack" Content="纯黑" Margin="0,0,0,8"/>\n' +
        '        </UniformGrid>\n' +
        '        <TextBlock x:Name="txtStatus" Text="请先选中 1 个或多个对象" Foreground="#8B949E" TextWrapping="Wrap"/>'),
      cs: wrapCs('OutlineBatchPlugin', '    private string _c = "red";\n',
        '        Bind("btnRed", "red"); Bind("btnBlue", "blue"); Bind("btnBlack", "black");\n',
        '    private void Bind(string name, string c)\n    {\n' +
        '        var b = _context.Find<Button>(name);\n' +
        '        if (b != null) b.Click += (s, e) => { _c = c; Run(); };\n' +
        '    }\n\n' +
        '    private void Run()\n    {\n' +
        '        var txtW = _context.Find<TextBox>("txtW");\n' +
        txtBoxStatus() +
        '        try\n        {\n' +
        '            double w = double.Parse(txtW != null ? txtW.Text : "0.6");\n' +
        '            dynamic app = _context.CorelApp;\n' +
        '            if (app.ActiveDocument == null) { ajie.Ui.Say(_context.Window, "请先打开文档。"); return; }\n' +
        '            dynamic sel = app.ActiveSelectionRange;\n' +
        '            if (sel == null || (int)sel.Count == 0) { ajie.Ui.Say(_context.Window, "请先选择对象。"); return; }\n' +
        '            dynamic doc = app.ActiveDocument; object prevUnit = doc.Unit;\n' +
        '            doc.BeginCommandGroup("AI批量描边");\n' +
        '            try\n            {\n' +
        '                doc.Unit = corel.cdrUnit.cdrMillimeter;\n' +
        '                int r = _c == "red" ? 230 : (_c == "blue" ? 37 : 20);\n' +
        '                int g = _c == "red" ? 38 : (_c == "blue" ? 99 : 20);\n' +
        '                int bl = _c == "red" ? 38 : (_c == "blue" ? 235 : 20);\n' +
        '                for (int i = 1; i <= (int)sel.Count; i++)\n                {\n' +
        '                    dynamic sh = sel[i];\n' +
        '                    sh.Outline.Width = w;\n' +
        '                    sh.Outline.Color = app.CreateRGBColor(r, g, bl);\n' +
        '                }\n' +
        '            }\n            finally { doc.Unit = prevUnit; doc.EndCommandGroup(); }\n' +
        '            if (txtStatus != null) txtStatus.Text = "已为 " + (int)sel.Count + " 个对象设置描边。";\n' +
        '        }\n        catch (Exception ex) { ajie.Ui.Error(_context.Window, ex, "描边失败"); }\n' +
        '    }'),
      ui: [
        { type: 'input', label: '轮廓宽度 (mm)', val: '0.6' },
        { type: 'row3', buttons: [{ label: '中国红', act: 'red', color: '#e62626' }, { label: '科技蓝', act: 'blue', color: '#2563eb' }, { label: '纯黑', act: 'black', color: '#222' }] }
      ]
    },
    {
      id: 'align', icon: '⌗', title: '对象快速对齐工具箱', short: '六向对齐排版',
      tag: '排版对齐',
      prompt: '做一个六向对齐小工具：选中2个以上对象时，可以左对齐、水平居中、右对齐、顶对齐、垂直居中、底对齐，参考选中对象的边界，操作可一次撤销。',
      simType: 'align',
      xaml: buildXaml('AI 六向对齐',
        '        <UniformGrid Columns="3">\n' +
        '          <Button x:Name="btnL" Content="左对齐" Margin="0,0,4,6"/>\n' +
        '          <Button x:Name="btnC" Content="水平居中" Margin="0,0,4,6"/>\n' +
        '          <Button x:Name="btnR" Content="右对齐" Margin="0,0,0,6"/>\n' +
        '          <Button x:Name="btnT" Content="顶对齐" Margin="0,0,4,8"/>\n' +
        '          <Button x:Name="btnV" Content="垂直居中" Margin="0,0,4,8"/>\n' +
        '          <Button x:Name="btnB" Content="底对齐" Margin="0,0,0,8"/>\n' +
        '        </UniformGrid>\n' +
        '        <TextBlock x:Name="txtStatus" Text="先选中 2 个以上对象，再点对齐" Foreground="#8B949E" TextWrapping="Wrap"/>'),
      cs: wrapCs('AlignSixPlugin', '',
        '        Bind("btnL", "L"); Bind("btnC", "C"); Bind("btnR", "R");\n' +
        '        Bind("btnT", "T"); Bind("btnV", "V"); Bind("btnB", "B");\n', '',
        '    private void Bind(string name, string mode)\n    {\n' +
        '        var b = _context.Find<Button>(name);\n' +
        '        if (b != null) b.Click += (s, e) => Run(mode);\n' +
        '    }\n\n' +
        '    private void Run(string mode)\n    {\n' +
        '        var txtStatus = _context.Find<TextBlock>("txtStatus");\n' +
        '        try\n        {\n' +
        '            dynamic app = _context.CorelApp;\n' +
        '            dynamic sel = app.ActiveSelectionRange;\n' +
        '            if (sel == null || (int)sel.Count < 2) { ajie.Ui.Say(_context.Window, "请至少选中 2 个对象。"); return; }\n' +
        '            double l = (double)sel[1].LeftX, r = (double)sel[1].RightX, t = (double)sel[1].TopY, b = (double)sel[1].BottomY;\n' +
        '            for (int i = 2; i <= (int)sel.Count; i++)\n            {\n' +
        '                if ((double)sel[i].LeftX < l) l = (double)sel[i].LeftX;\n' +
        '                if ((double)sel[i].RightX > r) r = (double)sel[i].RightX;\n' +
        '                if ((double)sel[i].TopY > t) t = (double)sel[i].TopY;\n' +
        '                if ((double)sel[i].BottomY < b) b = (double)sel[i].BottomY;\n' +
        '            }\n' +
        '            dynamic doc = app.ActiveDocument;\n' +
        '            doc.BeginCommandGroup("AI六向对齐");\n' +
        '            try\n            {\n' +
        '                for (int i = 1; i <= (int)sel.Count; i++)\n                {\n' +
        '                    dynamic sh = sel[i]; double cx = (double)sh.CenterX, cy = (double)sh.CenterY;\n' +
        '                    if (mode == "L") sh.LeftX = l; else if (mode == "R") sh.RightX = r;\n' +
        '                    else if (mode == "C") sh.CenterX = (l + r) / 2.0;\n' +
        '                    else if (mode == "T") sh.TopY = t; else if (mode == "B") sh.BottomY = b;\n' +
        '                    else if (mode == "V") sh.CenterY = (t + b) / 2.0;\n' +
        '                }\n' +
        '            }\n            finally { doc.EndCommandGroup(); }\n' +
        '            if (txtStatus != null) txtStatus.Text = "对齐完成（" + mode + "），Ctrl+Z 可撤销。";\n' +
        '        }\n        catch (Exception ex) { ajie.Ui.Error(_context.Window, ex, "对齐失败"); }\n' +
        '    }'),
      ui: [
        { type: 'grid6', buttons: [
          { label: '左对齐', act: 'L' }, { label: '水平居中', act: 'C' }, { label: '右对齐', act: 'R' },
          { label: '顶对齐', act: 'T' }, { label: '垂直居中', act: 'V' }, { label: '底对齐', act: 'B' }
        ] }
      ]
    },
    {
      id: 'text', icon: '🅰', title: '文字统计与一键转曲', short: '字数统计/转曲',
      tag: '文字处理',
      prompt: '帮我写个文字处理插件：能一键统计当前页所有美术字/段落文本的总字数，还有个按钮能把当前页所有文字批量转曲（变成曲线防止缺字体），记得判空和事务。',
      simType: 'text',
      xaml: buildXaml('文字统计与转曲',
        '        <Button x:Name="btnCount" Content="统计当前页文字字数" Margin="0,0,0,8"/>\n' +
        '        <Button x:Name="btnCurve" Content="全部文字转曲（防缺字体）" Background="#D6B46A" Foreground="#14181D" FontWeight="Bold"/>\n' +
        '        <TextBlock x:Name="txtStatus" Text="等待执行：统计或转曲" Foreground="#8B949E" TextWrapping="Wrap"/>'),
      cs: wrapCs('TextToolPlugin', '',
        '        var b1 = _context.Find<Button>("btnCount");\n' +
        '        if (b1 != null) b1.Click += (s, e) => DoWork(false);\n' +
        '        var b2 = _context.Find<Button>("btnCurve");\n' +
        '        if (b2 != null) b2.Click += (s, e) => DoWork(true);\n', '',
        '    private void DoWork(bool toCurve)\n    {\n' +
        '        var txtStatus = _context.Find<TextBlock>("txtStatus");\n' +
        '        try\n        {\n' +
        '            dynamic app = _context.CorelApp;\n' +
        '            if (app.ActiveDocument == null) { ajie.Ui.Say(_context.Window, "请先打开文档。"); return; }\n' +
        '            dynamic doc = app.ActiveDocument; dynamic shapes = app.ActivePage.Shapes;\n' +
        '            doc.BeginCommandGroup(toCurve ? "AI文字转曲" : "AI统计文字");\n' +
        '            int texts = 0, chars = 0;\n' +
        '            try\n            {\n' +
        '                for (int i = 1; i <= (int)shapes.Count; i++)\n                {\n' +
        '                    dynamic sh = shapes[i];\n' +
        '                    if ((int)sh.Type == 6)\n                    {\n' +
        '                        texts++;\n' +
        '                        if (toCurve) sh.ConvertToCurves();\n' +
        '                        else { try { chars += ((string)sh.Text.Story.Text).Length; } catch { } }\n' +
        '                    }\n' +
        '                }\n' +
        '            }\n            finally { doc.EndCommandGroup(); }\n' +
        '            if (txtStatus != null) txtStatus.Text = toCurve\n' +
        '                ? ("完成：已把 " + texts + " 个文本对象转为曲线。")\n' +
        '                : ("当前页共 " + texts + " 个文本对象，合计约 " + chars + " 个字符。");\n' +
        '        }\n        catch (Exception ex) { ajie.Ui.Error(_context.Window, ex, "文本处理失败"); }\n' +
        '    }'),
      ui: [
        { type: 'button', label: '统计当前页文字字数', act: 'count' },
        { type: 'button', label: '全部文字转曲（防缺字体）', primary: true, act: 'curve' }
      ]
    },
    {
      id: 'resize', icon: '📐', title: '批量统一尺寸工具', short: '统一宽高尺寸',
      tag: '排版对齐',
      prompt: '写个批量统一尺寸插件：两个输入框填目标宽和高(mm)，默认50x30，点按钮把选中的所有对象改成这个宽高，必须备份和还原 doc.Unit，带事务。',
      simType: 'resize',
      xaml: buildXaml('统一尺寸工具',
        '        <UniformGrid Columns="2">\n' +
        '          <StackPanel Margin="0,0,4,0"><TextBlock Text="目标宽度(mm)" Margin="0,0,0,4"/><TextBox x:Name="txtW" Text="50"/></StackPanel>\n' +
        '          <StackPanel Margin="4,0,0,0"><TextBlock Text="目标高度(mm)" Margin="0,0,0,4"/><TextBox x:Name="txtH" Text="30"/></StackPanel>\n' +
        '        </UniformGrid>\n' +
        '        <Button x:Name="btnRun" Content="统一选中对象尺寸" Background="#D6B46A" Foreground="#14181D" FontWeight="Bold" Margin="0,4,0,8"/>\n' +
        '        <TextBlock x:Name="txtStatus" Text="输入目标尺寸后点击按钮" Foreground="#8B949E" TextWrapping="Wrap"/>'),
      cs: wrapCs('UniformSizePlugin', '',
        '        var b = _context.Find<Button>("btnRun");\n' +
        '        if (b != null) b.Click += (s, e) => Run();\n', '',
        '    private void Run()\n    {\n' +
        '        var txtW = _context.Find<TextBox>("txtW"); var txtH = _context.Find<TextBox>("txtH");\n' +
        txtBoxStatus() +
        '        try\n        {\n' +
        '            double w = double.Parse(txtW != null ? txtW.Text : "50");\n' +
        '            double h = double.Parse(txtH != null ? txtH.Text : "30");\n' +
        '            dynamic app = _context.CorelApp; dynamic sel = app.ActiveSelectionRange;\n' +
        '            if (sel == null || (int)sel.Count == 0) { ajie.Ui.Say(_context.Window, "请先选中对象。"); return; }\n' +
        '            dynamic doc = app.ActiveDocument; object prevUnit = doc.Unit;\n' +
        '            doc.BeginCommandGroup("AI统一尺寸");\n' +
        '            try\n            {\n' +
        '                doc.Unit = corel.cdrUnit.cdrMillimeter;\n' +
        '                for (int i = 1; i <= (int)sel.Count; i++) { sel[i].SizeWidth = w; sel[i].SizeHeight = h; }\n' +
        '            }\n            finally { doc.Unit = prevUnit; doc.EndCommandGroup(); }\n' +
        '            if (txtStatus != null) txtStatus.Text = "已统一 " + (int)sel.Count + " 个对象为 " + w + "×" + h + "mm。";\n' +
        '        }\n        catch (Exception ex) { ajie.Ui.Error(_context.Window, ex, "统一尺寸失败"); }\n' +
        '    }'),
      ui: [
        { type: 'row2', a: { label: '目标宽度(mm)', val: '50' }, b: { label: '目标高度(mm)', val: '30' } },
        { type: 'button', label: '统一选中对象尺寸', primary: true, act: 'run' }
      ]
    },
    {
      id: 'color', icon: '🎨', title: '对象填充改色器', short: '一键改填充色',
      tag: '色彩图像',
      prompt: '做个改色小插件：输入 RGB 三个数值（默认科技蓝 37,99,235），点按钮把选中对象的填充改成这个颜色，必须用 CreateRGBColor 工厂方法创建颜色。',
      simType: 'color',
      xaml: buildXaml('一键填充改色',
        '        <UniformGrid Columns="3">\n' +
        '          <StackPanel Margin="0,0,4,0"><TextBlock Text="R" Margin="0,0,0,4"/><TextBox x:Name="txtR" Text="37"/></StackPanel>\n' +
        '          <StackPanel Margin="0,0,4,0"><TextBlock Text="G" Margin="0,0,0,4"/><TextBox x:Name="txtG" Text="99"/></StackPanel>\n' +
        '          <StackPanel><TextBlock Text="B" Margin="0,0,0,4"/><TextBox x:Name="txtB" Text="235"/></StackPanel>\n' +
        '        </UniformGrid>\n' +
        '        <Button x:Name="btnRun" Content="应用为选中对象填充色" Background="#D6B46A" Foreground="#14181D" FontWeight="Bold" Margin="0,4,0,8"/>\n' +
        '        <TextBlock x:Name="txtStatus" Text="提示：用工厂方法创建颜色，避免枚举重载坑" Foreground="#8B949E" TextWrapping="Wrap"/>'),
      cs: wrapCs('FillColorPlugin', '',
        '        var b = _context.Find<Button>("btnRun");\n' +
        '        if (b != null) b.Click += (s, e) => Run();\n', '',
        '    private void Run()\n    {\n' +
        '        var txtR = _context.Find<TextBox>("txtR"); var txtG = _context.Find<TextBox>("txtG"); var txtB = _context.Find<TextBox>("txtB");\n' +
        txtBoxStatus() +
        '        try\n        {\n' +
        '            int r = int.Parse(txtR != null ? txtR.Text : "37");\n' +
        '            int g = int.Parse(txtG != null ? txtG.Text : "99");\n' +
        '            int b = int.Parse(txtB != null ? txtB.Text : "235");\n' +
        '            dynamic app = _context.CorelApp; dynamic sel = app.ActiveSelectionRange;\n' +
        '            if (sel == null || (int)sel.Count == 0) { ajie.Ui.Say(_context.Window, "请先选中对象。"); return; }\n' +
        '            dynamic doc = app.ActiveDocument;\n' +
        '            doc.BeginCommandGroup("AI填充改色");\n' +
        '            try\n            {\n' +
        '                for (int i = 1; i <= (int)sel.Count; i++)\n' +
        '                    sel[i].Fill.ApplyUniformFill(app.CreateRGBColor(r, g, b));\n' +
        '            }\n            finally { doc.EndCommandGroup(); }\n' +
        '            if (txtStatus != null) txtStatus.Text = "已将 " + (int)sel.Count + " 个对象填充为 RGB(" + r + "," + g + "," + b + ")。";\n' +
        '        }\n        catch (Exception ex) { ajie.Ui.Error(_context.Window, ex, "改色失败"); }\n' +
        '    }'),
      ui: [
        { type: 'row3inputs', items: [{ label: 'R', val: '37' }, { label: 'G', val: '99' }, { label: 'B', val: '235' }] },
        { type: 'button', label: '应用为选中对象填充色', primary: true, act: 'run' }
      ]
    }
  ];

  function pickByIdea(text) {
    text = text || '';
    if (/编号|圆|序号|数字|标号/.test(text)) return 'circles';
    if (/描边|外框|边框|轮廓/.test(text)) return 'border';
    if (/对齐|排列|左|右/.test(text) && !/颜色|改色/.test(text)) return 'align';
    if (/字数|转曲|文字|文本|字体/.test(text)) return 'text';
    if (/尺寸|宽高|大小|放大|缩小/.test(text)) return 'resize';
    if (/颜色|改色|填充|红色|蓝色/.test(text)) return 'color';
    return 'circles';
  }

  global.LAB_PRESETS = PRESETS;
  global.LAB_PICK = pickByIdea;
})(window);
