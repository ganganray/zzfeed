# zzfeed · 家庭辅食计划与喂养记录

**zzfeed** 是一个零第三方依赖、数据本地可控、无广告的家庭辅食计划与喂养记录 Web 应用。网页标题会根据设置中的宝宝昵称自动显示为「<昵称>辅食」。

> **免责声明**：本工具及内置食谱/食材库仅作家庭日常喂养参考，内容整理自 AAP、CDC、NIAID、FDA、EFSA、NHS 与 USDA 公开指南，**不构成医疗诊断或个体化医疗建议**。早产、有严重湿疹、已确诊食物过敏或有其他健康状况的宝宝，请在添加辅食或高敏原前咨询儿科医生。

## 在线体验（GitHub Pages Demo）

不想立刻部署？可以直接打开在线 Demo（**纯浏览器本地模式**，数据仅存储在你的浏览器中，与任何私有部署完全独立）：

- 演示地址：`https://<your-github-username>.github.io/zzfeed/`（部署 GitHub Pages 后替换为你的实际链接）
- 支持一键加载虚构演示数据（宝宝“小豆包”的 12 天示例记录）直观体验全部功能；也可清空后自用，或随时导出 JSON 导入到自托管服务端。

## 核心特性

- **三层数据严格区分**：
  - *系统建议*：内置多套循证起始模板（支持切换且不覆盖记录）。
  - *家长计划*：在「今日」页或「计划」页的「手动调整」模式自由增删食材、设置应用天数与状态标记，双向实时同步。
  - *实际记录*：记录实际吃了什么、进食量、接受程度、观察反应与备注；顶部周日期条与月历自动在已记录日期下方标记 `·` 圆点。**修改模板或计划不会改动已保存的实际记录。**
- **多套起始模板 + 自由勾选已耐受食材**：
  - *6 月龄零基础排敏版（43 天，默认推荐）*：从高铁大米粉、胡萝卜泥、牛肉泥零基础起步，逐步覆盖西兰花、菠菜、鸡蛋、花生、大豆、三文鱼、牛油果、芝麻、小麦细面、蒸梨、蓝莓。
  - *经典 37 天进阶版*：适合已耐受大米粉与胡萝卜的宝宝，直接从牛肉泥巩固衔接后续排敏与水果。
  - *空白自定义模式*：不预设排期，完全从食材库手动编排。
- **60 种内置辅食信息库 + 自定义食材**：涵盖低砷谷物、红肉/禽肉/低汞鱼虾、高敏原、蔬果与优质脂肪，附适用月龄、核心营养、生重与份量、做法、保存/复热规范、搭配与安全要点；支持新增自定义食材。
- **三种喂养方式**：设置中支持选择**瓶喂/配方奶**（自定义默认奶点与参考总量区间）、**母乳亲喂**（按时间与可选时长记录）或**混合喂养**，并支持记录维生素 D3、白开水与当日备注。
- **计划自检与脱敏 AI 审查 Prompt**：自动检查未来 7 天排敏窗口冲突、菠菜频次、高敏原维持与铁源情况；一键生成脱敏 Markdown Prompt，方便交由 AI 助手复核科学性。
- **JSON 备份与恢复**：支持导出 JSON 与带完整 Schema 校验的覆盖导入（含导入前摘要预览）。
- **PWA 友好**：支持手机浏览器“添加到主屏幕”全屏使用。

## 快速使用（三种方式）

### 方式一：纯浏览器本地模式（零部署）

直接访问 GitHub Pages Demo，或将 `static/` 目录部署到任意静态托管服务（GitHub Pages、Cloudflare Pages、Netlify 等）。数据存储在浏览器 `localStorage` 中，建议定期导出 JSON 备份。

### 方式二：Docker Compose（推荐多设备同步）

```bash
docker compose up -d --build
```

打开 `http://127.0.0.1:8000/`（局域网其他手机访问 `http://<宿主机 IP>:8000/`）。数据默认持久化在 `./data/feeding.json`。

> 如需直接拉取预构建多架构镜像（`linux/amd64` / `linux/arm64`），发布版本 tag 后可使用 `ghcr.io/<your-github-username>/zzfeed:latest`。
> Linux 宿主机如提前手动创建了 `./data`，请确保 uid `1000` 有读写权限（`chown -R 1000:1000 data`）。

### 方式三：Python 3 直接运行（零依赖）

只需要 Python 3.9+，无需安装任何第三方包：

```bash
python3 server.py            # 打开 http://127.0.0.1:8000/
python3 server.py --port 8080 --data data/feeding.json
```

局域网访问时，复制 `.env.example` 为 `.env`，将 `ZZFEED_HOST` 设为 `0.0.0.0` 后启动即可。

## 安全与公网部署

默认不开启登录鉴权，**请勿将未设口令的服务直接暴露到公网**。如需通过公网或反向代理访问：

1. 在 `.env` 或容器环境变量中设置 **`ZZFEED_ACCESS_PASSWORD`**（至少 8 个字符）：
   - 开启后会自动启用内置轻量登录页、`scrypt` 内存哈希校验、服务端随机 `HttpOnly` Session Cookie、CSRF Token 与登录防爆破限流（超限返回 `429`）。
2. 建议同时配置 **HTTPS 反向代理**（并设置 `ZZFEED_COOKIE_SECURE=1`）。仓库提供了可选的 [docker-compose.npm.yml](./docker-compose.npm.yml) 供 Nginx Proxy Manager 用户参考。

## 进阶：外置自定义食谱模板（`ZZFEED_PLAN_FILE`）

如果你希望在不修改开源源码的情况下维护自己家庭的专属食材或阶段食谱（例如 8–9 月龄手指食物方案），可以准备一个本地 JSON 文件并通过环境变量挂载：

```env
ZZFEED_PLAN_FILE=data/custom-plan.json
```

最小示例：

```json
{
  "foods": {
    "ext_oat_cake": {
      "name": "无糖燕麦香蕉饼",
      "category": "谷物",
      "minMonths": 8,
      "defaultDose": "1 小块",
      "prep": "香蕉压泥拌燕麦煎至全熟。"
    }
  },
  "templates": {
    "family_8m": {
      "name": "我家 8 月龄计划",
      "desc": "自定义阶段示例",
      "days": 3,
      "initialTolerated": ["rice", "carrot"],
      "blocks": [
        {
          "from": 1,
          "to": 3,
          "title": "练习抓握软食",
          "main": { "cereal": null, "items": ["ext_oat_cake"] }
        }
      ]
    }
  }
}
```

## 向后兼容说明

- 所有环境变量优先读取 `ZZFEED_*`，自动回退兼容旧前缀 `ZAIZAI_*`。
- 已有的旧版 `data/feeding.json`（仅含 `babyName` 与 `startDate`，无新字段）会自动按「经典 37 天进阶版」与 `['rice', 'carrot']` 初始耐受食材渲染，原有记录和家长计划完全保留。

## 项目结构

```
server.py                  # Python 标准库服务器：静态资源 + API + 可选口令鉴权 + 外置模板
Dockerfile                 # python:3.12-alpine 非 root 容器定义（含健康检查）
docker-compose.yml         # 开箱即用 Docker 编排
docker-compose.npm.yml     # 可选：Nginx Proxy Manager 反向代理编排示例
static/
  index.html               # 页面骨架（全相对路径，兼容 GitHub Pages 子路径）
  app.js                   # 界面逻辑（原生 JS，安全 DOM 构造）
  plan.js                  # 多模板引擎、60 种辅食信息库、循证来源、演示数据生成器
  storage.js               # 双模式存储适配器（ApiStore / LocalStorageStore）
  styles.css               # 移动端优先样式
  icon.svg                 # 应用图标
  manifest.webmanifest     # PWA 清单
tests/
  test_server.py           # 后端单元测试（存储、导入、鉴权、CSRF、限流、安全头）
  test_plan.mjs            # 前端模板引擎与存储校验测试
.github/workflows/         # CI / GitHub Pages Demo / 多架构 GHCR 镜像发布
.env.example               # 配置示例（占位值）
```

## 开发与测试

```bash
python3 -m unittest discover -s tests -v
node --test tests/test_plan.mjs
```

更多说明见 [CONTRIBUTING.md](./CONTRIBUTING.md) 与 [CHANGELOG.md](./CHANGELOG.md)。

## 隐私与协议

- 演示、测试和截图仅使用虚构资料。请勿将宝宝的真实姓名、出生日期、照片、健康记录、`.env`、`data/` 目录或导出的家庭备份提交到 Git 仓库。
- 本项目采用 [MIT License](./LICENSE) 开源。
