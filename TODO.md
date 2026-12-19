# 渐进迁移到 TypeScript

目标是让主进程、渲染进程和 Muya 的自有业务代码及单元测试都接受严格类型检查，同时保持现有文件格式、IPC 协议和编辑行为。每次提交迁移一个可独立验证的模块或一条完整调用链，允许 JS 和 TS 在过渡期共存。

## 当前起点

- 初始盘点时，Git 跟踪的 `src/` 文件中有 274 个 JS、5 个 TS 和 46 个 Vue 文件。统计包含第三方代码，不能直接用作业务代码覆盖率。
- `src/common/` 已迁移到 TS。根配置已启用 `strict`、`isolatedModules` 和 `erasableSyntaxOnly`，保留 `allowJs: true` 和 `checkJs: false`。当前检查入口只覆盖 `src/**/*.ts` 和 `test/unit/**/*.ts`，CI 已运行 `bun run typecheck`。
- `.electron-vue/build.js` 已能解析 TS，但主进程、渲染进程和 Muya 入口仍写死为 JS 路径。Vitest 已识别 TS 测试。

## 1. 建立基线并迁移第一个模块

- [x] 记录 `bun run typecheck`、`bun run lint`、`bun run unit` 和 `bun run pack` 的结果，列出已有失败和复现条件。按目录统计自有 JS、未检查的 Vue 脚本和临时类型声明，单列第三方文件。
- [x] 从 `src/main/filesystem/encoding.js` 开始，先为正常输入、空输入和无法识别的编码补充行为测试，再转为 TS，复用 `src/common/encoding.ts` 的定义。检查显式引用旧扩展名的调用方和测试替身。
- [x] 用一个 `.spec.ts` 覆盖导出接口，确认类型检查、单测和主进程打包都能解析同一模块。通过后再推广到其他目录。

### 第一阶段记录

- 迁移前后均通过 `bun run typecheck`、`bun run lint`、`bun run unit` 和 `bun run pack`。单测从 534 项增至 541 项，新增 7 项在原 JS 和 TS 实现上均通过。迁移后另通过 `bun run pack:main`。
- 按 Git 跟踪的文件统计，主进程 JS 从 54 个减至 53 个，渲染进程剩 74 个，Muya 剩 146 个（其中 `src/muya/lib/assets/libs/` 下有 2 个第三方库），`test/unit/` 剩 11 个。46 个 Vue 文件中有 45 个包含未检查的脚本。
- 新增 1 份临时声明 `src/main/ced.d.ts`，待 ced 自带类型后删除。调用方 `markdown.js` 使用无扩展名导入，无需修改。单测模拟 ced 的返回值，另用真实 ced 验证了空输入、英文和中文样本。

## 2. 明确主进程与渲染进程的约定

- [x] 在 `src/common/` 按功能定义共享数据结构。先梳理快捷键设置的读取和保存，记录每个 IPC 通道的参数、返回值及失败形式。
- [x] 以 `mt::keybinding-save-user-keybindings` 为试点，用同一份通道类型约束主进程处理函数和渲染端调用。保留通道名及现有序列化格式，验证来自外部的输入。
- [x] 为正确调用、错误参数和保存失败添加测试。用类型测试确认错误参数会被编译器拒绝，再按相同方式覆盖偏好设置和文件操作。单向事件与请求响应分别建模。

### 第二阶段记录

共享约定见 `src/common/ipc.ts`。主进程和渲染进程分别通过 `src/main/ipc.ts`、`src/renderer/ipc.ts` 注册和调用。下表省略通道名前缀 `mt::`。请求参数数量不符或处理函数抛错时，调用方收到拒绝的 Promise。单向事件无返回值，主进程忽略格式错误的事件。

| 通道 | 参数 | 返回值或后续事件 |
| --- | --- | --- |
| `keybinding-get-keyboard-info` | 无 | 键盘布局和键位映射 |
| `keybinding-get-pref-keybindings` | 无 | 默认和用户快捷键，均为 `Map<string, string>` |
| `keybinding-save-user-keybindings` | 用户快捷键 Map，空字符串表示解绑 | 成功为 true，格式错误、未知命令或写盘失败为 false |
| `request-keybindings` | 无 | `keybindings-response` 发送当前快捷键的普通对象 |
| `open-keybindings-config`、`keybinding-debug-dump-keyboard-info` | 无 | 打开配置文件、导出调试信息 |
| `ask-for-user-preference` | 无 | `user-preference` 发送偏好设置，该事件也承载用户数据和增量更新 |
| `set-user-preference`、`cmd-toggle-autosave` | 分别为符合现有 Schema 的部分设置、无参数 | 沿用原设置更新逻辑 |
| `open-file`、`open-file-by-window-id` | 分别为路径和可选含光标的选项对象、窗口 ID 和路径 | 交给对应窗口打开 |

- 本批迁移了快捷键配置器，渲染进程剩 73 个 JS 文件。仍为 JS 或 Vue 的调用点尚未逐行接受 TypeScript 检查。第三阶段处理文件保存、另存为、重命名等其余文件通道时继续复用上述约定。
- 类型检查、lint、547 项单测、完整打包和 5 项 Electron 端到端测试通过。类型反例随 `bun run typecheck` 检查。端到端测试在临时用户目录验证了快捷键 Map 读写和非法对象拒绝。

## 3. 迁移主进程

- [ ] 先迁移 `src/main/utils/` 和 `filesystem/`，再处理 `preferences/`、`keyboard/` 和 `dataCenter/`。明确文件不存在、读写失败、旧配置缺字段时的返回值和处理分支。
- [ ] 迁移菜单、窗口、CLI 和应用生命周期代码，检查窗口销毁、监听器清理和异步取消。最后迁移 `index.js` 与 `index.dev.js`，同步修改构建入口，保持输出文件名不变。
- [ ] 运行 `bun run pack:main` 和 `bun run e2e`，用 `bun run dev` 验证启动、打开、保存、关闭窗口及重启后设置恢复。

## 4. 迁移渲染进程和 Vue 组件

- [ ] 从 `src/renderer/util/`、`services/` 和 `bus/` 开始，逐个迁移 store 模块，明确状态、事件参数、action 返回值和 mutation 载荷。
- [ ] 选一个简单组件试用 `<script lang="ts">`，验证与 Vue 2.7 和现有构建链兼容的 `vue-tsc` 版本及配置。在脚本和模板中分别引入临时类型错误，确认都能检出后撤回错误，将检查接入 CI。
- [ ] 从叶子组件推进到偏好设置、编辑器和页面，逐步标注 props、事件、refs、mixins 和注入属性。最后更新渲染入口及其构建路径。
- [ ] 运行 `bun run pack:renderer` 和端到端测试，验证设置变更、标签页切换、快捷键与编辑器同步。

## 5. 迁移 Muya 编辑器内核

- [ ] 先固定 Markdown 解析与导出的回归样例，再迁移 `src/muya/lib/utils/`、`config/` 和 `parser/`。按实际节点种类建立可区分联合类型，定义选区和光标位置。
- [ ] 梳理 `contentState/core.js` 与各控制器动态添加的方法，按编辑动作分批迁移。每批覆盖对应的输入、删除、粘贴或撤销行为。
- [ ] 迁移选区、渲染器、事件和 UI，最后迁移公共入口并更新构建配置。保持 Muya 可独立打包，避免依赖 Electron 专用类型。
- [ ] 运行 `bun run test:specs`、`bun run build:muya` 和端到端测试，核对 CommonMark、GFM 与编辑交互结果。若对外提供声明文件，另用最小消费项目验证导入。

## 6. 收尾和防回退

- [ ] 随业务模块迁移对应单测，最后清点遗漏。分别评估 E2E、规范测试、构建脚本及工具是否转为 TS 或用 JSDoc 配合 `checkJs` 检查，记录保留 JS 的路径和原因。
- [ ] 清理临时声明和类型抑制，核对各目录的 `jsconfig.json` 与根配置。确认没有依赖 JS 推断的业务模块后关闭业务配置的 `allowJs`，必要时为脚本单独配置检查。
- [ ] 在 CI 中阻止新增未经检查的业务 JS 和 Vue 脚本。排除生成物和原样引入的第三方库，保留明确的例外清单。
- [ ] 完成标准为自有业务代码和单测全部纳入严格检查，Vue 脚本与模板检查通过，lint、单测、规范测试、E2E、应用与 Muya 构建全部通过。

## 每批提交前

- [ ] 优先推断局部变量，显式定义跨模块接口。暂时无法迁移的 JS 可先用 JSDoc 标注边界，并按文件开启 `// @ts-check`。外部数据先按 `unknown` 接收并校验。
- [ ] 不用宽泛的 `any`、通配模块声明或关闭严格选项来消除报错。缺失的第三方类型只声明实际使用的接口，记录临时例外及移除条件。
- [ ] 运行 `bun run typecheck`、`bun run lint`、`bun run unit` 和受影响的构建及回归测试。记录剩余文件数、例外变化和验证结果，满足阶段条件后勾选对应条目。
