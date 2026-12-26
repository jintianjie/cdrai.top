# CorelDRAW 插件开发 · 阿杰 JSON 插件专版（单文件自洽）· v1.22（内容对齐 v1.27 运行时 · 2026-12-23 精简整理版 · 本目录唯一主文件）

> **给 AI 的一句话**：本文件只讲**路线 A · 阿杰 JSON 插件**——产出一个 3 键 JSON，放进阿杰工具箱的 `orc\ai\`，由框架内存编译运行。
> **最快的路**：本文件已自包含——照 §2.1 XAML 骨架 + §2.7 薄 SDK 模板 + §3 配方库写，就能直接产出 JSON；规范、全部坑、全部 API 都在下面，无需再查其它文件。
> **v1.24~v1.27（2026-12-23）变了什么**：工具栏最后一项裁切修复；**插件窗口策略最终定为 Topmost=true + 挂为 CDR 主窗 owned window**（点 CDR 也不躲到后面，CDR 最小化/关闭时插件跟随；§2.7「Topmost=false」旧说法作废，改为：**XAML 里不要写 Topmost，运行时统一置顶**）；错误窗/设置窗/编辑器等宿主窗也统一置顶。
> **v1.20 / v1.21 变了什么**：加了**薄 SDK**（`ajie.PluginHost` / `ajie.Ui` / `ajie.Cfg` / `ajie.Log`）→ 不再手写 Begin/End/判空/报错；加了**内置进度窗** `ajie.Ui.Progress` + 看门狗；编译前**预检**（`AIPluginRuntime.Precheck`）。（当时「插件窗口默认不置顶、不设 Owner」的窗口策略**已被 v1.27 取代作废**，见上条。）
> **范围**：从完整版 v1.6 拆出，已剔除路线 B（独立 addon / 外部 EXE+COM / VBA 宏）的章节与条目。写独立插件请用 `CDR插件开发_AI完整知识库_独立插件专版_v1.6_20261221.md`。
> **自包含**：硬契约、XAML/C# 规范、VGCore API 真值、配方库、避坑、验证全在里面，不依赖其它文件。
> 实测基线（v1.27，2026-12-23）：CorelDRAW 2025 = v26、2026 = v27；两版 `Corel.Interop.VGCore.dll` 反射签名一致；`ajie.dll` 60,928 B（约 59.5 KB，运行时 + 薄 SDK）、`AjieHost.dll` 156,672 B（约 145 KB，宿主）；`V.txt` = `1.27 ajie`。以部署目录 `V.txt` 为准。

---

## §0 路线选择决策树（AI 第一步必读，不要跳过）

### 0.1 本专版只走路线 A

用户说「写个阿杰插件 / 给我个 JSON 丢进工具箱 / 能被阿杰工具箱管理」→ 路线 A，产出 1 个 3 键 JSON。若需求是「独立安装 / 装进 CDR 工具栏 / 独立 exe / VBA 宏」，本专版不适用，请改用独立插件专版 v1.6。


### 0.2 版本与路径：先探测，不要写死（重要修正）

**阿杰（原秋裤改名 + 自研运行时）现装在 v27**：`...\27\Programs64\Addons\ajie\`（同目录 `ajie.dll` 是自研复刻运行时，60,928 B；宿主 `AjieHost.dll` 156,672 B，版本看 `V.txt`，当前 `1.27 ajie`）。
老秋裤 `Addons\qiuku` 已不用。AI 涉及路径时按下面探测，不要写死：

```
1) 列出所有 CDR 安装根（Program Files 与 Program Files (x86) 都要扫）：
   C:\Program Files\Corel\CorelDRAW Graphics Suite*\
   C:\Program Files (x86)\Corel\CorelDRAW Graphics Suite*\
   注意层级有两种：Suite 26\Programs64\  与  Suite\2026(?)\Programs64\
   glob 的 * 不跨目录分隔符 → 用多种 pattern 都试一遍，别漏。
2) 在每个根的 Programs64\Addons\ 下找 ajie 目录（有 ajie.dll 的那个）
   → 它所在版本就是"在用的版本"，插件/部署都跟它走。
3) 没找到 ajie 时：看有没有 Addons\qiuku（老秋裤）→ 有就用它（但命名空间写 qiuku.）；
   两者都没有 → 路线 A 不可用（缺运行时），本专版不适用，需改用独立插件专版走独立插件路线。
```

- **阿杰插件目录**：`<在用的版本>\Programs64\Addons\ajie\orc\ai\`
- **阿杰运行时**：`<在用的版本>\Programs64\Addons\ajie\ajie.dll`（自研复刻，详见 §1.7）
- **Interop 程序集**：`<在用的版本>\Programs64\Assemblies\Corel.Interop.VGCore.dll`
- 下文示例里出现的 `26` / `27` 都是占位，**实际以探测结果为准**。

### 0.3 两条路共通的硬铁律（背下来）

1. **CorelDRAW 是数学坐标系**：原点在页面左下角，Y 向上 → 矩形"上"边数值 > "下"边。居中一律用 `CenterX/CenterY`。
2. **COM 集合 1-based**：`for (int i = 1; i <= count; i++)`。
3. **颜色只用工厂方法**：`app.CreateRGBColor(r,g,b)` / `app.CreateCMYKColor(c,m,y,k)`，绝不用 `cdrColorType` 枚举重载。
4. **文字对齐**用 `Text.Story.Alignment`（1 左 / 2 右 / 3 中），没有 `Text.Align`；居中首选 `CenterX/CenterY`。
5. **枚举真值已核对**：`shape.Type` 5=位图 6=文本 7=群组 3=曲线；`cdrMillimeter=3`；`cdrCurrentPage=1`；`cdrPNG=802`。详见 §7.4。
6. **写操作包事务**：`BeginCommandGroup` / `EndCommandGroup` 用 `try/finally` 配平；改过 `doc.Unit` 必须还原。
7. **先判空再用**：`app.ActiveDocument == null`、选区为空、`Find<T>` 返回 null 都要提示 / 返回。
8. **面板不要模态**：`ShowDialog()` 会卡死整个 CDR → 用 `w.Show()`（§8.6）。
9. **导出最容易翻车**：强类型 `IVGDocument` + 真对象/省略尾部参数 + 结尾 `Finish()`（§7.3）。
10. **装 addon 时 CDR 必须完全退出**：dll 被独占锁，开着时先删目录会把插件搞成残废（§8.5）。

---

# 路线 A · 阿杰 JSON 插件

## §1 契约与格式

### 1.1 一分钟看懂

- **1 个 JSON = 1 个插件**，放进 `<在用版本>\Programs64\Addons\ajie\orc\ai\`。
- JSON 里 3 个字符串字段：`名称`（显示名）、`xaml代码`（WPF 界面）、`xaml.cs代码`（C# 逻辑）。
- 框架运行链路：
  1. 读 `orc\ai\*.json`，用"字段存在性"过滤 → 过 8 条校验（§1.3）；
  2. **CodeDom 内存编译 C#（语言级别 = C# 5）**；
  3. `XamlReader` 加载 XAML → 反射找实现 `ajie.IAiPluginBehavior` 的类 → 无参构造实例化；
  4. 调 `Attach(ajie.AiPluginContext context)` —— **唯一生命周期入口**（没有 Stop/Detach/Dispose）。

### 1.2 公开契约（反编译实测，两个类型）

```csharp
namespace ajie
{
    public interface IAiPluginBehavior
    {
        void Attach(AiPluginContext context);      // 唯一入口
    }

    public class AiPluginContext
    {
        public string Name { get; set; }            // 插件名（= JSON 的 名称）
        public Window Window { get; set; }          // 插件窗口实例
        public string SourceFile { get; set; }      // 当前插件 JSON 完整路径
        public object CorelApp { get; }             // CorelDRAW Application → 要 dynamic 用

        public T Find<T>(string name);              // 按 x:Name 取控件，取不到返回 null（不抛）
        public void Close();                        // 关闭插件窗口
        public static object FindByName(DependencyObject root, string name);
    }
}
```

- `Attach` 是唯一回调：**绑事件、读配置、初始化控件**都在这里做。
- `Find<T>` 取不到返回 `null` → **每次都要判空**。
- ⚠️ **`Find<T>` 是 WPF 控件访问，只能在创建窗口的 UI 线程调用**。在 `ThreadPool.QueueUserWorkItem` / `new Thread` / `Task.Run` 的后台线程里调 `Find<T>`（或任何 `x:Name` 控件的属性）会抛 `InvalidOperationException: 调用线程无法访问此对象，因为另一个线程拥有该对象`，**且发生在 `finally` 里时护栏拦不住 → CDR 闪退**。后台线程要更新 UI 必须 `Window.Dispatcher.BeginInvoke(...)`，详见 §2.6 / §8.13。
- `CorelApp` 是 `object` → 必须 `dynamic app = context.CorelApp;`。
- 要记住用户上次输入 → 用 `context.SourceFile` 推同目录配置文件（§2.5）。

### 1.3 八条校验规则（框架原文，硬约束）

```
1. 'JSON 中未找到有效的插件名称、XAML 和 xaml.cs 字段。'
2. '缺少插件名称字段：name 或 名称。'
3. '缺少 XAML 字段：xaml 或 xaml代码。'
4. '缺少 xaml.cs 字段：codeBehind 或 xaml.cs代码。'
5. '插件名称不能为空。'
6. '插件名称不能超过 80 个字符。'
7. 'XAML 根节点必须是 Window 或 FrameworkElement。'
8. 'xaml.cs 中必须包含一个实现 ajie.IAiPluginBehavior 且带无参构造函数的类。'
```

用中文键名（`名称` / `xaml代码` / `xaml.cs代码`）——英文别名框架也认，中文键是规范写法。

### 1.4 JSON 两种合法形态

**形态 A：裸本体**（实际部署写法，推荐交付这种）

```json
{
  "名称": "统计图形",
  "xaml代码": "<Window ...>...</Window>",
  "xaml.cs代码": "using System; ... public class CountShapesPlugin : ajie.IAiPluginBehavior { ... }"
}
```

**形态 B：生成记录包装**（归档/留痕用，框架也认）

```json
{
  "backup_filename": "", "charged_amount": 0,
  "content": "<json_data 的 json.dumps(indent=2, ensure_ascii=False)>",
  "json_code": "<与 content 完全相同>",
  "json_data": { "名称": "...", "xaml代码": "...", "xaml.cs代码": "..." },
  "json_valid": true, "model": "self-authored", "request_mode": "self",
  "route_index": 0, "success": true,
  "text": "<与 content 完全相同>",
  "usage_metadata": { "promptTokenCount": 0, "totalTokenCount": 0, "thoughtsTokenCount": 0 }
}
```

铁律：`content == json_code == text == json_data 的 dumps(indent=2, ensure_ascii=False)`；`json_valid=true`、`success=true`。

> 生成时用工具做 JSON 序列化（Python `json.dumps(obj, ensure_ascii=False, indent=2)`），**不要手拼字符串** —— XAML/C# 里的引号、换行都要靠序列化器转义。

**别名表**（框架三组等价键名，写插件时用第一组中文键）：

| 含义 | 中文键（规范） | 英文别名 |
|---|---|---|
| 名称 | `名称` | `name` |
| 界面 | `xaml代码` | `xaml` |
| 逻辑 | `xaml.cs代码` | `codeBehind` |

### 1.5 文件名 & 部署

| 场景 | 文件名 |
|---|---|
| 框架落盘（校验正则 `^\d{8}_\d{6}_\d{6}\.json$`） | `YYYYMMDD_HHMMSS_ffffff.json` |
| 知识库/成品可读命名 | `YYYYMMDD_HHMM_功能英文名.json`（如 `20261214_1054_NumberCircle.json`） |
| 推荐 | 两种都行；**同目录已有同名就换名**。非插件 JSON（如配置）会被自动跳过 |

**部署 & 生效**：产出 JSON → 复制到 `...\orc\ai\` → 重启 CorelDRAW 或点工具箱「刷新」→ 列表里看到 `名称` → 打开执行。

> ⚠️ 部署后 `orc\ai` 可能出现"同名重复条目"：框架把 JSON 里的 `名称` 和文件名分别登记，重名会显示两条。用唯一文件名 + 唯一 `名称` 可避免。

### 1.6 类名唯一性（修正表述）

所有插件编译进**同一个全局 AppDomain**（每个插件独立内存程序集）——经验证，**类名重复不会硬失败，只是工具箱列表里出现重复条目**。仍建议唯一以免混淆：

- 类名格式 `<功能英文名>Plugin`（如 `SmartLayoutPlugin`）。
- 写之前 `grep "class XxxPlugin" orc\ai\*.json` 扫一遍。

---

### 1.7 阿杰运行时（自研复刻，替代原秋裤 qiuku.dll）

2026-12-20 起：**阿杰 = 原「秋裤工具箱」改名 + 自研复刻运行时**。目录 `Addons\ajie\`：

```
Addons\ajie\
  CorelDrw.addon       0 字节标记
  AppUI.xslt           wpfhost: Addons\ajie\AjieHost.dll,AjieHost.HostControl（工具栏一排纯文字）
  AjieHost.dll         宿主：工具栏文字 + 设置窗（显示/隐藏 · 运行 · 改名 · 删除 · 导入 JSON）
  ajie.dll             自研运行时（契约与原 qiuku.dll 同签名，命名空间 ajie.*）
  Newtonsoft.Json.dll  唯一第三方依赖（ajie.dll 解析 JSON 用）
  orc\ai\*.json        插件（文件名规则、JSON 格式同 §1.5）
  orc\assembly-radial-menu.json   显示/隐藏勾选 {"VisiblePlugins":[文件名...]}
```

- 契约类型与原版**同名同签名**，**唯一区别：命名空间 `qiuku.` → `ajie.`**：
  `ajie.IAiPluginBehavior` / `ajie.AiPluginContext`（Find<T> · Close · CorelApp → allClass1.setApp）/
  `ajie.AIPluginCatalog`（DirectoryPath → `Addons\ajie\orc\ai` · Load · NotifyChanged）/
  `ajie.AIPluginRuntime`（TryReadPluginMetadata / TryCompilePluginBehavior / TryRunCompiledPlugin …）/
  `ajie.AIPluginLauncher.RunAsync(path, ownerHwnd)` / `ajie.AssemblyMenuSelection.Read / Save`。
- `ajie.AIPluginWindow.OpenConfiguration(IntPtr)` 只是兼容壳：转给宿主打开设置窗（没有原版「组装铺配置」大窗）。
- **没有的**（原秋裤才有）：插件商店/下载插件、悬浮圆盘、qiuKu 主面板、AI 窗口等 —— 写插件用不到。
- 性能：运行时内置「已编译插件 Type（按源码 SHA1 缓存）· 引用程序集列表 · 元数据」缓存 → 同一插件第二次运行/刷新毫秒级；
  源码一改 SHA1 变即自动失效重编译。
- 可见文案用「阿杰」，`ajie` 只做内部标识（路径 / 命名空间 / 文件名）。


### 1.8 阿杰运行时 / 宿主 · 写插件要知道的（更新至 v1.27）

- **同插件防多开**：`ajie.AIPluginRuntime` 记 `OpenWindows`（插件完整路径 → 已开窗口）。同一插件再 Run → 只 `Activate()` 旧窗（最小化先还原），不会开第二个窗口。
- **异常归属**：`ajie.AIPluginRuntime.IsPluginException(Exception ex)` —— 沿异常栈（InnerException / AggregateException 都看）找「已编译插件程序集」的帧。宿主靠它判「是不是插件的错」。
- **错误护栏（ErrGuard）**：宿主装了 3 道钩子 —— WPF `DispatcherUnhandledException`（插件按钮事件里抛的）、`TaskScheduler.UnobservedTaskException`、`AppDomain.UnhandledException`。
  判到是插件抛的 → `e.Handled = true` 拦下 → 弹**阿杰错误窗**（非模态 / 深·浅两色 / 带「复制错误信息」）。→ 写插件不必为「不让 CDR 崩」到处套 try（还是建议套，但漏了不会崩）。
  - ⚠️ **护栏有边界（2026-12-21 实测补）**：`DispatcherUnhandledException` 只覆盖 UI 线程；`TaskScheduler.UnobservedTaskException` 只覆盖 Task；**后台线程（ThreadPool / new Thread）里未捕获的异常不进这两者**，直接进 `AppDomain.UnhandledException` —— 该事件**只能记日志、不能取消进程终止**（`e.Handled` 不存在），CLR 随后杀掉 CDR。此时阿杰弹窗只是「遗言窗」，点得上也没用。
  - 因此：**后台线程入口函数必须整体 try/catch 吞掉异常**（含 `finally` 里的每一句），别指望护栏。详见 §2.6 / §8.13。
- **错误窗「复制错误信息」** 的剪贴板格式：`【阿杰 · 插件报错报告】` + 时间 / 标题 / 消息 / 完整异常栈 / 环境（系统版本、阿杰版本）→ 可直接粘贴给 AI 分析。
- **v1.19（2026-12-21）**：错误窗一出现就**自动复制**上面这份报告到剪贴板（不依赖点击按钮）；普通「提示」窗不复制。原因是后台线程崩溃时窗口按不了。完整堆栈同时写 `orc\logs\error-YYYYMMDD.log`，弹窗来不及看时查日志。
- **错误日志**：每个阿杰错误窗同时写 `Addons\ajie\orc\logs\error-YYYYMMDD.log`（UTF-8：时间+标题+消息+栈）。
- **宿主状态文件**：`orc\assembly-radial-menu.json`（显示/隐藏 `VisiblePlugins`）· `orc\ajie-ui.ini`（设置窗位置 SettingsLeft/Top）· `orc\logs\`。
- **插件管家**（JSON 插件，`名称=插件管家`）：体检 orc\ai（坏 JSON / 缺字段 / 名称>80 / 同名 / 同名类 / 四件套缺 / 文件名非时间戳）→「复制 AI 修改报告」；
  每行「导出」；`qiuku.*` ↔ `ajie.*` 一键互转（先备份 `orc\ai\backup\migrate\` 再校验）。
- **运行时健壮性**（已内建，写插件不用重复做）：已编译 Type 按源码 SHA1 缓存；引用程序集列表缓存；元数据按「文件时间+长度」缓存；
  `x:Class` 正则带 2 s 超时；读插件文件限 32 MB + `FileShare.ReadWrite`；运行表加锁；非 UI 线程调 `TryRunCompiledPlugin` 自动转 Dispatcher；
  `TryReadPluginFile` 校验用的临时窗口用完即关。
- **Newtonsoft.Json 引用兜底**：CDR 进程里 Newtonsoft 常被别的 addon「内存加载」→ `Assembly.Location` 为空、CodeDom 缺引用（报 `未能找到类型或命名空间名称"Newtonsoft"`）。
  运行时现在会从 addon 目录补 `Addons\ajie\Newtonsoft.Json.dll` 进引用列表 → **插件里可以直接 `using Newtonsoft.Json.Linq;`（JObject 等）**。
- 版本：以部署目录 `V.txt` 为准；**当前 `1.27 ajie`（2026-12-23，`ajie.dll` 60,928 B / `AjieHost.dll` 156,672 B）**。历史沿革：v1.19（2026-12-21）错误窗出现即自动复制报错、设置窗菜单折叠、写盘兜底（`File.Copy` 兜底 + tmp 必清理）；v1.18 二级菜单编辑窗改为两栏穿梭框；v1.20 薄 SDK + 预检；v1.21 进度窗 + 看门狗 + 卡住诊断；v1.24 工具栏裁切修复；v1.25~v1.27 窗口层级最终策略（见下）。
- **v1.20（2026-12-22）薄 SDK + 预检**：`ajie.PluginHost`（Attach / On / Run / Bg / OnUi / Status / Find）· `ajie.Ui`（Say / Error / Num / Int / Text）· `ajie.Cfg`（Get / Set）· `ajie.Log`（Write）· `ajie.Hooks`（宿主注入：Ui 走阿杰非模态窗）。
  `AIPluginRuntime.Precheck(code, xaml)`：编译前静态检查 → 一行行 `[阻止]` / `[建议]`（C#6 语法、命令组没配平、`Text.Align`、`Range(1,1)`、`MessageBox.Show`、`ShowDialog`、后台线程 `Find<`、`Topmost="True"`…）。**`ValidateFull` 现在先预检再编译。**
- **v1.21（2026-12-22）不卡 CDR 三件套 + 卡住诊断**：
  - **窗口层级（v1.27 最终策略）**：运行时统一 **`Topmost = true` + 挂为 CDR 主窗 owned window**（Show 前/后各钉一次，插件在 Attach 里改回也会被拉回；再点同一插件 = 先置顶再激活）。宿主弹窗（错误窗/设置窗/编辑器/确认框）也统一置顶，不被插件盖住。XAML 里**不要写** `Topmost="True"`（写了也没关系，会被统一管理）。
  - `ajie.Ui.Ask(win, "文字", delegate(bool ok){…})`：**非模态**确认（不阻塞）。
  - `ajie.Ui.Progress`：独立 STA 线程的进度窗（`Start` / `Indeterminate` / `Begin`）＋ **看门狗自动模式**（插件窗口开着、UI 卡 > 1.5 秒 → 自动弹「阿杰 · 正在处理…」；> 20 秒 → 「可能卡住了」；UI 恢复 → 自动关）。
  - `ajie.PluginState`（Plugin / Op / StartUtc / CommandDepth / OpenCount）：运行态 — 诊断、看门狗用。`PluginHost.Run` 自己维护 `CommandDepth`。
  - 宿主「修复卡住」= **诊断 → 只修有问题的 → 报告**（`AjieBridge.Diagnose()` + `ResetStuck()`，报告自动复制到剪贴板，可直接贴给 AI）。

---

### 1.9 工具栏宽度上限 + 宽度折叠 + 插件代码编辑器（2026-12-20 午）

- **工具栏宽度（v1.13 起已放开）**：`Width=NaN`、`MaxWidth=∞` —— 插件名字有多长工具栏就多长，**没有 940px 死上限**（旧结论作废）。只有真的排不下才把末尾折成 **「＋N」**（`HostControl.FitToWidth()`），点它弹 ContextMenu：
  被折叠的插件名（点名字直接运行）+「打开插件管理…」。
  被折叠的插件名（点名字直接 `AjieBridge.Launch`）+「打开插件管理…」。`SizeChanged`/`Rebuild` 都会重新算。
- **设置窗里按住 Shift 点「改名」** = 打开「阿杰 · 编辑插件」窗口（普通点 = 只改名）。窗口内可改 `名称` / `xaml.cs代码` / `xaml代码`（两个 tab）。
  - **保存并刷新**：`PluginJsonEdit.BuildNewText(原文, 名称, xaml, code)` → 写临时文件 → `AjieBridge.ValidateFull`（`ajie.AIPluginRuntime.TryReadPluginFile(path,true)`：XAML + C# 编译）
  - 通过 → 备份原文件到 `orc\ai\backup\edits\` → `File.Replace` 写回 → NotifyChanged → 刷新列表/工具栏；不通过 → 原文件不动，错误原文显示在窗口状态条。
  - 包装形态（12 键）编辑时 `json_data` 与 `content / json_code / text` 四处一起改（文本级 JSON 手术：`AjieRename.Node/Edit/Apply/Quote/ParseText`）。
- **坑（已修）**：`AjieRename` 的迷你 JSON 解析器 `Parser.Arr()` 里 `n.Members = null` 后还 `.Add(...)` → 遇到**非空数组**（包装形态的 `usage_metadata.candidatesTokensDetails`）就 NullReferenceException。
  写文本级 JSON 工具时一定要测「包装形态」的样例。

---

## §2 阿杰插件 · XAML / C# 硬规范

### 2.1 XAML 规范

根元素必须同时声明 `xmlns` 和 `xmlns:x`（少 `xmlns:x` 直接报 `"x" 是未声明的前缀`）；**禁止 `x:Class`**、禁止在 XAML 里写 `Click` 等事件属性（事件在 C# 里绑）。

**标准骨架**（照抄；**机械直角暗黑钛金**为全库唯一默认皮肤，四件套齐全，33 个样式/画刷资源全部内置在 `Window.Resources`，整段复制）：

```xml
<Window xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
        xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"
        Title="阿杰-插件标题"
        Width="450" SizeToContent="Height"
        WindowStyle="None" ResizeMode="NoResize"
        AllowsTransparency="True" Background="Transparent"
        ShowInTaskbar="False" SnapsToDevicePixels="True" UseLayoutRounding="True"
        FontFamily="Microsoft YaHei UI, Segoe UI" FontSize="14" Foreground="#EDEFF2">

  <Window.Resources>

<!-- ===== 颜色令牌 · 暗黑钛金 ===== -->
    <SolidColorBrush x:Key="BgDark"     Color="#0B0D10"/>
    <SolidColorBrush x:Key="BgPanel"    Color="#14181D"/>
    <SolidColorBrush x:Key="BgElevated" Color="#1A1F25"/>
    <SolidColorBrush x:Key="BgHover"    Color="#212730"/>
    <SolidColorBrush x:Key="BgPress"    Color="#2A3038"/>
    <SolidColorBrush x:Key="BorderTech" Color="#2A3038"/>
    <SolidColorBrush x:Key="TextLight"  Color="#EDEFF2"/>
    <SolidColorBrush x:Key="TextMuted"  Color="#8B949E"/>
    <SolidColorBrush x:Key="TextDim"    Color="#5A626D"/>
    <SolidColorBrush x:Key="MechColor"  Color="#D6B46A"/>
    <SolidColorBrush x:Key="MechDeep"   Color="#8A6A2F"/>
    <SolidColorBrush x:Key="MechLight"  Color="#F0D9A8"/>
    <SolidColorBrush x:Key="Danger"     Color="#DC2626"/>
    <SolidColorBrush x:Key="Success"    Color="#22C55E"/>

    <!-- ===== 金色 / 面板画刷（纯色，无渐变） ===== -->
    <SolidColorBrush x:Key="MechGradient" Color="#D6B46A"/>

    <SolidColorBrush x:Key="PanelGradient" Color="#14181D"/>

    <!-- ===== 发光 ===== -->
    <DropShadowEffect x:Key="GlowSoft" BlurRadius="8"  Color="#D6B46A" Opacity="0.45" ShadowDepth="0"/>
    <DropShadowEffect x:Key="CardGlow" BlurRadius="16" Color="#000000" Direction="270" Opacity="0.55" ShadowDepth="5"/>
    <DropShadowEffect x:Key="BtnGlow"  BlurRadius="10" Color="#D6B46A" Opacity="0.42" ShadowDepth="0"/>

    <!-- ===== 网格底纹 ===== -->
    <DrawingBrush x:Key="GridPattern" TileMode="Tile"
                  Viewport="0,0,22,22" ViewportUnits="Absolute"
                  Viewbox="0,0,22,22"  ViewboxUnits="Absolute">
      <DrawingBrush.Drawing>
        <GeometryDrawing>
          <GeometryDrawing.Pen>
            <Pen Brush="#1E242B" Thickness="0.7"/>
          </GeometryDrawing.Pen>
          <GeometryDrawing.Geometry>
            <GeometryGroup>
              <LineGeometry StartPoint="0,0" EndPoint="0,22"/>
              <LineGeometry StartPoint="0,0" EndPoint="22,0"/>
            </GeometryGroup>
          </GeometryDrawing.Geometry>
        </GeometryDrawing>
      </DrawingBrush.Drawing>
    </DrawingBrush>

    <!-- ===== 警示斜纹 ===== -->
    <DrawingBrush x:Key="HazardStripe" TileMode="Tile"
                  Viewport="0,0,8,8" ViewportUnits="Absolute"
                  Viewbox="0,0,8,8"  ViewboxUnits="Absolute">
      <DrawingBrush.Drawing>
        <GeometryDrawing Brush="#0B0D10">
          <GeometryDrawing.Pen>
            <Pen Brush="#D6B46A" Thickness="2" StartLineCap="Flat" EndLineCap="Flat"/>
          </GeometryDrawing.Pen>
          <GeometryDrawing.Geometry>
            <LineGeometry StartPoint="0,8" EndPoint="8,0"/>
          </GeometryDrawing.Geometry>
        </GeometryDrawing>
      </DrawingBrush.Drawing>
    </DrawingBrush>

    <!-- ===== 标题栏按钮 ===== -->
    <Style x:Key="TitleBarButtonStyle" TargetType="Button">
      <Setter Property="Width" Value="32"/>
      <Setter Property="Height" Value="32"/>
      <Setter Property="Background" Value="Transparent"/>
      <Setter Property="BorderThickness" Value="0"/>
      <Setter Property="Foreground" Value="#8B949E"/>
      <Setter Property="Cursor" Value="Hand"/>
      <Setter Property="Template">
        <Setter.Value>
          <ControlTemplate TargetType="Button">
            <Border x:Name="border" Background="{TemplateBinding Background}">
              <ContentPresenter HorizontalAlignment="Center" VerticalAlignment="Center"/>
            </Border>
            <ControlTemplate.Triggers>
              <Trigger Property="IsMouseOver" Value="True">
                <Setter TargetName="border" Property="Background" Value="#1E242B"/>
                <Setter Property="Foreground" Value="#D6B46A"/>
              </Trigger>
              <Trigger Property="IsPressed" Value="True">
                <Setter TargetName="border" Property="Background" Value="#D6B46A"/>
                <Setter Property="Foreground" Value="#0B0D10"/>
              </Trigger>
            </ControlTemplate.Triggers>
          </ControlTemplate>
        </Setter.Value>
      </Setter>
    </Style>

    <Style x:Key="CloseButtonStyle" TargetType="Button" BasedOn="{StaticResource TitleBarButtonStyle}">
      <Setter Property="Template">
        <Setter.Value>
          <ControlTemplate TargetType="Button">
            <Border x:Name="border" Background="{TemplateBinding Background}">
              <ContentPresenter HorizontalAlignment="Center" VerticalAlignment="Center"/>
            </Border>
            <ControlTemplate.Triggers>
              <Trigger Property="IsMouseOver" Value="True">
                <Setter TargetName="border" Property="Background" Value="#DC2626"/>
                <Setter Property="Foreground" Value="White"/>
              </Trigger>
            </ControlTemplate.Triggers>
          </ControlTemplate>
        </Setter.Value>
      </Setter>
    </Style>

    <!-- ===== 单选框 ===== -->
    <Style x:Key="ModernRadioButton" TargetType="RadioButton">
      <Setter Property="Foreground" Value="{StaticResource TextLight}"/>
      <Setter Property="FontSize" Value="15"/>
      <Setter Property="FontWeight" Value="Medium"/>
      <Setter Property="VerticalAlignment" Value="Center"/>
      <Setter Property="Margin" Value="0,0,26,0"/>
      <Setter Property="Cursor" Value="Hand"/>
      <Setter Property="Template">
        <Setter.Value>
          <ControlTemplate TargetType="RadioButton">
            <StackPanel Background="Transparent" Orientation="Horizontal">
              <Grid Width="20" Height="20" Margin="0,0,10,0" VerticalAlignment="Center">
                <Rectangle x:Name="OuterBorder" Width="20" Height="20"
                                      Fill="#0B1116"
                                      Stroke="{StaticResource BorderTech}" StrokeThickness="1.6"/>
                <Rectangle x:Name="Indicator" Width="8" Height="8"
                           Fill="{StaticResource MechGradient}"
                           HorizontalAlignment="Center" VerticalAlignment="Center"
                           Visibility="Collapsed"/>
              </Grid>
              <ContentPresenter VerticalAlignment="Center"/>
            </StackPanel>
            <ControlTemplate.Triggers>
              <Trigger Property="IsChecked" Value="True">
                <Setter TargetName="OuterBorder" Property="Stroke" Value="#D6B46A"/>
                <Setter TargetName="OuterBorder" Property="Effect" Value="{StaticResource GlowSoft}"/>
                <Setter TargetName="Indicator"  Property="Visibility" Value="Visible"/>
                <Setter Property="Foreground" Value="#F0D9A8"/>
              </Trigger>
              <Trigger Property="IsMouseOver" Value="True">
                <Setter TargetName="OuterBorder" Property="Stroke" Value="#D6B46A"/>
              </Trigger>
              <Trigger Property="IsEnabled" Value="False">
                <Setter TargetName="OuterBorder" Property="Opacity" Value="0.4"/>
                <Setter Property="Foreground" Value="#5A626D"/>
              </Trigger>
            </ControlTemplate.Triggers>
          </ControlTemplate>
        </Setter.Value>
      </Setter>
    </Style>

    <!-- ===== 主按钮 ===== -->
    <Style x:Key="BigActionBtn" TargetType="Button">
      <Setter Property="Height" Value="48"/>
      <Setter Property="FontSize" Value="16"/>
      <Setter Property="FontWeight" Value="Bold"/>
      <Setter Property="Background" Value="{StaticResource MechGradient}"/>
      <Setter Property="Foreground" Value="#0B0D10"/>
      <Setter Property="BorderThickness" Value="0"/>
      <Setter Property="Cursor" Value="Hand"/>
      <Setter Property="Template">
        <Setter.Value>
          <ControlTemplate TargetType="Button">
            <Grid x:Name="root">
              <Border x:Name="bd"
                      Background="{TemplateBinding Background}"
                      BorderBrush="#F0D9A8" BorderThickness="1"
                      Effect="{StaticResource BtnGlow}"/>
              <ContentPresenter HorizontalAlignment="Center" VerticalAlignment="Center"/>
            </Grid>
            <ControlTemplate.Triggers>
              <Trigger Property="IsMouseOver" Value="True">
                <Setter TargetName="bd" Property="Opacity" Value="0.92"/>
              </Trigger>
              <Trigger Property="IsPressed" Value="True">
                <Setter TargetName="bd" Property="Margin" Value="0,1,0,0"/>
                <Setter TargetName="bd" Property="Effect" Value="{x:Null}"/>
              </Trigger>
              <Trigger Property="IsEnabled" Value="False">
                <Setter TargetName="root" Property="Opacity" Value="0.4"/>
              </Trigger>
            </ControlTemplate.Triggers>
          </ControlTemplate>
        </Setter.Value>
      </Setter>
    </Style>

    <Style x:Key="ModernCheckBox" TargetType="CheckBox">
      <Setter Property="Foreground" Value="{StaticResource TextLight}"/>
      <Setter Property="FontSize" Value="15"/>
      <Setter Property="Cursor" Value="Hand"/>
      <Setter Property="Template">
        <Setter.Value>
          <ControlTemplate TargetType="CheckBox">
            <StackPanel Orientation="Horizontal" Background="Transparent">
              <Grid Width="20" Height="20" Margin="0,0,10,0" VerticalAlignment="Center">
                <Rectangle x:Name="Box" Width="20" Height="20" Fill="#0B1116" Stroke="{StaticResource BorderTech}" StrokeThickness="1.6"/>
                <Path x:Name="Check" Data="M4,10 L8,14 L16,6" Stroke="{StaticResource MechColor}" StrokeThickness="2" Stretch="None" Visibility="Collapsed"/>
              </Grid>
              <ContentPresenter VerticalAlignment="Center"/>
            </StackPanel>
            <ControlTemplate.Triggers>
              <Trigger Property="IsChecked" Value="True">
                <Setter TargetName="Check" Property="Visibility" Value="Visible"/>
                <Setter TargetName="Box" Property="Stroke" Value="#D6B46A"/>
                <Setter Property="Foreground" Value="#F0D9A8"/>
              </Trigger>
              <Trigger Property="IsMouseOver" Value="True">
                <Setter TargetName="Box" Property="Stroke" Value="#D6B46A"/>
              </Trigger>
              <Trigger Property="IsEnabled" Value="False">
                <Setter Property="Opacity" Value="0.45"/>
              </Trigger>
            </ControlTemplate.Triggers>
          </ControlTemplate>
        </Setter.Value>
      </Setter>
    </Style>
    <Style x:Key="GhostBtn" TargetType="Button">
          <Setter Property="Height" Value="32" />
          <Setter Property="FontSize" Value="14" />
          <Setter Property="Padding" Value="8,0" />
          <Setter Property="Background" Value="#1A1F25" />
          <Setter Property="Foreground" Value="#EDEFF2" />
          <Setter Property="BorderBrush" Value="#2A3038" />
          <Setter Property="BorderThickness" Value="1" />
          <Setter Property="Cursor" Value="Hand" />
          <Setter Property="Template">
            <Setter.Value>
              <ControlTemplate TargetType="Button">
                <Border x:Name="bd" Background="{TemplateBinding Background}" BorderBrush="{TemplateBinding BorderBrush}" BorderThickness="{TemplateBinding BorderThickness}">
                  <ContentPresenter HorizontalAlignment="Center" VerticalAlignment="Center" Margin="{TemplateBinding Padding}" />
                </Border>
                <ControlTemplate.Triggers>
                  <Trigger Property="IsMouseOver" Value="True">
                    <Setter TargetName="bd" Property="BorderBrush" Value="#D6B46A" />
                    <Setter Property="Foreground" Value="#F0D9A8" />
                  </Trigger>
                  <Trigger Property="IsEnabled" Value="False">
                    <Setter Property="Opacity" Value="0.45" />
                  </Trigger>
                </ControlTemplate.Triggers>
              </ControlTemplate>
            </Setter.Value>
          </Setter>
        </Style>
    <Style x:Key="DangerBtn" TargetType="Button" BasedOn="{StaticResource GhostBtn}">
      <Setter Property="BorderBrush" Value="{StaticResource Danger}" />
    </Style>
    <Style x:Key="MechTextBox" TargetType="TextBox">
      <Setter Property="Height" Value="30" />
      <Setter Property="FontSize" Value="14" />
      <Setter Property="Padding" Value="8,0" />
      <Setter Property="Background" Value="{StaticResource BgElevated}" />
      <Setter Property="Foreground" Value="{StaticResource TextLight}" />
      <Setter Property="BorderBrush" Value="{StaticResource BorderTech}" />
      <Setter Property="BorderThickness" Value="1" />
      <Setter Property="CaretBrush" Value="{StaticResource MechColor}" />
    </Style>
    <Style x:Key="MechComboBoxItem" TargetType="ComboBoxItem">
      <Setter Property="Foreground" Value="{StaticResource TextLight}"/>
      <Setter Property="Background" Value="Transparent"/>
      <Setter Property="Padding" Value="8,5"/>
      <Setter Property="Template">
        <Setter.Value>
          <ControlTemplate TargetType="ComboBoxItem">
            <Border x:Name="bd" Background="{TemplateBinding Background}" Padding="{TemplateBinding Padding}">
              <ContentPresenter VerticalAlignment="Center"/>
            </Border>
            <ControlTemplate.Triggers>
              <Trigger Property="IsHighlighted" Value="True">
                <Setter TargetName="bd" Property="Background" Value="#2A3038"/>
                <Setter Property="Foreground" Value="#F0D9A8"/>
              </Trigger>
              <Trigger Property="IsSelected" Value="True">
                <Setter TargetName="bd" Property="Background" Value="#3A3220"/>
                <Setter Property="Foreground" Value="#D6B46A"/>
              </Trigger>
              <Trigger Property="IsEnabled" Value="False">
                <Setter TargetName="bd" Property="Opacity" Value="0.45"/>
              </Trigger>
            </ControlTemplate.Triggers>
          </ControlTemplate>
        </Setter.Value>
      </Setter>
    </Style>
    <Style x:Key="MechComboBox" TargetType="ComboBox">
      <Setter Property="Height" Value="30"/>
      <Setter Property="FontSize" Value="14"/>
      <Setter Property="Background" Value="#1A1F25"/>
      <Setter Property="Foreground" Value="{StaticResource TextLight}"/>
      <Setter Property="BorderBrush" Value="{StaticResource BorderTech}"/>
      <Setter Property="BorderThickness" Value="1"/>
      <Setter Property="Padding" Value="8,0"/>
      <Setter Property="ItemContainerStyle" Value="{StaticResource MechComboBoxItem}"/>
      <Setter Property="Template">
        <Setter.Value>
          <ControlTemplate TargetType="ComboBox">
            <Grid>
              <ToggleButton x:Name="ToggleButton" Focusable="False" ClickMode="Press"
                            IsChecked="{Binding IsDropDownOpen, Mode=TwoWay, RelativeSource={RelativeSource TemplatedParent}}">
                <ToggleButton.Template>
                  <ControlTemplate TargetType="ToggleButton">
                    <Border Background="#1A1F25" BorderBrush="#2A3038" BorderThickness="1">
                      <Path Data="M0,0 L4,4 L8,0" Stroke="#D6B46A" StrokeThickness="1.6"
                            HorizontalAlignment="Right" VerticalAlignment="Center" Margin="0,0,10,0"/>
                    </Border>
                  </ControlTemplate>
                </ToggleButton.Template>
              </ToggleButton>
              <ContentPresenter x:Name="ContentSite" IsHitTestVisible="False"
                                Content="{TemplateBinding SelectionBoxItem}"
                                ContentTemplate="{TemplateBinding SelectionBoxItemTemplate}"
                                ContentStringFormat="{TemplateBinding SelectionBoxItemStringFormat}"
                                Margin="8,0,26,0" VerticalAlignment="Center" HorizontalAlignment="Left"/>
              <Popup x:Name="PART_Popup" Placement="Bottom" Focusable="False"
                     IsOpen="{TemplateBinding IsDropDownOpen}" AllowsTransparency="True" PopupAnimation="Fade">
                <Border MinWidth="{Binding ActualWidth, RelativeSource={RelativeSource TemplatedParent}}"
                        MaxHeight="{TemplateBinding MaxDropDownHeight}"
                        Background="#14181D" BorderBrush="#D6B46A" BorderThickness="1">
                  <ScrollViewer>
                    <StackPanel IsItemsHost="True" KeyboardNavigation.DirectionalNavigation="Contained"/>
                  </ScrollViewer>
                </Border>
              </Popup>
            </Grid>
          </ControlTemplate>
        </Setter.Value>
      </Setter>
    </Style>
    <Style x:Key="Card" TargetType="Border">
      <Setter Property="Background" Value="{StaticResource PanelGradient}" />
      <Setter Property="BorderBrush" Value="{StaticResource BorderTech}" />
      <Setter Property="BorderThickness" Value="1" />
      <Setter Property="Padding" Value="14" />
    </Style>
    <Style x:Key="MechProgressBar" TargetType="ProgressBar">
      <Setter Property="Height" Value="10" />
      <Setter Property="Background" Value="{StaticResource BgPanel}" />
      <Setter Property="Foreground" Value="{StaticResource MechColor}" />
      <Setter Property="BorderBrush" Value="{StaticResource BorderTech}" />
    </Style>
      <!-- ===== 深色滚动条（隐式样式，ScrollViewer/ListBox/ComboBox 内自动生效） ===== -->
    <Style TargetType="ScrollBar">
      <Setter Property="Background" Value="Transparent"/>
      <Setter Property="Width" Value="10"/>
      <Setter Property="MinWidth" Value="10"/>
      <Setter Property="Template">
        <Setter.Value>
          <ControlTemplate TargetType="ScrollBar">
            <Grid Background="#0F1216">
              <Track x:Name="PART_Track" IsDirectionReversed="True">
                <Track.DecreaseRepeatButton>
                  <RepeatButton Command="ScrollBar.PageUpCommand" Focusable="False">
                    <RepeatButton.Template>
                      <ControlTemplate TargetType="RepeatButton"><Border Background="Transparent"/></ControlTemplate>
                    </RepeatButton.Template>
                  </RepeatButton>
                </Track.DecreaseRepeatButton>
                <Track.Thumb>
                  <Thumb>
                    <Thumb.Template>
                      <ControlTemplate TargetType="Thumb">
                        <Border x:Name="tb" Background="#4A5560" Margin="2"/>
                        <ControlTemplate.Triggers>
                          <Trigger Property="IsMouseOver" Value="True">
                            <Setter TargetName="tb" Property="Background" Value="#D6B46A"/>
                          </Trigger>
                          <Trigger Property="IsDragging" Value="True">
                            <Setter TargetName="tb" Property="Background" Value="#D6B46A"/>
                          </Trigger>
                        </ControlTemplate.Triggers>
                      </ControlTemplate>
                    </Thumb.Template>
                  </Thumb>
                </Track.Thumb>
                <Track.IncreaseRepeatButton>
                  <RepeatButton Command="ScrollBar.PageDownCommand" Focusable="False">
                    <RepeatButton.Template>
                      <ControlTemplate TargetType="RepeatButton"><Border Background="Transparent"/></ControlTemplate>
                    </RepeatButton.Template>
                  </RepeatButton>
                </Track.IncreaseRepeatButton>
              </Track>
            </Grid>
          </ControlTemplate>
        </Setter.Value>
      </Setter>
      <Style.Triggers>
        <Trigger Property="Orientation" Value="Horizontal">
          <Setter Property="Width" Value="Auto"/>
          <Setter Property="MinWidth" Value="0"/>
          <Setter Property="Height" Value="10"/>
          <Setter Property="Template">
            <Setter.Value>
              <ControlTemplate TargetType="ScrollBar">
                <Grid Background="#0F1216">
                  <Track x:Name="PART_Track" IsDirectionReversed="False">
                    <Track.DecreaseRepeatButton>
                      <RepeatButton Command="ScrollBar.PageLeftCommand" Focusable="False">
                        <RepeatButton.Template>
                          <ControlTemplate TargetType="RepeatButton"><Border Background="Transparent"/></ControlTemplate>
                        </RepeatButton.Template>
                      </RepeatButton>
                    </Track.DecreaseRepeatButton>
                    <Track.Thumb>
                      <Thumb>
                        <Thumb.Template>
                          <ControlTemplate TargetType="Thumb">
                            <Border x:Name="tb" Background="#4A5560" Margin="2"/>
                            <ControlTemplate.Triggers>
                              <Trigger Property="IsMouseOver" Value="True">
                                <Setter TargetName="tb" Property="Background" Value="#D6B46A"/>
                              </Trigger>
                              <Trigger Property="IsDragging" Value="True">
                                <Setter TargetName="tb" Property="Background" Value="#D6B46A"/>
                              </Trigger>
                            </ControlTemplate.Triggers>
                          </ControlTemplate>
                        </Thumb.Template>
                      </Thumb>
                    </Track.Thumb>
                    <Track.IncreaseRepeatButton>
                      <RepeatButton Command="ScrollBar.PageRightCommand" Focusable="False">
                        <RepeatButton.Template>
                          <ControlTemplate TargetType="RepeatButton"><Border Background="Transparent"/></ControlTemplate>
                        </RepeatButton.Template>
                      </RepeatButton>
                    </Track.IncreaseRepeatButton>
                  </Track>
                </Grid>
              </ControlTemplate>
            </Setter.Value>
          </Setter>
        </Trigger>
      </Style.Triggers>
    </Style>
  </Window.Resources>

  <!-- ===== 窗口外框：BgDark + 金边 + 投影 ===== -->
  <Border Background="{StaticResource BgDark}"
          BorderBrush="{StaticResource MechColor}" BorderThickness="1"
          Effect="{StaticResource CardGlow}">
    <Grid>
      <Rectangle Fill="{StaticResource GridPattern}" Opacity="0.55" IsHitTestVisible="False"/>

      <Grid>
        <Grid.RowDefinitions>
          <RowDefinition Height="34"/>
          <RowDefinition Height="Auto"/>
        </Grid.RowDefinitions>

        <!-- 标题栏（四件套相关：btnToggle / ToggleIcon / btnClose） -->
        <Grid x:Name="TitleBar" Grid.Row="0" Background="#0F1216">
          <Grid.ColumnDefinitions>
            <ColumnDefinition Width="*"/>
            <ColumnDefinition Width="Auto"/>
            <ColumnDefinition Width="Auto"/>
          </Grid.ColumnDefinitions>

          <StackPanel Orientation="Horizontal" VerticalAlignment="Center" Margin="12,0,0,0">
            <Rectangle Width="4" Height="14" Fill="{StaticResource MechGradient}"/>
            <TextBlock Text="插件标题" FontSize="12" FontWeight="Bold"
                       Foreground="{StaticResource TextLight}" Margin="8,0,0,0" VerticalAlignment="Center"/>
            <!-- 作者标识：可改文案或直接删掉这个 TextBlock -->
            <TextBlock Text="QQ:1400000222" FontSize="11"
                       Foreground="{StaticResource TextMuted}" Margin="10,0,0,0" VerticalAlignment="Center"/>
          </StackPanel>

          <Button x:Name="btnToggle" Grid.Column="1"
                  Style="{StaticResource TitleBarButtonStyle}" ToolTip="折叠/展开">
            <Path x:Name="ToggleIcon" Data="M0,8 L10,8" Stretch="None" StrokeThickness="1.5"
                  Stroke="{Binding Foreground, RelativeSource={RelativeSource AncestorType={x:Type Button}}}"/>
          </Button>
          <Button x:Name="btnClose" Grid.Column="2" Margin="0,0,3,0"
                  Style="{StaticResource CloseButtonStyle}" ToolTip="关闭">
            <Path Data="M0,0 L10,10 M10,0 L0,10" Stretch="None" StrokeThickness="1.2"
                  Stroke="{Binding Foreground, RelativeSource={RelativeSource AncestorType={x:Type Button}}}"/>
          </Button>
        </Grid>

        <!-- 主体（四件套：MainContent） -->
        <StackPanel x:Name="MainContent" Grid.Row="1" Margin="14,10,14,14">
          <Grid>
            <Border Background="{StaticResource PanelGradient}"
                    BorderBrush="{StaticResource BorderTech}" BorderThickness="1">
              <Grid>
                <Grid.RowDefinitions>
                  <RowDefinition Height="6"/>
                  <RowDefinition Height="Auto"/>
                </Grid.RowDefinitions>
                <Rectangle Grid.Row="0" Fill="{StaticResource HazardStripe}"/>

                <!-- 在这里放你的业务控件 -->
                <StackPanel Grid.Row="1" Margin="18,22,18,22">
                  <StackPanel Orientation="Horizontal" Margin="0,0,0,18">
                    <Rectangle Width="4" Height="22" Fill="{StaticResource MechGradient}" VerticalAlignment="Center"/>
                    <TextBlock Text="功能选项" FontSize="20" FontWeight="Bold"
                               Foreground="{StaticResource TextLight}" Margin="10,0,0,0" VerticalAlignment="Center"/>
                  </StackPanel>

                  <WrapPanel Margin="4,0,0,26">
                    <RadioButton x:Name="rbModeA" Content="当前页面"
                                 GroupName="WorkMode" IsChecked="True"
                                 Style="{StaticResource ModernRadioButton}"/>
                    <RadioButton x:Name="rbModeB" Content="所有页面"
                                 GroupName="WorkMode"
                                 Style="{StaticResource ModernRadioButton}"/>
                  </WrapPanel>

                  <Button x:Name="btnRun" Content="一键执行"
                          Style="{StaticResource BigActionBtn}"/>
                  <TextBlock x:Name="txtStatus" Text="就绪" FontSize="12"
                             Foreground="{StaticResource TextMuted}" Margin="0,12,0,0" TextWrapping="Wrap"/>
                </StackPanel>
              </Grid>
            </Border>

            <!-- 四角 14px 金色角标（装饰，不可删四件套名） -->
            <Path Data="M0,14 L0,0 L14,0" Stroke="{StaticResource MechColor}" StrokeThickness="2"
                  HorizontalAlignment="Left" VerticalAlignment="Top" IsHitTestVisible="False"/>
            <Path Data="M0,0 L14,0 L14,14" Stroke="{StaticResource MechColor}" StrokeThickness="2"
                  HorizontalAlignment="Right" VerticalAlignment="Top" IsHitTestVisible="False"/>
            <Path Data="M0,0 L0,14 L14,14" Stroke="{StaticResource MechColor}" StrokeThickness="2"
                  HorizontalAlignment="Left" VerticalAlignment="Bottom" IsHitTestVisible="False"/>
            <Path Data="M14,0 L14,14 L0,14" Stroke="{StaticResource MechColor}" StrokeThickness="2"
                  HorizontalAlignment="Right" VerticalAlignment="Bottom" IsHitTestVisible="False"/>
          </Grid>
        </StackPanel>
      </Grid>
    </Grid>
  </Border>
</Window>
```

**元控件四件套**（名字一字不差，缺一不可）：

| x:Name | 作用 | 规格 |
|---|---|
| `btnToggle` | 折叠按钮 | Button，`Style="{StaticResource TitleBarButtonStyle}"`（32×32 透明，悬停深灰底金图标） |
| `ToggleIcon` | 折叠图标 | Path，在 `btnToggle` 里，默认 `Data="M0,8 L10,8"`，`Stretch="None"`，`StrokeThickness="1.5"`，`Stroke="{Binding Foreground, RelativeSource={RelativeSource AncestorType={x:Type Button}}}"`（跟随悬停变色，勿改成 StaticResource） |
| `btnClose` | 关闭按钮 | Button，`Style="{StaticResource CloseButtonStyle}"`（悬停红底白叉），内含关闭 Path（`Stroke` 同样绑 `Button.Foreground`） |
| `MainContent` | 主体容器 | StackPanel，`Margin="14,10,14,14"`（内部套 `PanelGradient` 卡片 + 警示斜纹 + 四角金角标，折叠时整个 Collapsed） |

规则：**以后生成任何插件默认就用这套「机械直角暗黑钛金」，即使用户没点名皮肤也不换其他风格**。控件样式只用骨架 `Window.Resources` 里存在的 key：主按钮唯一 `BigActionBtn`（直角纯色金 #D6B46A 发光，无渐变），次按钮 `GhostBtn` / `DangerBtn`，单选 `ModernRadioButton`，勾选 `ModernCheckBox`，输入框 `MechTextBox`（聚焦金边），下拉框 `MechComboBox`（item 样式 `MechComboBoxItem` 已内置），进度条 `MechProgressBar`（含 `PART_Track`/`PART_Indicator`），分组面板 `Card`。引用统一用 `{StaticResource ...}`；样式全放 `Window.Resources`；**全部直角（外框直角、按钮直角、单选/勾选框直角方框；无切角、圆角一律 0）**；金色用于竖条、边框、角标、选中态点缀；标题栏 `x:Name="TitleBar"` 背景 `#0F1216`（QQ 号占位可改可删）；面向用户文字全部中文；所有逻辑层 `x:Name` 唯一且与 C# `Find<T>` 完全一致；自写新样式时 `ControlTemplate` 只能有一个根节点、`{StaticResource}` 引用的 key 必须先定义后引用（顺序不可乱换）。**WPF 严格加载顺序铁律**：`<Grid.RowDefinitions>`、`<Grid.ColumnDefinitions>` 等属性元素必须放在该容器**所有内容子控件之前**（先写属性元素，再写 Rectangle/StackPanel 等子节点）；绝不能把内容子节点插到 `Grid.RowDefinitions` 前面，否则 XamlReader 报『已对 Grid 设置 Children 属性』直接加载失败。**属性与属性元素互斥铁律**：同一个元素上不能同时出现某属性的「开标签属性写法」和「同名属性元素写法」——例如外框 `<Border ... Effect="{StaticResource CardGlow}">` 内就绝不能再保留 `<Border.Effect><DropShadowEffect .../></Border.Effect>`，否则 XamlReader 报『已对 Border 设置 Effect 属性』直接加载失败。给旧插件换肤/补外观时，凡是给开标签补了 `Effect` / `Background` / `BorderBrush` / `BorderThickness` / `Style` 等属性，必须先删掉该元素内原有的同名属性元素（`<Tag.Prop>` 整块）。**旧插件换肤必须整壳重建**：不能只在旧正文上补属性/补样式（那只会得到「灰底 + 金边」的半成品），必须按 §2.1 骨架把外层整体换成标准结构：`Border`(BgDark + 金边 + CardGlow) → `Grid` → `GridPattern` 网格底纹 + 内层 `Grid`(行 34/Auto) → 标准 `TitleBar`(x:Name="TitleBar"，金竖条 + 标题 + QQ) + 面板 `Border`(PanelGradient + BorderTech) → 行 6 `HazardStripe` + 内容区（四角 `MechColor` 角标 Path）。旧正文的 `MainContent` 原样放进面板内容区（`Margin="18,20,18,20"`），旧标题栏整块删除；同层其它浮层（如进度面板 `ProgressContent`）与 `MainContent` 并列放进同一内容 Grid；旧品牌色细条（BrandGradient/BrandColor）删除，旧 CardShadow 悬浮卡片拍平，裸 Button 补 `GhostBtn`、`{DynamicResource BigActionBtn}` 改 `StaticResource`、`BtnStyle` 改 `BigActionBtn`、按钮本地 `Background/BorderBrush/BorderThickness/Foreground/Cursor` 全删（否则悬停失效）。
- **XAML 不要写 `Topmost="…"`**（v1.27 起运行时统一置顶 + 挂为 CDR 主窗 owned window；自己再写 `Topmost="False"` 会和运行时打架，插件窗会被 CDR 盖住）。提示框一律用 `ajie.Ui.Say`（非模态，不会被挡）。

### 2.2 C# 规范

**只能 C# 5**（CodeDom 编译）。禁用：`$"..."`、`?.`、`nameof`、表达式体成员、`out var`、元组解构、`is T x`、`default` 字面量 → 用 `+`、`string.Format`、显式判 null。

**类的形状**：恰好一个 `public` 类，实现 `ajie.IAiPluginBehavior`，有无参构造，**不写 namespace**。

固定 using：
```csharp
using System;
using System.IO;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using corel = Corel.Interop.VGCore;
```

**Attach 接线（标准写法，照抄）**：
```csharp
public class XxxPlugin : ajie.IAiPluginBehavior
{
    private ajie.AiPluginContext _context;

    public void Attach(ajie.AiPluginContext context)
    {
        _context = context;
        var btn = _context.Find<Button>("btnRun");
        if (btn != null) btn.Click += (s, e) => Run();
        var btnClose = _context.Find<Button>("btnClose");
        if (btnClose != null) btnClose.Click += (s, e) => _context.Close();
        var btnToggle = _context.Find<Button>("btnToggle");
        if (btnToggle != null) btnToggle.Click += (s, e) => Toggle();
        if (context.Window != null)
            context.Window.MouseLeftButtonDown += (s, e) =>
            {
                if (e.ButtonState == System.Windows.Input.MouseButtonState.Pressed)
                    _context.Window.DragMove();
            };
    }

    private void Toggle()
    {
        var main = _context.Find<StackPanel>("MainContent");
        var icon = _context.Find<System.Windows.Shapes.Path>("ToggleIcon");
        if (main == null) return;
        bool vis = main.Visibility == Visibility.Visible;
        main.Visibility = vis ? Visibility.Collapsed : Visibility.Visible;
        if (icon != null)
            icon.Data = System.Windows.Media.Geometry.Parse(vis ? "M0,5 L5,0 L10,5" : "M0,8 L10,8");
    }
}
```

**业务方法：事务 + 单位（最常写的一段，照抄）**：
```csharp
private void Run()
{
    var txtStatus = _context.Find<TextBlock>("txtStatus");
    try
    {
        dynamic app = _context.CorelApp;
        if (app.ActiveDocument == null) { ajie.Ui.Say(_context.Window, "请先打开或新建一个文档。"); return; }
        dynamic sel = app.ActiveSelectionRange;
        if (sel == null || (int)sel.Count == 0) { ajie.Ui.Say(_context.Window, "请先选择对象。"); return; }

        dynamic doc = app.ActiveDocument;
        object prevUnit = doc.Unit;
        doc.BeginCommandGroup("中文操作名");
        bool started = true;
        try
        {
            doc.Unit = corel.cdrUnit.cdrMillimeter;
            /* 业务：遍历 sel / 改对象 / 新建图形 … */
        }
        finally
        {
            doc.Unit = prevUnit;                 // 还原单位
            if (started) doc.EndCommandGroup();   // 闭合事务
        }
    }
    catch (Exception ex) { ajie.Ui.Say(_context.Window, "执行失败：" + ex.Message); }
}
```

### 2.3 配置持久化（记住上次输入）

写到 `Path.Combine(Path.GetDirectoryName(context.SourceFile), "<类名>_config.txt")`，**每行 `key=value` 纯文本**（不要 JSON，引号转义是地狱）：

```csharp
// 读
string cfg = Path.Combine(Path.GetDirectoryName(_context.SourceFile), "XxxPlugin_config.txt");
string gap = "5";
if (File.Exists(cfg))
    foreach (string line in File.ReadAllLines(cfg))
        if (line.StartsWith("gap=")) gap = line.Substring(4);
// 写
File.WriteAllLines(cfg, new string[] { "gap=" + gap });
```

### 2.4 错误与提示（用 `ajie.Ui.*` 非模态 —— **不要 `MessageBox.Show`**）

```csharp
ajie.Ui.Say(context.Window, "请先选择对象。");                                       // 提示（非模态）
ajie.Ui.Ask(context.Window, "要执行吗？", delegate(bool ok) { if (ok) { /* … */ } }); // 确认（非模态，回调）
try { … } catch (Exception ex) { ajie.Ui.Error(context.Window, ex, "出错标题"); }      // 报错窗 + 日志 + 自动复制报告
```

- `Ui.Error` → 阿杰错误窗 + 写 `orc\logs\error-YYYYMMDD.log` + **自动复制**「【阿杰 · 插件报错报告】」（含完整栈）→ 用户直接 Ctrl+V 贴给 AI。
- 为什么不用 MessageBox：它是**模态框** → 整个 CDR 被挂起；插件窗口置顶时还被盖在后面 → 看不见的模态框 → 像卡死。
- 前置判断：`PluginHost.Attach/On` 已做「没文档」；还要你自己判的：
  - 没选区：`sel == null || (int)sel.Count == 0` → `Ui.Say("请先选择对象。")`
- 想自己 `try/catch` 也行：`PluginHost.Attach/On` 会把业务异常交给 `Ui.Error` 并 `Undo`。

### 2.5 不要做的 10 件事

1. XAML 没写 `xmlns:x` / 写了 `x:Class` / 元控件名字不对。
2. 用 `cdrColorType.cdrRGBColor` 重载填色 → 用工厂方法。
3. 用 `cdrAlignType` 枚举或 `Text.Align`（都不存在）。
4. 用 `cdrFountainFillBlendType.cdrLinearFountainFill`（渐变第 3 参写整数 1）。
5. C# 6+ 语法 / namespace / 类名重复。
6. 漏 `EndCommandGroup`；改过 `Unit` 不还原；`Find` 结果不判空。
7. `dynamic` 调 `ExportBitmap` / `ExportEx` 并传 null。
8. 在 XAML 里写事件属性。
9. 用 `System.Windows.Forms`（框架没引用）→ 文件对话框用 `Microsoft.Win32.OpenFileDialog`。
10. 把面向用户的文字写成英文。
11. `MessageBox.Show(...)` / `ShowDialog()` → **模态**，会挂起 CDR、禁掉主窗 → 用 `ajie.Ui.Say / Ask / Error` 或 `.Show()`。
12. XAML 里**不要写** `Topmost="…"`（运行时统一置顶 + owned window 管理，写了也会被接管；自己再调 KeepAbove/Toggle 反而会打架）。
13. 长循环不用 `Ui.Progress`（> 1.5 秒会触发看门狗「正在处理…」；循环里要 `if (p.Cancelled) break;`，见 §2.8）。

### 2.6 ⚠️ 后台线程 / 异步：写网络、扫描、长任务时必读（2026-12-21 新增）

**这是 AI 生成插件最容易造成「闪退」的一类错误**，实测踩过：插件 `ThreadPool.QueueUserWorkItem` 里做局域网扫描，在后台线程直接调 `_context.Find<Button>("btnRecv")` 恢复按钮 → `InvalidOperationException` 从 `finally` 逃出 → 进程被 CLR 终止。

**铁律**：
1. **后台线程里禁止出现** `_context.Find<T>(...)`、`btn.Content = ...`、`lst.Items.Add/...`、`txt.Text = ...`、`Window.DragMove()` 等任何 WPF 对象访问（包括读属性）。网络 / 文件扫描 / Socket 这类纯逻辑才放后台线程。
2. 需要更新界面 → 统一 `PostUi`：
```csharp
private void PostUi(Action action)
{
    try
    {
        if (_context == null || _context.Window == null) return;
        _context.Window.Dispatcher.BeginInvoke(action);   // 封送回 UI 线程
    }
    catch { }
}

// 后台线程里：
PostUi(delegate
{
    var lst = _context.Find<ListBox>("lstPlugins");
    if (lst != null) { lst.Items.Clear(); /* ... */ }
    var st = _context.Find<TextBlock>("txtStatus");
    if (st != null) st.Text = "完成";
});
```
3. **后台线程的入口函数整体 try/catch + finally**，且 `finally` 里所有 UI 操作也走 `PostUi`；不要把 `Find` / 控件属性写在裸 `finally` 里。
4. 状态文字这类后台进度，优先用现成 helper（内部已 `BeginInvoke`）：
```csharp
private void UpdateStatus(string msg)
{
    if (_context == null || _context.Window == null) return;
    _context.Window.Dispatcher.BeginInvoke(new Action(() =>
    {
        var st = _context.Find<TextBlock>("txtStatus");
        if (st != null) st.Text = msg;
    }));
}
```
5. 不要用 `Dispatcher.Invoke` 泵消息等待文档/窗口（v26/27 实测 `PickTool.dll 0xc0000005` 闪退），等待一律 `Thread.Sleep` 小延时。
6. 若严格只能在 UI 线程做（如 CDR COM 操作），用 `BeginInvoke` 把**整段业务**封送回 UI 线程，后台只准备数据；长时间任务会卡 CDR，需拆批 + `DoEvents` 式分片（见 §3.2-P）。

---

### 2.7 薄 SDK 速查（v1.20 起 · 推荐写法）

**一个类、一个 `Attach`，业务只写「做什么」** —— 判文档/事务/毫米/防连点/报错/Undo 都交给 `PluginHost`：

```csharp
using System;
using System.Windows;

public class XxxPlugin : ajie.IAiPluginBehavior
{
    private ajie.AiPluginContext _context;

    public void Attach(ajie.AiPluginContext context)      // 入口只写这一句
    {
        _context = context;
        ajie.PluginHost.Attach(context, "中文撤销名", DoWork);     // 自动接 btnRun / btnClose / btnToggle / 拖窗
        // 多按钮： ajie.PluginHost.On(context, "btnAlignLeft", "左对齐", delegate(dynamic app) { … });
    }

    private void DoWork(dynamic app)                      // 已保证：有文档 · 单位=毫米 · 事务已开 · 异常 → Ui.Error + Undo
    {
        dynamic sel = app.ActiveSelectionRange;
        if (sel == null || (int)sel.Count == 0) { ajie.Ui.Say(_context.Window, "请先选择对象。"); return; }
        /* … 业务（直接改对象即可） … */
        ajie.PluginHost.Status(_context.Window, "完成。");
    }
}
```

| 调用 | 作用 |
|---|---|
| `ajie.PluginHost.Attach(ctx, "名", DoWork)` | 单按钮模板（接 `btnRun`） |
| `ajie.PluginHost.On(ctx, "btnX", "名", delegate(dynamic app){…})` | 多按钮：一个按钮 → 一次 Run |
| `ajie.PluginHost.Run(win, "名", DoWork)` | 手动调用（不绑按钮） |
| `ajie.PluginHost.Bg(win, delegate {…})` | 后台线程 + 异常自动 `Ui.Error`（**里面别碰控件**） |
| `ajie.PluginHost.OnUi(win, delegate {…})` | 从后台线程更新界面（封送 UI 线程） |
| `ajie.PluginHost.Status(win, "文字")` | 写 `txtStatus` |
| `ajie.PluginHost.Find<T>(win, "name")` | 找控件（找不到 null） |
| `ajie.Ui.Say(win, "…")` · `ajie.Ui.Error(win, ex, "标题")` · `ajie.Ui.Ask(win, "…", ok => {…})` | 非模态提示 / 报错+日志+复制 / 确认 |
| `ajie.Ui.Num(win, "txtX", 默认)` · `Int` · `Text` | 读输入框（空/非法 → 默认） |
| `ajie.Ui.KeepAbove(win)` | 兜底再钉一次置顶（v1.27 起运行时已自动置顶，一般不用调） |
| `ajie.Ui.Progress.Start("名", total)` | 进度窗（§2.8） |
| `ajie.Cfg.Get(ctx, "键", "默认")` · `ajie.Cfg.Set(ctx, "键", 值)` | 配置（`orc\ai\` 下 `<插件名>_config.txt`，key=value） |
| `ajie.Log.Write("文字")` | 写 `orc\logs\plugin-YYYYMMDD.log` |
| `ajie.PluginState`（`Plugin` / `Op` / `StartUtc` / `CommandDepth` / `OpenCount`） | 运行态（诊断 / 看门狗用，一般不用碰） |

---

### 2.8 进度条 / 取消 / 长任务（v1.21）

**循环 ≥ 100 个对象 → 一定要用**（不然 CDR 界面像卡死）：

```csharp
using (var p = ajie.Ui.Progress.Start("批量排版", n))          // 一开始就弹进度窗
{
    for (int i = 1; i <= n; i++)
    {
        if (p.Cancelled) break;                               // 用户点了取消 → 自己 break
        dynamic sh = sel[i];
        /* 做第 i 个 */
        p.Value = i;  p.Step("第 " + i + " / " + n + " 项");      // 进度条 + 文字
    }
    p.Done("完成：共 " + n + " 项");                          // 不写也行：using 结束自动关
}
```

- 不知道总数：`var p = ajie.Ui.Progress.Indeterminate("正在扫描…");`  ｜ 最短：`using (ajie.Ui.Progress.Begin("处理中…")) { … }`
- **进度窗在独立 STA 线程** → CDR 忙时照样刷新、取消按钮照样能点。
- 全成员 **thread-safe、非阻塞**（后台线程里 `p.Value = …` 也行）；同一时刻只有一个进度窗；`Dispose`/`Done`/`Close` 幂等；Esc / ✕ 也能关（等同于取消）。
- **不写也会自动弹**（看门狗）：有插件窗口开着、UI 线程卡 > **1.5 秒** → 自动显示「阿杰 · 正在处理…」转圈窗；UI 恢复 → 自动关；> **20 秒** → 标题变「可能卡住了」。
- **取消只是请求**：杀不了死循环 → 循环里自己查 `p.Cancelled`。不在循环里的长任务，用 `PluginHost.Bg` 跑后台 + 分批回 UI。
- ⚠️ 循环里**别**每次都 `Find` / 改控件文字（太慢）→ 用 `p.Step(...)` 更新进度文字。

---

## §3 阿杰插件 · 完整模板 + 配方库

### 3.1 完整最小模板（复制即用：统计当前页图形数）

**XAML** 用 §2.1 骨架，`MainContent` 里放：
```xml
<TextBlock x:Name="txtStatus" TextWrapping="Wrap" Margin="0,0,0,8"/>
<Button x:Name="btnRun" Content="统计当前页" Style="{StaticResource BigActionBtn}"/>
```

**C#（`xaml.cs代码`）** = §2.2 的 `Attach` + `Toggle` + 下面这个 `Run`（统计场景）：

```csharp
private void Run()
{
    var txtStatus = _context.Find<TextBlock>("txtStatus");
    try
    {
        dynamic app = _context.CorelApp;
        if (app.ActiveDocument == null) { ajie.Ui.Say(_context.Window, "请先打开或新建一个文档。"); return; }
        dynamic doc = app.ActiveDocument;
        object prevUnit = doc.Unit;
        doc.BeginCommandGroup("统计图形");
        bool started = true;
        try
        {
            doc.Unit = corel.cdrUnit.cdrMillimeter;
            int n = (int)app.ActivePage.Shapes.Count;
            if (txtStatus != null) txtStatus.Text = "当前页共 " + n + " 个图形。";
        }
        finally { doc.Unit = prevUnit; if (started) doc.EndCommandGroup(); }
    }
    catch (Exception ex) { ajie.Ui.Say(_context.Window, "执行失败：" + ex.Message); }
}
```

**改造法**：保留 `Attach` + `Toggle` + 关闭/拖拽接线，只改 `MainContent` 控件和 `Run()` 业务。

### 3.2 配方库（按需抄，全部实测/反射核对）

**A. 取对象 / 遍历**
```csharp
dynamic app = _context.CorelApp;
if (app.ActiveDocument == null) { ajie.Ui.Say(_context.Window, "请先打开或新建一个文档。"); return; }
dynamic doc = app.ActiveDocument;
dynamic sel = app.ActiveSelectionRange;                       // 选区
if (sel == null || (int)sel.Count == 0) { ajie.Ui.Say(_context.Window, "请先选择对象。"); return; }
for (int i = 1; i <= (int)sel.Count; i++) { dynamic sh = sel[i]; /* COM 集合 1-based */ }
dynamic shapes = app.ActivePage.Shapes;                        // 当前页全部
for (int i = 1; i <= (int)shapes.Count; i++) { dynamic sh = shapes[i]; }
for (int p = 1; p <= (int)doc.Pages.Count; p++) { dynamic pg = doc.Pages[p]; }  // 所有页

// 递归群组
private void Walk(dynamic shapes, System.Action<object> visit)
{
    int n = (int)shapes.Count;
    for (int i = 1; i <= n; i++)
    {
        dynamic sh = shapes[i];
        visit((object)sh);
        if ((int)sh.Type == 7) { try { Walk(sh.Shapes, visit); } catch { } }   // 7=群组
    }
}
```

**B. 判断形状类型**：`int t = (int)sh.Type;` → 1 矩形 2 椭圆 3 曲线 4 多边形 5 位图 6 文本 7 群组 9 参考线 23 符号 26 预设 27 EPS。`if (t == 6) { dynamic txt = sh.Text; }`。拿不准用 `try { var x = sh.Text; } catch { }`。

**C. 创建图形**（都在图层上，返回 Shape）
```csharp
dynamic layer = app.ActiveLayer;
// 矩形：左,上,右,下（角点！Y 向上 → 上 > 下）；以 (cx,cy) 为中心宽 w 高 h：
dynamic rect = layer.CreateRectangle(cx - w/2, cy + h/2, cx + w/2, cy - h/2);
dynamic ell  = layer.CreateEllipse(cx - w/2, cy + h/2, cx + w/2, cy - h/2, 0, 360, false);
dynamic line = layer.CreateLineSegment(x1, y1, x2, y2);
dynamic txt  = layer.CreateArtisticText(cx, cy, "标题");   // x,y 是落笔点，建后用 CenterX/Y 定位
txt.Text.Story.Font = "微软雅黑"; txt.Text.Story.Size = 36; txt.CenterX = cx; txt.CenterY = cy;
dynamic ptxt = layer.CreateParagraphText(l, t, r, b, "很长的一段文字");
```

**D. 颜色 / 填充 / 轮廓**
```csharp
sh.Fill.ApplyUniformFill(app.CreateRGBColor(255, 0, 0));       // RGB 0~255
sh.Fill.ApplyUniformFill(app.CreateCMYKColor(0, 0, 100, 0));   // CMYK 0~100
sh.Fill.ApplyFountainFill(app.CreateRGBColor(255,255,255), app.CreateRGBColor(109,182,171), 1); // 第3参固定整数1
sh.Fill.ApplyNoFill();
sh.Outline.SetNoOutline();
sh.Outline.Color = app.CreateCMYKColor(0, 0, 0, 100);
sh.Outline.Width = 2;
```

**E. 定位 / 居中 / 对齐**
```csharp
double l = (double)sh.LeftX, r = (double)sh.RightX, t = (double)sh.TopY, b = (double)sh.BottomY;
double cx = (double)sh.CenterX, cy = (double)sh.CenterY;
double pw = (double)app.ActivePage.SizeWidth, ph = (double)app.ActivePage.SizeHeight;
sh.CenterX = pw / 2; sh.CenterY = ph / 2;                      // 页面正中（最稳）
sh.Move(dx, dy);
sh.SetPositionEx(corel.cdrReferencePoint.cdrTopLeft, x, y);
txt.Text.Story.Alignment = 3;                                  // 1左 2右 3中
doc.ClearSelection(); range.CreateSelection();                  // 让用户看到结果
```

**F. 复制阵列 / 跨页**
```csharp
dynamic dup = sh.Duplicate(dx, dy);            // 单形状
var dups = sel.Duplicate(); dups.Move(dx, dy);  // 选区
doc.AddPages(1);
dynamic targetLayer = doc.Pages[2].ActiveLayer;
dups.MoveToLayer(targetLayer);
```

**G. 群组 / 选区**
```csharp
var range = app.CreateShapeRange(); range.Add(sh1); range.Add(sh2);
dynamic grp = range.Group();
sh.CreateSelection(); range.CreateSelection(); doc.ClearSelection();
```

**H. 文本**
```csharp
dynamic txt = sh.Text;                         // 只有 Type==6 才有
txt.Story.Font = "微软雅黑"; txt.Story.Size = 24; txt.Story.Bold = true;
txt.Story.Alignment = 3;                       // cdrCenterAlignment=3
txt.Story.Text = "改成新文字";
int ttype = (int)txt.Type;                     // 0 艺术字 1 段落
bool of = (bool)txt.Overflow;                  // 单数 Overflow
txt.FitTextToFrame();                          // 方法，不是属性
sh.ConvertToCurves();                          // 转曲
```

**I. 导出（最容易翻车，照抄"强类型 + 降级"）**
```csharp
// ① 强类型取文档（不能用 dynamic 调导出）
corel.IVGDocument tdoc = (corel.IVGDocument)(object)app.ActiveDocument;
corel.StructPaletteOptions pal = null;
try { pal = (corel.StructPaletteOptions)app.CreateStructPaletteOptions(); } catch { }
corel.Rect area = null;
try { area = (corel.Rect)app.CreateRect(x, y, w, h); } catch { }
if (File.Exists(path)) File.Delete(path);
corel.ExportFilter f = tdoc.ExportBitmap(path,
    corel.cdrFilter.cdrPNG,                       // 802
    corel.cdrExportRange.cdrCurrentPage,          // 1
    corel.cdrImageType.cdrRGBColorImage,          // 4
    pxW, pxH, dpi, dpi,
    corel.cdrAntiAliasingType.cdrNormalAntiAliasing, // 1
    true, true, false, false,
    corel.cdrCompressionType.cdrCompressionNone,  // 0
    pal, area);
if (f != null) f.Finish();                        // 不 Finish 可能没文件！
bool ok = File.Exists(path);
```
失败逐级降级：① 16 参 + 真调色板 → ② 调色板传 null → ③ 省尾部参数（写到 14 个参数停）→ ④ `corel.StructExportOptions so = app.CreateStructExportOptions(); ...; tdoc.Export(path, filter, range, so);`。
SVG：`tdoc.ExportEx(outFile, corel.cdrFilter.cdrSVG, corel.cdrExportRange.cdrCurrentPage, opts)` → `Finish()`。PDF：`tdoc.PublishToPDF(outFile);`（最简单）。

**J. 导入文件**：`dynamic logo = layer.Import(logoPath);` → Shape，再 `CenterX/Y` 定位。带选项：`layer.ImportEx(path, corel.cdrFilter.cdrAutoSense, opts)` → `Finish()`。

**K. 锁定**：`if ((bool)sh.Locked) sh.Locked = false;` / `sh.Locked = true;`

**L. 页面 / 图层 / 单位**
```csharp
doc.Unit = corel.cdrUnit.cdrMillimeter;    // 3
doc.AddPages(2);
dynamic layer = doc.Pages[1].ActiveLayer;
dynamic newLayer = doc.ActivePage.CreateLayer("切割线");
newLayer.Printable = false; newLayer.Visible = true; newLayer.Editable = true;
```

**M. CQL 按属性选对象**（`FindShapes` 第 4 参 Query，4 参全可省）
```csharp
dynamic found = app.ActivePage.Shapes.FindShapes("", corel.cdrShapeType.cdrNoShape, true, "@type = 'curve'");
dynamic reds = app.ActivePage.Shapes.FindShapes("", corel.cdrShapeType.cdrNoShape, true,
    "@outline.color.rgb[.r = '255' and .g = '0' and .b = '0']");
found.AddToSelection();
app.Evaluate("表达式");                       // CQL 求值/调试
```
常用 CQL：`@name='xxx'`、`@type='curve'`、`@width > {20 mm}`（单位花括号）、`@fill.type='uniform' and @fill.color='red'`、`and/or/not`。

**N. 选文件夹/文件**：文件用 `Microsoft.Win32.OpenFileDialog`；文件夹用 `SHBrowseForFolderW` P/Invoke（成品 `插件_批量导出位图.json` 里有现成 FolderPicker 类），或选文件后 `Path.GetDirectoryName(file)`。

**O. 读输入框（判空+默认+钳范围）**
```csharp
private int ParseInt(TextBox tb, int def)
{
    if (tb == null || string.IsNullOrWhiteSpace(tb.Text)) return def;
    int v; return int.TryParse(tb.Text.Trim(), out v) ? v : def;
}
```

**P. 防连点 / 长任务**
```csharp
private bool _busy;
private void Run()
{
    if (_busy) return;
    _busy = true;
    var btn = _context.Find<Button>("btnRun");
    if (btn != null) btn.IsEnabled = false;
    try { /* 业务 */ }
    finally { _busy = false; if (btn != null) btn.IsEnabled = true; }
}
```

**Q. 文本逐字符操作（今天实测，踩过坑）**
```csharp
dynamic txt = sh.Text;                      // 只对 Type==6 的文字对象
int len = (int)txt.Story.Length;            // 字符数
// ★ Text.Range 是 0 基、右开 → Range(i, i+1) 才是第 i 个字符
dynamic r = txt.Range(i, i + 1);            // TextRange（单字符）
string f = (string)r.Font; double sz = (double)r.Size;
// ❌ Range(1,1) 是空范围：.Font 返回默认 "Arial"，不是第 1 个字符 —— 拿它当基准会全改错！

// 整段设字体 / 字号（对艺术字、段落文字都生效，逐字都变）
txt.Story.Font = "微软雅黑"; txt.Story.Size = 30;

// 判断「是否已统一」必须逐字符扫（混排时 Story.Font 可能 ""、Story.Size≈1.175494e-38 哨兵）
bool uniform = true; string fn = null; double fz = 0;
for (int i = 0; i < len; i++)
{
    dynamic c = txt.Range(i, i + 1);
    string cf = (string)c.Font; double cs = (double)c.Size;
    if (fn == null) { fn = cf; fz = cs; }
    else if (cf != fn || Math.Abs(cs - fz) > 0.01) { uniform = false; break; }
}
// 单字符设值：Range(i,i+1).Font = "..."; Range(i,i+1).Size = 12;

// 编辑态（光标处插入 / 替换选区）
bool editing = (bool)txt.IsEditing;         // Text.IsEditing
dynamic sel = txt.Selection;               // Text.Selection（编辑态才有）
sel.Text = "新文字";                        // 插到光标处 / 换掉选区

// 美术字 ↔ 段落（双向）
txt.ConvertToParagraph();  txt.ConvertToArtistic();
bool overflow = (bool)txt.Overflow;         // 段落文字溢出提示
```

### 3.3 需求 → 抄哪个

| 需求关键词 | 用哪节 |
|---|---|
| 画新东西（背景/文字/边框） | C / D / E / H |
| 批量改对象（尺寸/颜色/转曲/解锁） | A / B / D / H / K |
| 阵列、自动翻页排版 | E / F / L |
| 导出位图 / SVG / PDF | I |
| 按颜色/属性挑对象 | M |
| 导入 logo/表格/素材 | J |
| 外部程序协作（复杂协议） | 读 `05_逆向分析/` + 成品 `插件_巡边切割SMC.json` |

---


# 两条路共用：VGCore API + 避坑 + 自检

## §7 VGCore API 速查

> 命名空间 `Corel.Interop.VGCore`（`using corel = Corel.Interop.VGCore;`）。签名来自 v26/v27 反射（两版一致）。`dynamic` 调用时可选参数可省略。

### 7.1 对象模型

```
Application (app)
 ├─ ActiveDocument / ActivePage / ActiveLayer / ActiveShape / ActiveSelectionRange
 ├─ CreateRGBColor · CreateCMYKColor · CreateRect · CreateShapeRange
 ├─ CreateStructExportOptions · CreateStructImportOptions · CreateStructPaletteOptions
 └─ Optimization · EventsEnabled · Refresh() · Evaluate(cql)
Document (doc)
 ├─ Pages[1..Count] · ActivePage · ActiveLayer · Unit · Resolution · Name · Dirty · PreserveSelection
 ├─ BeginCommandGroup · EndCommandGroup · SaveSettings · RestoreSettings
 ├─ AddPages(n) · ClearSelection() · SaveAs(path,opts) · PublishToPDF(path)
 └─ ExportBitmap(...) · ExportEx(...) · Export(...) · DataFields
Page · Layer · Shape · ShapeRange ── 成员见 §7.2
```

### 7.2 高频成员表

**Application**：`ActiveDocument/ActivePage/ActiveLayer/ActiveSelectionRange/ActiveShape`（最常用）；`CreateRGBColor(r,g,b)` / `CreateCMYKColor(c,m,y,k)`（**永远用工厂**）；`CreateShapeRange()`（空集→Add→Group）；`CreateRect(x,y,w,h)`；`CreateStruct*Options()`；`Optimization/EventsEnabled/Refresh()`（批量改大量对象时临时关，完事 Refresh）；`Evaluate("CQL")`。

**Document**：`Pages[i]` / `Pages.Count`（1-based）；`Unit`（3=毫米）；`BeginCommandGroup("中文名")` / `EndCommandGroup()`（**必须配对**）；`AddPages(n)`；`ClearSelection()`；`ExportBitmap/ExportEx/Export`（**强类型**，见 §3.2-I）；`PublishToPDF(path)`；`SaveAs(path,opts)`；`DataFields.Add(name,format)`。

**Page**：`SizeWidth/SizeHeight`；`SetSize(w,h)`；`Shapes`；`FindShapes(Name,Type,Recursive[,Query])`；`SelectShapesFromRectangle(x1,y1,x2,y2,touch)`；`SelectShapesAtPoint(x,y,unfilled,hot)`；`CreateLayer(name)`；`UnlockAllShapes()`。

**Layer**：`Shapes`；`CreateRectangle(L,T,R,B[,圆角…])`（圆角是 Int32 百分比 0~100）；`CreateRectangle2(x,y,W,H[,r…])`（圆角是 Double 长度）；`CreateEllipse(L,T,R,B[,start,end,pie])`；`CreateEllipse2(cx,cy,r1,r2[,...])`；`CreateLineSegment(x1,y1,x2,y2)`；`CreateArtisticText(x,y,text)`（**x,y 是落笔点**，用 CenterX/Y 定位）；`CreateParagraphText(l,t,r,b,text)`；`Import(path)`→Shape；`ImportEx(path,filter,opts)`→ImportFilter（Finish）；`Visible/Printable/Editable`。

**Shape**：`Type`；`Name`/`StaticID`（稳定 ID）；`LeftX/RightX/TopY/BottomY/CenterX/CenterY`；`SizeWidth/SizeHeight/SetSize(w[,h])`；`Move(dx,dy)`/`SetPosition(x,y)`/`SetPositionEx(refPoint,x,y)`；`Duplicate([dx,dy])`；`Delete()`；`ConvertToCurves()`；`CreateSelection()`；`OrderToFront/Back()`；`MoveToLayer/CopyToLayer(layer)`；`AddToPowerClip(container,cdrTriState)`；`Fill/Outline/Text/PowerClip/Shapes`；`ObjectData[name].Value`。

**ShapeRange**：`Count`/`[i]`（1-based）；`Add(shape)`/`Group()`；`Duplicate([dx,dy])`/`Move`/`MoveToLayer`；`CreateSelection()`/`AddToSelection()`；`ConvertToCurves()`/`Delete()`；`EqualDivide(divisions,gap,group,combine,deleteSource)`；`CreateBoundary(...)`；`FindAnyOfType(cdrBitmapShape)`（params，直接传枚举）；`AlignToPage(...)`；`GetBoundingBox()`；`Sort(...)`。

**Fill / Outline / Text**：`Fill.ApplyUniformFill(color)` / `ApplyFountainFill(c1,c2,1)` / `ApplyNoFill()`；`Outline.SetNoOutline()` / `.Color=color` / `.Width=n`；`Text.Type`（0 艺术字 1 段落）；`Text.Story`（`.Font .Size .Bold .Italic .Alignment .Text .CharSpacing .LineSpacing`）；`Text.Overflow`（bool，单数）；`Text.FitTextToFrame()`（方法）；`Text.FitToPath(shape)`；`Text.Range(start,end)`。

### 7.3 导出专项（最隐蔽）

**为何不能 dynamic**：`ExportBitmap`/`ExportEx` 尾部参数是 COM 接口（StructExportOptions/StructPaletteOptions/Rect），dynamic 经 IDispatch 做 VARIANT 转换 → `未能将调用的参数 1 转换为 ExportBitmap`。三铁律：① 强类型 `corel.IVGDocument tdoc = (corel.IVGDocument)(object)app.ActiveDocument;`；② 尾部可选参数不传 null（传真对象或整段省略）；③ filter 对象只有 `Finish()/Reset()/ShowDialog()`，**没有** `Interlaced/InvertMask` 等属性。
**CS1546**：`so.ExportArea = rect;` 会报 `set_ExportArea(ref Rect)` → 改 `so.set_ExportArea(ref area);`。
**Shape 上没有 Export/ExportBitmap**：位图导出走 `doc.ExportBitmap`；已存在位图形状用 `shape.Bitmap.SaveAs(path, filter, compression)` + `Finish()`。

### 7.4 枚举真值表（反射核对，26/27 一致）

| 枚举 | 关键值 |
|---|---|
| **cdrShapeType** | 0 无 / 1 矩形 / 2 椭圆 / 3 曲线 / 4 多边形 / **5 位图** / **6 文本** / **7 群组** / 8 选区 / 9 参考线 / 14 标注 / 23 符号 / 26 预设 / 27 EPS |
| **cdrTextType** | 0 艺术字 / 1 段落 / 2 艺术字适配 / 3 段落适配 |
| **cdrAlignment**（TextRange.Alignment） | 0 无 / 1 左 / 2 右 / **3 中** / 4 两端 / 5 强制两端 / 6 混合 |
| **cdrUnit** | 0 微米/10 / 1 英寸 / 2 英尺 / **3 毫米** / 4 厘米 / 5 像素 / 7 米 / 14 点 |
| **cdrExportRange** | 0 所有页 / **1 当前页** / 2 选区 |
| **cdrImageType** | 0 黑白 / 2 灰度 / 3 调色板 / **4 RGB** / 5 CMYK / 7 LAB |
| **cdrAntiAliasingType** | 0 无 / **1 普通** / 2 超级采样 |
| **cdrCompressionType** | 0 无 / 1 LZW / 7 ZIP / 8 JPEG |
| **cdrReferencePoint** | 1 上右 / 2 上中 / 3 上左 / 4 中左 / 5 下左 / 6 下中 / 7 下右 / 8 中右 / 9 中 |
| **cdrFilter** | 0 自动 / 769 BMP / **774 JPEG** / **802 PNG** / **1296 DXF** / **1333 PDF** / **1345 SVG** / 1347 SVGZ / 1795 CDR / 2048 TXT |

像素换算：`px = mm / 25.4 * dpi`（A4 宽 210mm @300dpi = 2480px）。

### 7.5 CQL 小抄

`@` 前缀属性（`@type @name @width @fill.type @outline.type`）；对象块 `@fill[.type='uniform' and .color='red']`；单位花括号 `@width > {20 mm}`；颜色 `rgb(255,0,0)` / `cmyk(0,0,0,100)` / `@outline.color.rgb[.r='255' and .g='0' and .b='0']`；逻辑 `and/or/not`；字符串不分大小写；`@type='curve'/'text'/'bitmap'/'group'/'rectangle'/'ellipse'`；调试 `app.Evaluate("...")`。


### 7.6 文本（Text）专项 —— 实测真值，最容易读错 API 的地方

**结构**：`shape.Text`（IVGText）→ `.Type`（0 艺术字 / 1 段落 / 2 艺术字适配 / 3 段落适配）· `.Story`（TextRange，整段）· `.Range(start, end)`（子范围）· `.IsEditing` · `.Selection` · `.Overflow` ·
`.Frame` · `.FitTextToFrame()` · `.ConvertToParagraph()` · `.ConvertToArtistic()` · `.FitToPath(shape)`。

| 项 | 真值（26/27 实测） |
|---|---|
| **`Text.Range(start, end)`** | **0 基、右开**：`Range(i, i+1)` = 第 i 个字符（`i` 从 0 起）。**`Range(1,1)` 是空范围**（`.Text` 空）→ 它的 `.Font` 会返回默认 `"Arial"`、不是任何真实字符的属性！ |
| 单字符属性 | `txt.Range(i, i+1).Font` / `.Size` / `.Bold` … —— 逐字符读、逐字符写 |
| 整段属性 | `txt.Story.Font` / `.Size` / `.Bold` / `.Italic` / `.Alignment`(1左2右3中) / `.Text` / `.CharSpacing` / `.LineSpacing` / `.Length` |
| **混排哨兵** | 一段里字体/字号不统一时：`Story.Font` 可能返回 `""`，`Story.Size` 返回 `1.175494e-38`（float 最小正数）→ **不能拿它们判断「已统一」**；要逐字符扫描（§3.2-Q） |
| 整段设置 | `txt.Story.Font = "宋体"; txt.Story.Size = 18;` → 实测艺术字 / 段落文字、中英混排**逐字符全部生效** |
| 混排设子集 | `txt.Range(3, 7).Font = "Arial"; .Size = 10` → 第 4~7 个字符（0 基 3..6）被改 |
| 编辑态 | `txt.IsEditing`(bool)；`txt.BeginEdit()`；`txt.Selection`（TextRange：`Start`/`End`/`Text`）；`txt.Selection.Text = "…"` 插入/替换；`Selection.Delete()`；`Selection.InsertBefore("…")` / `InsertAfter("…")` |
| 美术字 ↔ 段落 | `txt.ConvertToParagraph()`（0→1，实测）/ `txt.ConvertToArtistic()`（1→0，实测）；`sh.ConvertToParagraphText()` 也有（较老的 API） |
| 溢出 | `txt.Overflow`（**单数**，bool）· `txt.FitTextToFrame()`（**方法**） |
| 转曲 | `sh.ConvertToCurves()`（文字 → 曲线，Type 变 3） |
| 复制属性 | `shape.CopyPropertiesFrom(src, cdrCopyProperties)` —— 返回 bool；`cdrCopyProperties`：`1`=outline color、`2`=outline pen、`4`=fill、`8`=text attrs；**15 = 全 4 项**（实测能复制字体/字号/粗体/填充色）。⚠ 形参类型是 `corel.Shape`，从 dynamic 拿来的 `IVGShape` 直接传会编译报「无法从 IVGShape 转换为 Shape」→ 先 `corel.Shape s = (corel.Shape)obj;` 或手动逐属性复制 |

**安全统一字体字号的模板**（今天的数据深度处理插件就是这么写的）：
1. 基准 = 第一个选中文字对象的**第一个正常字符**（逐字 `Range(i,i+1)`，找到 `Font` 非空且 `0.5 ≤ Size ≤ 5000` 的字符）；
2. 逐字符**快照**（`List<{Font,Size}>`）；
3. 设 `Story.Font / Story.Size`；
4. **逐字符读回验证**（uniform + 都等于基准）；
5. 验证不过 → 按快照**逐字符还原**（失败不留坏格式）；
6. 读不到合理基准 → 直接取消，一个字不动。


---


## §8 避坑清单 + 交付验证

### 8.1 必死坑（命中即失败）

1. **颜色枚举重载** → 只用 `app.CreateRGBColor/CreateCMYKColor`。
2. **`Text.Align` / `cdrAlignType` 不存在** → `Text.Story.Alignment = 3`；居中用 `CenterX/CenterY`。
3. **C# 6+ 语法** → 全部改成 C# 5 写法。
4. **XAML 缺 `xmlns:x`** → 报 `"x" 是未声明的前缀`（行号 = 第一个 x:Name 控件）。
5. **XAML 写 `x:Class` / 事件属性** → 不要写。
6. **渐变第 3 参枚举名** → 写整数 `1`。
7. **`shape.Type` 记反** → 6=文本、7=群组（旧资料写过反）。
8. **`Text.Range(1,1)` 是空范围**（Range 0 基右开）→ 它的 `.Font` 给的是默认 `"Arial"`，不是第 1 个字符 → 拿它当「基准字体」会把全篇文字改错。**用 `Range(i, i+1)`**（§7.6 / §3.2-Q）。
9. **拿 `Story.Font` / `Story.Size` 判「已统一」** → 混排时 `""` 与 `1.175494e-38` 哨兵 → 必须逐字符扫描；改完要逐字符读回验证 + 逐字符快照可还原（§7.6）。
10. **后台线程里调 `Find<T>` / 碰控件** → `InvalidOperationException` 跨线程；若发生在 `finally` 或未捕获 → **护栏拦不住、CDR 闪退**（§2.6 / §8.13）。GUI 更新必须 `Dispatcher.BeginInvoke`。
11. **在插件里用 `Dispatcher.Invoke` 泵消息等待** → v26/27 实测 `PickTool.dll 0xc0000005` 闪退；等待只用 `Thread.Sleep` 小延时（§2.6）。
12. **`Topmost` 层级冲突**（历史踩坑）：置顶策略乱写会让插件窗被 CDR 盖住 / 反向压住主窗 / 自弹提示框被挡成「看不见的模态框」。v1.27 起统一由运行时管理（置顶 + owned window，插件在 Attach 里改 Topmost 也会被拉回）——所以插件里**完全不要碰 Topmost**。
13. **`MessageBox.Show(...)` / `ShowDialog()`** → 模态，挂起 CDR、禁掉主窗 → 用 `ajie.Ui.Say / Ask / Error`（§2.4）。

### 8.2 坐标 / 集合 / 事务

- 坐标是**角点**不是中心+宽高：居中矩形自己算 `cx±w/2`、`cy±h/2`（Y 向上 → 上 = cy+h/2）。
- COM 集合 **1-based**。
- `Shape.Shapes` 只对群组有效 → 判 `Type==7` 或 try/catch。
- `EndCommandGroup` 漏调破坏撤销栈 → try/finally 配平，提前 return 也要先关事务。
- 改过 `doc.Unit` 必须 finally 还原。
- 配置用 `key=value` 纯文本，不用 JSON。

### 8.3 导出专项

见 §7.3。最常见的两个报错：`未能将调用的参数 1 转换为 ExportBitmap`（dynamic + null）、`CS1546 set_ExportArea(ref Rect)`。

### 8.4 数据通道（表格类插件）

- **纯文本剪贴板 CF_TEXT 无法可靠反推表格**（单元格内 Tab 与列分隔 Tab 字节相同）→ 别在错误数据源上调参。
- **正解读 CF_HTML（HTML Format）**：`<td>` 的 `colspan/rowspan` 就是行列结构，`style` 带边框/字体/底色。参考成品 `插件_粘贴表格.json`。
- 表格线宽**按边存**（上/右/下/左各自 pt），不要"每格一个值"污染相邻边；合并单元格的边要按底层网格拆段再画。


### 8.6 面板不要模态

`OnClick` 里 `w.ShowDialog()` 是模态，阻塞 CDR 主线程 → 卡死。改 `w.Show()`（非模态，窗口自带 HwndSource 不依赖 CDR 消息循环）。配 `_openWin` 静态字段防连点 + `w.Tag = core` 防 GC。XAML 里 `Path` 写 `Fill="None"` 会解析失败（Fill 要 Brush）→ 直接省略 Fill。


### 8.9 离线验证流水线（不靠肉眼）

- **反射探针**：写成 `.ps1` 文件再 `powershell -File` 执行（内联 `Add-Type`/`csc` 会被安全策略拦）。核签名最可靠；但"签名对 ≠ 行为对"，行为仍要实机测。
- **逻辑回归**：用 `DynamicObject` 假造 COM 对象图（`TryGetMember/TrySetMember/TryInvokeMember`），让"只有 CDR 里才跑得起来"的生成层离线可测。断言要针对"配置不变式"（如同一边界等宽），不要针对当前某一档的具体表现。
- **冒烟测试**：不能用"进程还活着"判通过（XAML 加载失败弹 MessageBox 后 return，进程照样活）→ 用 Win32 `EnumWindows` 找**可见窗口**并核对标题。
- **离屏渲染**：`Measure(width)` → 取 `DesiredSize` → `Arrange` 到同一尺寸 → 位图用同尺寸；加"亮像素 ≥ N"断言防空白图。

### 8.10 公共自检清单（交付前逐项过）

```
[ ] XAML：根 Window 有 xmlns:x、无 x:Class、四件套齐、机械直角暗黑钛金皮肤（照抄 §2.1 Window.Resources 33 个资源、BigActionBtn 直角主按钮唯一、ModernRadioButton/ModernCheckBox/MechTextBox、ToggleIcon Stroke 绑 Button.Foreground、无 StaticResource 前向引用）
[ ] C#：一个 public 类实现 ajie.IAiPluginBehavior，无参构造
[ ] 无 C# 6+（$"" / ?. / nameof / out var）；无 namespace（阿杰路线）
[ ] 颜色用工厂方法；无 cdrColorType / cdrAlignType / cdrFountainFillBlendType
[ ] 居中用 CenterX/CenterY 或 Text.Story.Alignment=3；渐变第3参整数1
[ ] Find<T> 全部判空；dynamic app = _context.CorelApp;
[ ] BeginCommandGroup/EndCommandGroup try/finally 配平；Unit 改过就还原
[ ] 导出强类型 IVGDocument + 真对象/省略参数 + Finish()
[ ] 全文 try/catch + 中文提示用 ajie.Ui.Say / ajie.Ui.Error（不用 MessageBox）；面向用户文字全中文
[ ] 有后台线程时：后台入口整体 try/catch；后台无 Find/控件访问；finally 里的 UI 操作也走 PostUi(Dispatcher.BeginInvoke)（§2.6）
[ ] 面板用 Show() 非模态；文件名符合时间戳正则（放进去才会显示在列表里）
[ ] 提示/确认/报错用 ajie.Ui.Say / Ask / Error（不用 MessageBox）；长循环用 ajie.Ui.Progress + p.Cancelled
[ ] XAML 不写 Topmost（运行时统一置顶 + owned window 管理）
[ ] 视觉细节（v1.22-l）：模板内无 ElementName、无 Fill="None"、隐式 ScrollBar 在；无 LinearGradientBrush / 切角 Path；主按钮 ContentPresenter 与带 BtnGlow 的 Border 同级（文字无投影）；C# 动态控件已手写深色配色
[ ] 已用真实 XamlReader.Parse 实测通过（`_wpfcheck.exe <插件.json> [out.png]`，见 UI 开发文档 §6）；改模板/资源后必跑
```

### 8.11 常见报错 → 修法

| 报错 | 原因 | 修法 |
|---|---|---|
| `"x" 是未声明的前缀` | XAML 缺 xmlns:x | 根 Window 加 xmlns:x |
| `未能将调用的参数 1 转换为 ExportBitmap` | dynamic 调导出 + null/枚举 | 强类型 IVGDocument + 真对象/省略参数 |
| `CS1546 … set_ExportArea(ref Rect)` | `so.ExportArea = rect` | `so.set_ExportArea(ref area)` |
| `CS0101` 类型重复 | 类名撞了 | 换类名（加业务前缀） |
| `CS1056/CS1525` 莫名语法错 | C# 6+ | 去 `$`、去 `?.`、去 `nameof` |
| `CS0234` | 漏 System.Xml 引用 | csproj 加 System.Xml |
| `CS0656 CSharpArgumentInfo.Create` | 用 dynamic 漏 Microsoft.CSharp | csproj 加 Microsoft.CSharp |
| `未将对象引用设置到对象的实例` | Find 得 null 就用 / 文档为空 | 判空；先判 ActiveDocument |
| 撤销一下全变了 | 没包命令组或没闭合 | try/finally |
| 导出文件不存在/0 字节 | 没调 Finish() | 导出后 f.Finish() + File.Exists 校验 |
| 弹框带 `(行号): error CSxxxx` | 编译失败 | 看行号改语法/签名 |
| 弹框只有中文无行号 | 运行时异常 | 查 §7 签名 / §8 坑 |
| `与 "IVGShape.CopyPropertiesFrom(…Shape…, cdrCopyProperties)" 最匹配的重载… 无法从 IVGShape 转换为 Shape` | dynamic 传来的形状不是 `corel.Shape` | 先 `corel.Shape s = (corel.Shape)obj;` 再传；或手动逐属性复制 |
| 在 CDR 里跑插件报 `未能找到类型或命名空间名称"Newtonsoft"` / `"JObject"` | Newtonsoft 被别的 addon 内存加载 → `Assembly.Location` 空 → CodeDom 缺引用 | 运行时已 addon 目录兜底（§1.8）；自己编 addon 时要引 `Newtonsoft.Json.dll` |
| 在 CDR 进程里 `找不到方法: Newtonsoft.Json.Linq.JToken.ToString(Newtonsoft.Json.Formatting)` | 13.0.0.0 明明有该重载，进程内绑定失败（换进程正常） | 别调 `ToString(Formatting)`；我们改名改成了纯文本级 JSON 改写（AjieRename），避开 |
| `调用线程无法访问此对象，因为另一个线程拥有该对象`（栈里有 `Dispatcher.VerifyAccess` / `FrameworkElement.FindScope` / `AiPluginContext.Find[T]` / `ThreadPoolWorkQueue`） | 后台线程直接调 `_context.Find<T>` 或碰 WPF 控件；若在 `finally` 里抛出则逃进 `AppDomain.UnhandledException` → 进程终止，护栏只弹窗记日志 | 后台线程只做纯逻辑；UI 更新用 `Dispatcher.BeginInvoke` 封送（§2.6）；后台入口整体 try/catch；完整栈看 `orc\logs\error-YYYYMMDD.log` |
| `未能将调用的参数 0 转换为 Import`（栈 `PerspectiveCorrectPlugin.<SaveResult>`，2026-12-23 日志） | dynamic 晚绑定调 `doc.ActiveLayer.Import(path)`，IDispatch 参数转换失败 | 强类型早绑定：`corel.Application capp = (corel.Application)(object)_context.CorelApp; corel.Document doc = capp.ActiveDocument; doc.ActiveLayer.Import(path);` |
| `无法将类型"int"隐式转换为"Corel.Interop.VGCore.cdrUnit"`（`RuntimeBinderException`，dynamic 路径） | dynamic 下 `doc.Unit = 3` 整数赋值，绑定器不做 int→enum 转换 | 写枚举名 `doc.Unit = corel.cdrUnit.cdrMillimeter;` 或 `(corel.cdrUnit)3` |
| `第 N 行：无法将类型"object"隐式转换为"Corel.Interop.VGCore.cdrUnit"`（编译错带行号） | `doc.Unit = <object 表达式>` | `corel.cdrUnit prevUnit = doc.Unit;` 显式类型，赋值/还原都用该变量 |

### 8.12 出错怎么办（分级）

1. 编译失败（带行号）→ 改 C# 语法/签名；XAML 校验失败 → §2.1；运行时异常（中文无行号）→ §7/§8；插件不出现 → §1.3 八条校验 + 文件是否在 orc\ai + 是否刷新；窗口出现按钮没反应 → x:Name 与 Find 名字不一致。
2. AI 产出 → 自检 → （人）结构检查脚本 → 落盘 → 重启/刷新 → 执行 → 报错原文贴回 AI 按 §8.11 改。
3. 把新坑补回本知识库 §8。

### 8.13 崩溃 / 「弹窗点不上」定位法（2026-12-21）

现象：阿杰错误窗弹出，写着「插件出现未处理异常（进程即将终止）」，按钮点不上 / 点了没用，CDR 闪退。

- **别先看弹窗，先看日志**：`Addons\ajie\orc\logs\error-YYYYMMDD.log`。标题为「插件出现未处理异常（进程即将终止）」= `AppDomain.UnhandledException` 路径，**护栏拦不住**，进程必死；「插件运行时出错」= `DispatcherUnhandledException` 已拦下，不会崩。
- **看栈底判断线程**：出现 `ThreadPoolWorkQueue.Dispatch` / `ExecutionContext.RunInternal` / `QueueUserWorkItemCallback` → 后台线程未捕获异常；出现 `AiPluginContext.Find[T]` + `FrameworkElement.FindScope` → 跨线程访问 WPF（§2.6）。
- **弹窗内容取法**：v1.19 起错误窗出现即自动复制完整报告到剪贴板，直接 Ctrl+V；旧版或来不及复制时查日志。
- **修法**：找到栈里自己插件的函数（如 `LanSyncPlugin.DoScan`），把该函数整体包 try/catch，所有 UI 访问改 `PostUi`；`finally` 里的 UI 操作同样要封送。
- **不要**试图在护栏里"把后台线程异常拦下来"——.NET Framework 做不到，只能从插件侧不让异常逃出。


### 8.14 互联网社区避坑补充（JSON 相关，2026-12-21）

> 来源：CorelDRAW Community 官方论坛与 API 文档、中文 CDR COM 实战。专版只收与阿杰 JSON 插件相关的条目，标"待实测"的先做小样验证。

1. **早绑定/晚绑定取舍**：C# 跨版本可用 `dynamic` 晚绑定绕开签名差异，但**导出类 API 禁止 dynamic**（§7.3 已实测会报"未能将参数 1 转换为 ExportBitmap"）。Python `win32com` 用 `Dispatch()` 晚绑定，别用 `gencache.EnsureDispatch()`。
2. **`Curve.PutCurveInfo` 只对真正的曲线生效**：参数是艺术字/文本 shape 时直接调用会失败，要先 `sh.ConvertToCurves()`。
3. **`GetCurveInfo`/`PutCurveInfo` 签名跨版本变了**：X6 是 `CurveElement[]`，2021+ 变成 `System.Array`，API 文档写的是旧版签名，照抄会编译不过。
4. **文字字号/字体只写 `Text.Story.Size`/`Text.Story.Font`**：`Text.Size`、`Text.FontProperties.Size` 是只读，赋值报错。
5. **`ActiveTool` 可读不可写**：切换工具用 `ActiveToolStateGuid`（社区示例取色器 GUID `c109a053-50ab-4943-8edc-d374ec153e7e`），别按老帮助文档写 `ActiveTool = cdrToolEyeDropper`（枚举里没这值，静默无效）。
6. **F8 重置工作区前先备份**：位置 `%APPDATA%\Corel\CorelDRAW Graphics Suite <版本>\Draw\Workspace`。F8 会清掉用户所有自定义，别当成"无代价的刷新手段"。
7. **32/64 位 Addons 目录不同**：`Programs\Addons` vs `Programs64\Addons`（§0.2 已按 64 位给路径），多版本机器上装错目录 = 插件"装了但找不到"。
8. **诊断用 `CheckAccess()` / `VerifyAccess()`**：在怀疑跨线程处用**目标对象自己的 Dispatcher** 判断，`lock` 不能让 WPF 控件变线程安全。
9. **不要在 Dispatcher 回调里 `Wait()` 自己**：`DispatcherOperation.Wait()` 在执行的 UI 线程上直接抛 `InvalidOperationException`（防死锁）→ 一律 `BeginInvoke` 不等待。
10. ⚠️ **渐变填充参数个数待实测**：中文实战说五参数（起点色/终点色/类型/角度/步数），本库 §7.2 是三参数且实测可用 → 两种都做小样再定，别直接替换现有配方。


### 8.15 备用资料二次提炼（JSON 相关，2026-12-21）

> 来源：「秋裤如果不够就用这个」目录二次筛选。只保留与阿杰 JSON 插件直接相关的 3 组。
> ⚠️ 该目录里旧结论（`Text.Align=1` 居中、`shape.Type` 6/7 写反）**已被本库 §7.4/§7.6 纠正，不要回退**。

**A. 导出过滤器真值（补 §7.4，直接可用）**

| 用途 | 枚举值 | 备注 |
|---|---|---|
| PNG | `cdrPNG` = **802** | `CompressionNone` + `Transparent=true` 透明底 |
| JPEG | `cdrJPEG` = **774** | `CompressionJPEG` = 8 |
| SVG | `cdrSVG` = **1345** | `ExportEx` 或 `Export` |
| PDF | `cdrPDF` = **1333** | 或 `doc.PublishToPDF(path)` 最简单 |
| DXF | `cdrDXF` = **1296** | 切割机常用 |
| CDR | `cdrCDR` = **1795** | 另存为 |

像素换算：`px = mm / 25.4 * dpi`（A4 宽 210mm @300dpi → 2480px）。

**B. 文件命名坑（补 §1.5）**

目录列表只扫 `^\d{8}_\d{6}_\d{6}\.json$`（即 `yyyyMMdd_HHmmss_ffffff.json`）。自定义名（如 `插件_智能排版.json`）**能运行但不会出现在插件列表里**——"放了却看不到"先查文件名。

**C. 从 Excel/WPS 读结构化表格（补 §8.4）**

外部 COM 直接读源：`Excel.Application` / **`ET.Application`（WPS 表格 ProgID）**；用 `Range.MergeArea` 读合并单元格、`Row`/`Column` 读行列索引、`Left`/`Top`/`Width`/`Height` 读**真实几何位置**（列宽对得上的关键）、`Borders.LineStyle`/`Font.Name`/`Font.Size`/`Interior.Color` 读样式。原则是**行列结构读出来，不猜**。


### 8.16 UI / XAML 必坑（2026-12-24 机械直角定稿 · 24 条速查）

> 逐条详解、整壳重建 SOP、离线校验工具、试错编年史见桌面 `CDR插件知识库\UI开发文档_避坑指南_机械直角暗黑钛金_20261224.md`。

1. **属性与属性元素互斥**：同元素既有 `Effect="…"` 又有 `<Border.Effect>` → 报 `已对"Border"设置"Effect"属性`；`Background`/`BorderBrush`/`BorderThickness`/`Style` 同理。删属性元素。
2. **属性元素必须在内容子控件之前**：`<Grid.RowDefinitions>`/`<Grid.ColumnDefinitions>` 写在子控件后 → 报 `已对"Grid"设置"Children"属性`。
3. **标记扩展花括号平衡**：`ToggleIcon` 的 `Stroke="{Binding Foreground, RelativeSource={RelativeSource AncestorType={x:Type Button}}}"` 必须是 **3 个右花括号 `}}}`**；少一个报 `规则中的意外标记"None"`。
4. **模板内禁 `ElementName`**：自定义 `ControlTemplate`（尤其带 `Popup`）用 `ElementName` → `XamlReader.Parse` 阶段 NRE（无行号）；改 `RelativeSource TemplatedParent` / `TemplateBinding`。
5. **`Path` 不写 `Fill="None"`**（Fill 要 Brush）→ 省略 `Fill`，只写 `Stroke`。
6. **根元素**：`xmlns` + `xmlns:x`；禁 `x:Class` / `Click=` / `Topmost`；`{StaticResource}` 只用存在的 key 且先定义后引用（`BasedOn` 同）。
7. **换肤必须整壳重建**（见 §2.1 铁律）：保留全部 `x:Name` 与同层浮层（如 `ProgressContent`），整壳后全量比对 x:Name 列表。
8. **删按钮本地视觉属性**（`Background/Foreground/BorderBrush/BorderThickness/Cursor`），否则样式悬停触发器被压住；`DynamicResource`→`StaticResource`、`BtnStyle`→`BigActionBtn`、裸 `Button` 补 `GhostBtn`、`CornerRadius`→0、`CardShadow` 卡片拍平。
9. **主按钮文字不带投影**：模板用 `<Grid x:Name="root">`，带 `BtnGlow` 的 `Border x:Name="bd"` 与 `ContentPresenter` **同级并列**（文字不在发光 Border 内）；禁用态改 `root` 的 `Opacity`。
10. **深色控件模板已内置**：`MechComboBox` / `MechComboBoxItem` / `ModernCheckBox` 自带深色 `ControlTemplate`，`Window.Resources` 末尾有隐式 `ScrollBar` 深色样式（10px、滑块 `#4A5560`、悬停/拖动金 `#D6B46A`）——**不要另写模板**，也不要退回纯 Setter。
11. **全部直角、全部纯色**：无切角 `Path`、无 `LinearGradientBrush`、`CornerRadius` 全 0；`MechGradient`/`PanelGradient` 是纯色 `SolidColorBrush`（key 名保留，引用处不用改）。
12. **C# 动态控件手写深色配色**：`new Border/TextBlock/ListBox/TextBox` 等无样式兜底 → 底 `#1A1F25`、边 `#2A3038`、主字 `#EDEFF2`、辅字 `#8B949E`、金 `#D6B46A`、错误 `#F87171`、成功 `#4ADE80`。
13. **`ajie.Ui.Say(Window, string)` 第 2 参是 string**：批量 `MessageBox.Show`→`Say` 后全量 grep 核对，别留下 `Say(_context.Window, _context.Window)`（报 `参数 2: 无法从"System.Windows.Window"转换为"string"`）。
14. **必须真实解析验证**：`_wpfcheck.exe <插件.json> [out.png]`（.NET 9 WPF，真实 `XamlReader.Parse` + 离屏渲染）；批量脚本先备份、用 `str.replace` 不用 `format` 处理 XAML、不做全局 `}}`→`}` 替换、改完全量实测 + 抽图核对视觉。
15. **COM 调用一律强类型，别用 dynamic**（2026-12-23 日志）：`未能将调用的参数 0 转换为 Import`（dynamic 调 `ActiveLayer.Import`）→ 用 `corel.Application capp = (corel.Application)(object)_context.CorelApp; corel.Document doc = capp.ActiveDocument; doc.ActiveLayer.Import(path);`；`无法将类型"int"/"object"隐式转换为 cdrUnit` → `doc.Unit = corel.cdrUnit.cdrMillimeter;`（或 `(corel.cdrUnit)3`）、`corel.cdrUnit prev = doc.Unit;` 显式类型。
16. **调外部 exe**（2026-12-23 日志 `APP.exe 识别超时（120 秒）`）：启动前 `File.Exists` 判 exe，找不到用 `ajie.Ui.Say` 中文提示；`WaitForExit(ms)` 返回 false 时先 `try { p.Kill(); } catch { }` 再抛 `TimeoutException("…超时（N 秒）")`；超时值给大图留余量。
17. **报错日志解读**（`orc\logs\error-YYYYMMDD.log`）：`XAML 校验失败：…` → XAML 坑；`第 N 行：…` → C# 编译错；中文短句无行号 + `AIPluginLauncher.<RunAsync>` 栈顶 → 插件自身业务异常（如「文件不存在。」，查依赖文件路径）；栈含自己方法名 + `RuntimeBinderException/ArgumentException` → 已捕获的插件内部异常（不崩）；标题「插件出现未处理异常（进程即将终止）」→ 见 §8.13。

## §9 交付作业流程（人 + AI 协作）

### 9.1 路线 A（阿杰 JSON）

1. AI 按 §0 选路线 → 产出 JSON → 按 §8.10 自检。
2. （人）`python tools/check_plugin.py xxx.json` 跑结构检查 → 通过再落盘。
3. 复制到 `<在用版本>\Programs64\Addons\ajie\orc\ai\` → 重启 CDR 或点「刷新」→ 打开执行。
4. 报错把**原文整句**（行号最关键）贴回 AI → 按 §8.11 定位改。
5. 修好保留旧版本（文件名带时间戳，归档到 `04_历史与作废/`），把新坑补回本知识库 §8。


## §10 需求模板与 AI 反问

### 10.1 需求模板（给人填空）

```
用上面的规范写一个 CorelDRAW 插件：
【插件名】……
【功能】……（1~3 句：对什么对象做什么）
【操作对象】选中的图形 / 当前页 / 整个文档
【界面】……（需要哪些输入框/下拉框/勾选框，默认值）
【结果】……（改原对象 / 复制 / 新建；完成后提示什么；是否导出文件）
【其它】……（单位、DPI、固定文案；是否要记住上次输入）
```

### 10.2 AI 该反问用户的 6 个问题（需求不清时）

1. **操作对象**：选区 / 当前页 / 整个文档？没选区时怎么办？
2. **参数**：每个输入框的中文文案 + 默认值 + 范围。
3. **结果**：改原对象还是复制/新建？要不要保留原件？完成后提示什么？
4. **单位 / 导出**：毫米还是像素？导出 DPI？
5. **版本**：只保证日常在用的版本（以探测为准）就行吗？

### 10.3 术语表

| 词 | 意思 |
|---|---|
| 阿杰 | 原「秋裤工具箱」改名 + 自研运行时：`Addons\ajie\ajie.dll`（命名空间 `ajie.*`）+ `AjieHost.dll` 工具栏/设置窗 |
| `orc\ai` | 阿杰插件 JSON 目录 |
| `AiPluginContext` | 阿杰插件上下文（Name/Window/SourceFile/CorelApp/Find/Close） |
| 元控件四件套 | `btnToggle`/`ToggleIcon`/`btnClose`/`MainContent` |
| 命令组 | `BeginCommandGroup`…`EndCommandGroup`（一批操作=一次撤销） |
| 裸本体 / 包装形态 | 3 键 JSON / 12 键生成记录包装 |
| CQL | Corel Query Language，`FindShapes(..., Query)` 的查询语言 |
| 转曲 | `ConvertToCurves()`：文字→曲线 |


### 10.4 专版说明与修订记录

- **来源**：从 `CDR插件开发_AI完整知识库_阿杰版_20261220.md` v1.6（1315 行）拆出，保留 §0.2/§0.3、路线 A 全部（§1–§3）、§7 VGCore API、§8 中与 JSON 插件相关的条目、§9.1 交付流程、§10 需求模板。
- **剔除**：路线 B 全部（§4–§6、§9.2）、§8.5 独立 addon 安装陷阱、§8.7 bat 全限定、§8.8 可复现构建，以及 §8.14/§8.15 中仅对独立插件有意义的条目（跨版本编译、外部 COM 启动、`#import` 符号重名、STA、取运行中 CDR 两种方式、编译引用集、事件订阅、外部 EXE 协作）。
- **同步**：完整版与专版各自独立维护；改坑时两处都要更新，或注明以哪份为准。
- **v1.6（2026-12-21）**：按完整版 v1.6 拆出专版，章节号沿用完整版便于对照。
- **v1.21（2026-12-22）更新整理**：① 抬头/基线更新（ajie.dll 57 KB / AjieHost 119 KB / V.txt 1.21）；② 新增 **§2.7 薄 SDK 速查**、**§2.8 进度条/取消/长任务**；③ §2.4 改用 `ajie.Ui.Say / Ask / Error`；④ §2.1 骨架去掉 `Topmost`、§2.5 / §8.1 / §8.10 增补（Topmost、MessageBox、进度）；⑤ §1.8 补 v1.20/v1.21；⑥ §1.9 修掉过时的「940px 上限」说法。

---

- **v1.22-c（2026-12-23）· 本文件同步 v1.24~v1.27 运行时行为**：窗口层级策略最终版（Topmost=true + owned window）、工具栏裁切修复、基线 `V.txt=1.27 ajie`（`AjieHost.dll` 156,672 B / `ajie.dll` 60,928 B）。色彩补偿助手迭代到 v3.0（20 档候选）为独立插件 JSON，不影响运行时。
- **v1.22-d（2026-12-24）· 按成品插件与构建产物校准版本基线**：抬头实测基线、§0.2 路径探测、§1.8 版本沿革中残留的旧版本号/体积（`1.19`/`1.21`、`ajie.dll` 约 32 KB、`AjieHost.dll` 约 116~123 KB）统一更正为 `V.txt=1.27 ajie`、`ajie.dll` 60,928 B、`AjieHost.dll` 156,672 B（以 `_build_sdk/v20/ajie.dll` 与 `_build_host_ajie/AjieHost_v22.dll` 实测为准）；§0 抬头与 §1.8 明确窗口策略旧说法作废。核对最新版成品插件（色彩补偿助手 v3.0、对齐排版 SDK 版）用到的 `ajie.PluginHost/Ui/Cfg` API，§2.7 薄 SDK 速查已全部覆盖，配方无需新增。**文件名沿用 v1.22 以保引用稳定，内容基线为 v1.27。**
- **v1.22-e（2026-12-24）· 皮肤单套化：删除默认浅色，统一暗黑钛金**：§2.1 标准骨架由 `#6db6ab`/圆角 10 浅色版替换为暗黑钛金（`PanelGradient`/`MechGradient`、`#D6B46A` 金色点缀、圆角 ≤2、`Window.Resources` 内置 `BigActionBtn`/`MechTextBox`），元控件四件套名称不变；§8.10 自检项、附录 B 定位同步改为「唯一默认皮肤」；独立皮肤卡 `图标提示词_皮肤要点_阿杰JSON插件_20261223.md` 一并去掉「默认浅色/点名才用」说法。此后所有插件只出暗黑钛金一套，不再有浅色分支。

- **v1.22-f（2026-12-24）· 默认皮肤定稿为「机械直角暗黑钛金」**：§2.1 标准骨架升级为「解锁对象」原版机械切角风（`BgDark` 金边外框 + `CardGlow`、`GridPattern` 网格底纹、`HazardStripe` 警示斜纹、四角 14px 金色角标、`ModernRadioButton`/`ModernCheckBox` 八边形切角、`BigActionBtn` 48px 直角发光主按钮、`CloseButtonStyle` 红底白叉悬停），内置完整 33 个资源（补齐 `ModernCheckBox`/`GhostBtn`/`DangerBtn`/`MechComboBox` 等原附录 B 提及但未给代码的样式）；明确为全库唯一默认皮肤（无需点名即用），禁用不存在的旧样式 key（`MechCheckBox`/`MechRadio`/`MechSwitch` 等）；附录 B、§8.10 同步，§2.2/§3.1 示例中的 `MessageBox.Show` 残留改为 `ajie.Ui.Say`；线上 `orc\ai` 20 个插件已按此皮肤批量换肤。单文件精简皮肤卡见桌面 `CDR插件知识库\暗黑钛金皮肤卡_阿杰JSON插件_精简实用版.md`。

- **v1.22-g（2026-12-24）· 修复换肤引发的 XAML 加载失败，资源字典改为纯实测安全结构**：线上 20 插件曾因自定义下拉框模板（内嵌 `<Popup>`/`ElementName` 绑定）在 `XamlReader.Parse` 阶段报空引用 NRE 全挂；现 §2.1 与附录 B 的 33 个资源统一改为：25 个「解锁对象」原版实测资源原文 + 8 个纯 Setter 样式（`ModernCheckBox`/`GhostBtn`/`DangerBtn`/`MechTextBox`/`MechComboBox`/`MechComboBoxItem`/`Card`/`MechProgressBar`，均不含自定义 ControlTemplate）。严禁在 `MechComboBox` 上补写内嵌 `Popup` 的模板。
- **v1.22-h（2026-12-24）· 修复换肤补外观引入的属性/属性元素冲突**：线上 `20260715_165434_947592.json`（查找颜色）外框 `<Border>` 被补了 `Effect="{StaticResource CardGlow}"`，但原正文里仍留着 `<Border.Effect><DropShadowEffect .../></Border.Effect>`，XamlReader 报『已对 Border 设置 Effect 属性』；已删除该属性元素块并保留统一外框发光，其余 19 个插件全量扫描无同类冲突。§2.1 新增「属性与属性元素互斥铁律」；同时更正 v1.22-g 说明：`GhostBtn` 为纯 `Border + ContentPresenter + Triggers` 模板（悬停金边 `#D6B46A`），其余 7 个补充样式为纯 Setter 无模板。
- **v1.22-i（2026-12-24）· 线上 20 插件全部整壳重建为「解锁对象」同款外观**：此前只有「解锁对象」是完整机械切角外壳，其余 19 个仅补了金边属性（半成品）。现已对 19 个插件按 §2.1 骨架整壳重建：统一 `Border`(BgDark+金边+CardGlow) + `GridPattern` 网格底纹 + 标准 `TitleBar`（金竖条 + 「阿杰-xxx」+ QQ:1400000222 + 标题栏按钮）+ `PanelGradient`/`BorderTech` 面板 + 行 6 `HazardStripe` + 四角金角标；`MainContent` 原样入面板（Margin 18,20,18,20），旧标题栏/品牌色细条删除、CardShadow 卡片拍平、小节标题（无 x:Name、FontSize≥18、带 FontWeight）统一转「金竖条 + 20 号粗体」；裸 Button 补 `GhostBtn`、`DynamicResource` 改 `StaticResource`、`BtnStyle`→`BigActionBtn`、按钮本地视觉属性全删（悬停变色生效）；`3d建模` 的 `ProgressContent` 进度浮层保留并与 `MainContent` 并列。C# 未改，逻辑 x:Name 全保留（仅新增 TitleBar），全量静态复核 0 问题。备份：工作区 `_backup_ajie_plugins_pre_reshell_20261224_192253`。
- **v1.22-j（2026-12-24）· 全皮肤去切角改直角**：按用户要求把机械切角风格里的切角全部改为直角——`BigActionBtn` 模板删除右上/左下两个 `BgPanel` 三角 `Path`（改为纯矩形金渐变 + 1px 浅金边 + 外发光），`ModernRadioButton` 外框由八边形 `Path`（`M4,0 L20,0 L20,16 L16,20 L0,20 L0,4 Z`）改为 20×20 直角 `Rectangle`（选中仍金边发光 + 8×8 金块）；`CornerRadius` 一律 0，风格统称由「机械切角暗黑钛金」改称「机械直角暗黑钛金」。线上 20 个插件、皮肤卡、两份知识库、预览 HTML 已同步。
- **v1.22-k（2026-12-24）· 去渐变改纯色**：按用户要求把所有渐变去掉——`MechGradient` 由 `LinearGradientBrush`(#8A6A2F→#D6B46A) 改为 `SolidColorBrush` #D6B46A，`PanelGradient` 改为 `SolidColorBrush` #14181D，老私有 `BrandGradient` 也改纯色 #D6B46A（key 名全部保留，所有引用无需改）；主按钮、标题栏金竖条、小节标题金竖条、单选指示块、面板底色全部变为纯色。线上 20 插件、皮肤卡、两份知识库、预览 HTML 已同步。
- **v1.22-l（2026-12-24）· 深色滚动条 / 下拉框 / 勾选框 + 主按钮去文字投影**：① `BigActionBtn` 模板把 `ContentPresenter` 移出带 `BtnGlow` 的 `Border`，改为同级并列（`Grid x:Name="root"`），文字不再被 `DropShadowEffect` 投出阴影，禁用态改由 `root` Opacity 控制；② `MechComboBox` 与 `MechComboBoxItem` 重写为深色模板（`#1A1F25` 底、`#2A3038` 边、金箭头、`Popup` 下拉 `#14181D` 金边、项悬停 `#2A3038`/选中 `#3A3220`+金字）；③ `ModernCheckBox` 重写为深色模板（20×20 直角方框 `#0B1116` + 金描边 + 金色对勾 `M4,10 L8,14 L16,6`）；④ `Window.Resources` 末尾追加隐式 `ScrollBar` 深色样式（10px、滑块 `#4A5560`、悬停/拖动 `#D6B46A`，含横竖两向）；⑤ 本机新建 `_wpfcheck`（.NET 9 WPF）用真实 `XamlReader.Parse` 实测 20 个插件全部解析通过并渲染截图核对；备份 `_backup_ajie_plugins_pre_comboscroll_20261224_194944`。
- **v1.22-m（2026-12-24）· UI 定稿资料整理：新增《UI 开发文档 & 避坑指南》**：新建桌面 `CDR插件知识库\UI开发文档_避坑指南_机械直角暗黑钛金_20261224.md`（§0 投喂话术、§1 视觉规范/资源清单、§2 自包含骨架、§3 C# 骨架、§4 24 条 UI 必坑、§5 整壳 SOP、§6 `_wpfcheck` 校验工具、§7 试错编年史、§8 自检、§9 资产备份）；本库新增 §8.16 UI/XAML 必坑速查；附录 B 过时描述修正（`MechGradient`/`PanelGradient` 为纯色、`BigActionBtn` 纯色直角无切角、`ModernCheckBox`/`MechComboBox` 深色模板、`MechProgressBar` 纯 Setter）；§8.10 自检清单补 2 项；皮肤卡升级为 11 条自检并新增 §七 报错速查表；README 同步。
- **v1.22-n（2026-12-24）· 扫描报错日志（12-23 / 12-24）补充避坑**：日志中 12-24 条目全部已在册（Say 重载、Grid Children、Border Effect、花括号、模板 NRE）；新增 12-23 透视矫正 / 离线OCR 调试期三类坑——`未能将调用的参数 0 转换为 Import` 与 `int/object → cdrUnit` 两条（dynamic 晚绑定调 COM，改强类型 `corel.Document`/`corel.cdrUnit` 早绑定）、`APP.exe 识别超时（120 秒）`（外部 exe 先判存在、超时 Kill + 中文提示）；§8.11 表加 3 行，§8.16 加第 15~17 条（含报错日志四类读法）；UI 开发文档升为 26 坑（新增坑 25/26 + 日志解读附节 + 编年史 12-23 行 + 自检 1 项）；皮肤卡 §七 加 3 行。

## 附录 A · 插件操作步骤（用户侧）

**装在哪**：addon 在 `...\27\Programs64\Addons\ajie\`（`ajie.dll` 运行时 + `AjieHost.dll` 宿主 + `AppUI.xslt` + `Newtonsoft.Json.dll`）。
**插件 JSON：`...\Addons\ajie\orc\ai\`** —— 文件名必须是时间戳 `yyyyMMdd_HHmmss_ffffff.json`（放对才会出现在列表里）。
其它文件：`orc\assembly-radial-menu.json`（工具栏显示勾选）· `orc\ajie-ui.ini`（窗口位置）· `orc\logs\`（日志）· `orc\ai\<插件名>_config.txt`（插件自己的配置）。

**界面**：
- 工具栏一行纯文字：`阿杰 │ 插件1 插件2 …`（排不下自动收成「＋N」，点开有菜单）；点**插件名** = 运行（已开着 → 激活旧窗）；点**阿杰** = 打开设置窗。
- 设置窗：勾选显示/隐藏 · 运行 · 改名（**Shift+点改名 = 编辑代码**）· 删除 · 导入插件 · 新建插件 · 刷新 · 修复卡住 · 二级菜单… · 打开目录。
- 二级菜单：把几个插件塞进「常用 ▾」下拉（底部「二级菜单…」里配，编辑窗两栏穿梭 + ↑↓ 排序）。

**运行逻辑（点插件名之后）**：
1. `ajie.AIPluginLauncher.RunAsync(json 路径)` → 读 JSON → 校验（预检 + XAML 解析 + CodeDom 编译，按源码 SHA1 缓存，二次毫秒级）
2. `XamlReader` 建窗（v1.27：Topmost=true + 挂为 CDR 主窗 owned window → 点 CDR 也不躲到后面）→ 反射找实现 `ajie.IAiPluginBehavior` 的类 → `Attach(context)` → `Show()`（已开同插件 → 激活旧窗）
3. 插件窗口 / CDR 主窗互不阻塞；插件在后台线程跑 → UI 更新必须 `Dispatcher.BeginInvoke`（或用 SDK 的 `PluginHost.OnUi`）
4. 出错：护栏判「是不是插件的错」→ 是 → 弹阿杰错误窗（**出现即自动复制报错报告**）+ 写 `orc\logs\error-YYYYMMDD.log`；不是 → 不拦
5. 插件没写进度条但操作 >1.5s → 自动弹「阿杰 · 正在处理…」；>20s → 「可能卡住了」；UI 恢复自动关

**卡住怎么办**：
1. Esc（退出文字编辑态）→ 设置窗「修复卡住」（诊断 + 分项修 + 报告自动进剪贴板）→ 还不行先另存文档再重启 CorelDRAW
2. 查日志 `orc\logs\error-YYYYMMDD.log`；弹窗来不及看时也查它

**卸载**：删 `Addons\ajie` 文件夹 → 重启 CDR（必要时 F8 重置工作区）。

---

## 附录 B · 图标提示词 + 机械直角暗黑钛金皮肤规范（唯一默认皮肤）

**图标**：给 `名称` 自动配 1 个 Segoe UI/Emoji 图标放最前（如 `🖨 批量打印`），同类不重复，不用图片文件。推荐表：
排版 ▦ · 批量 ⇄ · 文字 🅰 · 导出 💾 · 打印 🖨 · 导入 📂 · 颜色 🎨 · 裁切 ✂ · 尺寸 📐 · 编号 🔢 · 查找 🔍 · 替换 ⇄ · 群组 ⧉ · 锁 🔒/🔓 · 图层 🗔 · 网络 🌐 · 图片 🖼 · 表格 ▦ · 3D ⬢ · 设置 ⚙ · 统计 📊 · 清理 🧹 · 复制 ⧉ · 警告 ⚠ · 解锁 🔓

**皮肤「机械直角暗黑钛金」**（**全库唯一默认皮肤：生成任何插件都必须用这套，不用等用户点名**；完整可复制 XAML 骨架与全部样式代码见 §2.1 标准骨架，原型为线上「阿杰-解锁对象」原版风格）：

- **色板 key（14 个 SolidColorBrush，`Window.Resources` 已定义，可直接 `{StaticResource}`）**：
  `BgDark`（#0B0D10 外框底）· `BgPanel`（#14181D 标题栏/轨道底）· `BgElevated`（#1A1F25 控件底）· `BgHover`（#212730）· `BgPress`（#2A3038）· `BorderTech`（#2A3038 边框）· `TextLight`（#EDEFF2）· `TextMuted`（#8B949E 辅助字）· `TextDim`（#5A626D）· `MechColor`（#D6B46A 香槟金点缀）· `MechDeep`（#8A6A2F 深金）· `MechLight`（#F0D9A8 浅金选中字）· `Danger`（#DC2626）· `Success`（#22C55E）。
  ⚠️ 字典里**没有** `Warning`、`Info`、`BrandColor`、`TextGray` 这几个 key（老插件内部别名不要写进新插件），警示色需要时直接用 `#F59E0B` 字面值。
- **纯色/发光/底纹资源**：`MechGradient`（**纯色** #D6B46A，key 名保留）· `PanelGradient`（**纯色** #14181D，key 名保留）· 发光投影 `GlowSoft` / `CardGlow` / `BtnGlow`（DropShadowEffect）· 底纹画刷 `GridPattern`（22px 网格）/ `HazardStripe`（8px 金黑警示斜纹，配 `Height="6"` 的 Rectangle 使用）。
- **样式 key（12 个 Style，照抄原名，只准用这些）**：
  `TitleBarButtonStyle`（btnToggle 用，32×32，悬停深灰金图标）· `CloseButtonStyle`（btnClose 用，悬停红底白叉）· `ModernRadioButton`（直角方框单选框，选中发光）· `ModernCheckBox`（**深色模板**勾选框：20×20 直角方框 `#0B1116` + 金描边 + 金勾，文字/指针随之）· `BigActionBtn`（48px 高**纯色直角**主按钮：`#D6B46A` 纯色底 + `#F0D9A8` 1px 边 + 金发光，**主按钮唯一**；文字不带投影）· `GhostBtn`（32px 深底直边次按钮，Border 模板悬停金边浅金字，无 Popup 等复杂结构）· `DangerBtn`（红边危险按钮）· `MechTextBox`（输入框样式）· `MechComboBoxItem`（**深色模板**下拉项：悬停 `#2A3038` / 选中 `#3A3220` + 金字）· `MechComboBox`（**深色模板**下拉框：`#1A1F25` 底、`#2A3038` 边、金箭头、`Popup` 下拉 `#14181D` 金边）· `Card`（Border 分组面板样式）· `MechProgressBar`（10px 进度条，纯 Setter 用系统模板）。
  - **深色模板现状（v1.22-l）**：`MechComboBox` + `MechComboBoxItem`、`ModernCheckBox` 现已内置深色 `ControlTemplate`（下拉框 `Popup` 用 `RelativeSource TemplatedParent` 绑定，**不写 `ElementName`**），`Window.Resources` 末尾有隐式 `ScrollBar` 深色样式（10px 细条、滑块 `#4A5560`、悬停/拖动变金），全部 20 个插件已用真实 WPF `XamlReader.Parse` 实测通过；`MechProgressBar` 仍为纯 Setter（用系统默认进度条模板，配色已深色）。**铁律**：模板内禁止 `ElementName` 绑定（历史 NRE 根因），改完模板必须实测解析。
  ⚠️ **禁止写这些不存在的样式 key**：`MechCheckBox`（正确名是 `ModernCheckBox`）、`MechRadio`（正确名是 `ModernRadioButton`）、`MechSwitch`、`MechTabControl`、`BaseBtn`、`TitleBtn`、`MechSlider` —— 这些 key 在 §2.1 字典里不存在，`{StaticResource}` 找不到会直接报 XAML 加载异常。
- **结构与装饰规则**：
  1. `Window.Resources` 直接整段照抄 §2.1（共 33 个资源），不要删减、不要改名、不要调整定义先后顺序（`BasedOn` 与 `StaticResource` 都要求先定义后引用）。
  2. 外框 `Border`：`Background="{StaticResource BgDark}"`、`BorderBrush="{StaticResource MechColor}"`、`BorderThickness="1"`、`Effect="{StaticResource CardGlow}"`、直角无圆角；内层卡片 `PanelGradient` + `BorderTech` 边框 + 顶部 6px `HazardStripe` 斜纹 + 四角 14px 金色 Path 角标（角标 Path 与内层 Border 必须在同一个 Grid 里才压得住角）。
  3. 标题栏高 34、底色 `#0F1216`、左置 4×14 `MechGradient` 竖条 + 12px 粗体标题；标题栏建议给 `x:Name="TitleBar"` 方便拖拽。
  4. 全部直角（无切角、无圆角，CornerRadius 一律 0）；金色用于竖条、边框、角标、选中态，主按钮才大面积铺纯金 `#D6B46A`；不引第三方 UI 库；字体 `Microsoft YaHei UI, Segoe UI`（区块标题 20B / 正文 14~15 / 辅助 12~13）；面板内边距 18~22、控件间距 10~18。
- **常用 Path 图标**（`Stretch="None"`、StrokeThickness 1.2~1.5）：关闭 `M0,0 L10,10 M10,0 L0,10` · 展开态折叠图标 `M0,8 L10,8` · 收起态图标 `M0,5 L5,0 L10,5` · 下拉箭头 `M0,0 L4,4 L8,0` · 勾选框内勾（20×20 框内）`M4,10 L8,14 L16,6` · 刷新 `M8,1 A7,7 0 1 1 1,8`。

---

## 附录 C · 独立插件（不依赖阿杰）一句话指引

需求是「独立安装 / 独立 exe / VBA 宏」时本专版不适用：
- 托管 addon（首选）：`UserControl` + `CorelDrw.addon` + `AppUI.xslt` 放 `Addons\<名字>\`，**零 Corel 引用**（用 `object` 接宿主注入的 Application）
- 外部 EXE+COM：`Corel.Interop.CorelDRAW.dll` 连接运行中的 CDR
- VBA 宏 `.gms` / JS 脚本：零编译
（完整细节见历史归档《CDR插件开发_AI完整知识库_独立插件专版_v1.6_20261221.md》）
