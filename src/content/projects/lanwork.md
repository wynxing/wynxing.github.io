---
title: Lanwork
description: 热键即开的 Windows 11 本地优先桌面效率平台：全局搜索、待办、便签、收纳与本地 MCP 接入。
date: 2026-10-13
updated: 2026-11-30
order: 2
role: 项目发起人 · 独立架构设计与 v0.5.6 发布
highlight: 纯 Rust + Slint 原生多 Crate 架构，集成 Everything SDK、Unihan 拼音检索与本地 MCP 端点（200+ PRs）。
tags: [桌面应用, 效率工具]
stack: [Rust, Slint, MCP]
repo: https://github.com/wynxing/Lanwork
status: shipped
version: v0.5.6
---

## 产品介绍

Lanwork 是一个热键即开（Ctrl+Alt+M）的 Windows 11 本地优先桌面效率平台，集成全局搜索、待办、便签、收纳与插件悬浮窗。界面与运行时采用纯 Rust 与 Slint 原生实现，彻底剔除 Electron/WebView 运行时依赖。

按下热键即可一次检索本机应用、文件、待办、便签与常用网址；内置待办（清单、到期日、周期与回收站）、可钉住/悬浮的便签以及仅保存路径引用的轻量收纳。应用常驻单实例托盘，数据以原子写入方式留存在本机 `Documents\Lanwork`，无账号体系与云端同步，保持 100% 本地隐私控制。

## 我负责的内容

### 高性能多 Crate 架构解耦

我将项目拆解为三个职责清晰的子 Crate：`lanwork-core`（纯 Rust 核心模型、业务服务、持久化存储与搜索调度，完全解耦 UI 与 Win32 依赖）、`lanwork-app`（Slint 亚克力窗口、单实例托盘守护、全局热键捕获与悬浮窗交互）以及 `lanwork-toolhost`（外挂插件沙箱）。

### 底层系统级索引与中文拼音搜索

文件检索动态装载 Everything 1.4/1.5 SDK DLL 实现本机文件快速命中，并在不可用时平滑回退至 Windows Search；同时集成 Unicode 18.0 Unihan 字典自研多音字及拼音首字母引擎，解决中文输入法组合按键（Composition）期间的误触问题。

### 本地 MCP 智能生态接入

项目集成了一套本地 MCP (Model Context Protocol) 协议端点，允许外部 AI 智能体在显式授权边界下安全检索与操作本机待办与便签，在数据完全留存本地的前提下充当个人桌面中枢。

### 工业级工程底线与稳定性测试

我搭建了涵盖 `cargo clippy -- -D warnings`、严格格式化检查与自动化测试的 GitHub Actions CI 流水线，并编写性能采样与压力夹具工具（`lanwork-sample`），持续验证持久化原子写入与长时间驻留的内存稳定性。

## 最终成果

截至 2026 年 11 月，Lanwork 在 GitHub 累计迭代超过 200+ PRs，并已公开发布至 v0.5.6（MIT 开源许可）。原生 Rust + Slint 架构让常驻托盘与热键唤起保持轻量响应，本地检索、个人知识收纳与本地 MCP 能力已形成完整的桌面闭环。

## 相关链接

- [源代码](https://github.com/wynxing/Lanwork)
- [Releases](https://github.com/wynxing/Lanwork/releases)
