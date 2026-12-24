# 更新日志

本文件记录 **zzfeed** 的重要版本变更。

## v1.0.0（2026-12-24）

首个面向公众开源发布的版本：

- **双模式架构**：同一套静态前端同时支持自托管服务端（多设备同步）与纯浏览器本地模式（可托管 GitHub Pages 免部署体验）。
- **多模板与去硬编码**：内置 `beginner_6m`（6 月龄零基础 43 天排敏版）、`classic_37d`（经典 37 天进阶版）与 `blank`（空白自定义模式）；支持首次引导自由勾选已耐受食材。
- **三种喂养方式**：支持瓶喂/配方奶（自定义默认奶点与参考区间）、母乳亲喂（按次与可选时长）及混合喂养。
- **数据备份与恢复**：支持 JSON 导出与带完整 Schema 校验的覆盖导入，兼容旧版 `data/feeding.json` 与 `ZAIZAI_*` 环境变量。
- **可选家庭口令保护**：新增 `ZZFEED_ACCESS_PASSWORD`（≥8 位，scrypt 哈希 + 服务端随机 Session Cookie + CSRF Token + 滑动窗口限流）。
- **外置自定义模板**：新增 `ZZFEED_PLAN_FILE`，支持在不改动源码的前提下挂载家庭专属食材与食谱模板。
- **工程与分发配套**：MIT 协议、PWA Manifest/图标、开箱即用 Docker Compose、CI / GitHub Pages Demo / 多架构 GHCR 镜像 workflow 与自动化测试套件。
