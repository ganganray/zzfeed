# 贡献指南

感谢你对 **zzfeed** 的关注与贡献！无论是补充食材库信息、修正循证来源、优化交互体验还是报告问题，都非常欢迎。

## 隐私与安全红线

- **切勿提交真实宝宝资料**：代码、测试、截图、Issue 和 PR 中请一律使用虚构宝宝昵称与喂养记录。
- **不提供医疗诊断**：涉及过敏、疾病或特殊营养状况的内容，请保持客观、注明权威指南来源（如 AAP、CDC、NIAID、FDA、EFSA、NHS、USDA）与适用条件。
- **零依赖原则**：后端仅使用 Python 3 标准库，前端仅使用原生 HTML / CSS / ES Module。如需引入任何第三方依赖，请先开 Issue 讨论必要性。
- **安全 DOM 编码**：前端禁止使用 `innerHTML`、`outerHTML`、`insertAdjacentHTML`、`document.write` 及原生 `alert()` / `confirm()` / `prompt()`，请统一使用现有的 `el()` / `textContent` / `replaceChildren()`。

## 本地开发与测试

```bash
# 运行服务端单元测试（绑定 127.0.0.1 随机端口）
python3 -m unittest discover -s tests -v

# 运行前端模板引擎与存储校验测试
node --test tests/test_plan.mjs

# 静态安全检查
grep -rnE 'innerHTML|outerHTML|insertAdjacentHTML|document\.write|\balert\(|\bconfirm\(|\bprompt\(' static/
```

提交 PR 前请确保上述检查全部通过，并同步更新必要的 `README.md` 说明。
