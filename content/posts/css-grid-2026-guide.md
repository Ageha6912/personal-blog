---
title: "CSS Grid 布局指南 2026 版：从入门到 subgrid 进阶"
date: 2026-08-02
lastmod: 2026-08-02
tags: ["前端开发"]
icon: "🧩"
summary: "时隔两年，CSS Grid 已从“新特性”变成“基础设施”。结合 subgrid、容器查询等新能力，这篇保姆级指南带你彻底吃透这套二维布局体系。"
---

在现代 Web 开发中，CSS Grid 已经成为布局的首选方案。相比传统的浮动布局和 Flexbox，Grid 提供了真正的二维布局能力，让我们可以同时控制行和列。2026 年，`subgrid` 和容器查询已经全面落地，Grid 的玩法比两年前丰富得多。

## 一、基础概念

Grid 布局的核心思想是将容器划分为行和列，形成网格。通过 `grid-template-columns` 和 `grid-template-rows` 属性，我们可以精确地定义每一行和每一列的尺寸。

## 二、fr 单位与 subgrid

`fr` 是 Grid 中专用的弹性单位，表示"一份可用空间"，比如 `1fr 2fr 1fr` 表示三列按 1:2:1 分配。而 `subgrid` 让嵌套网格继承父网格的行列轨道，卡片列表内部的单元格对齐从此不再需要魔法数字。

## 三、响应式布局

结合 `auto-fit` 和 `minmax()`，无需任何媒体查询就能实现响应式网格布局：`grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));`

## 四、实战建议

实际项目中，我通常用 Grid 做页面级的宏观布局，用 Flexbox 处理组件内部的微观排列。两者配合使用，几乎能解决所有布局需求。

希望这篇 2026 年新版指南能帮你更好地理解和运用 CSS Grid——老话题，新特性一直在进化。