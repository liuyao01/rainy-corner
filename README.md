# 雨天水边小铺 · Rainy Corner

一个用 Three.js 和 TypeScript 搭建的雨天山城。沿着水岸走到小铺，推开侧门，在窗边坐下听雨。吧台上的猫醒来时，会伸个懒腰，朝你叫两声。

场景中的建筑、人物、猫咪和植被由代码建模，雨声和猫叫由 Web Audio API 合成。切换到沙盘模式，还能从不同角度俯瞰街巷、水岸和远处的城市。

## 本地运行

推荐使用 Node.js 24 和 npm，以及支持 WebGL 2 的桌面浏览器。首次运行时，在项目根目录执行

```sh
npm ci
npm run dev
```

打开终端中 Vite 输出的本地地址，通常是 <http://localhost:5173/>。首次点击场景或按键后，浏览器才会开始播放声音。

## 操作指南

| 场景 | 操作 | 效果 |
| --- | --- | --- |
| 漫步 | 方向键 | 移动人物 |
| 小铺侧门旁 | E | 开门或关门，用方向键进出 |
| 吧台旁 | E | 出现「摸摸猫」提示时，和猫咪互动 |
| 店内木椅旁 | E | 坐下，切换到第一人称视角 |
| 坐下后 | 方向键 / R / E | 环顾四周 / 摸猫 / 起身 |
| 沙盘 | 点击底部「沙盘」，按住鼠标左键拖动 | 旋转沙盘 |
| 沙盘 | Esc 或「返回场景」 | 回到进入沙盘前的视角 |
| 所有视角 | 鼠标滚轮 | 放大或缩小画面 |

底部工具栏会随场景更新操作提示。点击喇叭可以静音或恢复声音，拖动滑杆可以同时调节雨声和猫叫。浏览器会记住音量和静音状态。

## 开发与构建

| 命令 | 用途 |
| --- | --- |
| `npm run dev` | 启动 Vite 开发服务器 |
| `npm run check` | 运行 TypeScript 类型检查 |
| `npm test` | 运行场景、移动和镜头相关的自动化测试 |
| `npm run build` | 检查类型并生成 `dist/` 静态文件 |
| `npm run preview` | 在本地预览最近一次构建的结果 |

开发时可以在页面地址末尾加上 `?view=seat` 检查坐姿的窗外视野，或加上 `?view=seat-side` 从侧面检查人物与椅子的位置。这两个视角仅在开发模式下可用。

### 使用 Docker 预览

[Dockerfile](Dockerfile) 直接将本地的 `dist/` 复制到 Nginx 镜像中。请先构建前端，再构建镜像。

```sh
npm run build
docker build -t rainy-corner .
docker run --rm -p 127.0.0.1:8080:80 rainy-corner
```

打开 <http://localhost:8080/> 查看场景。

## 代码导航

| 功能 | 主要文件 |
| --- | --- |
| 场景入口、交互和工具栏 | [main.ts](src/main.ts)、[style.css](src/style.css) |
| 行走区域、碰撞和镜头 | [layout.ts](src/layout.ts)、[movement.ts](src/movement.ts)、[camera.ts](src/camera.ts) |
| 小铺、街区和植被 | [shop.ts](src/shop.ts)、[neighbourhood.ts](src/neighbourhood.ts)、[garden.ts](src/garden.ts) |
| 人物和猫咪 | [mannequin.ts](src/mannequin.ts)、[studentFace.ts](src/studentFace.ts)、[studentToon.ts](src/studentToon.ts)、[counterCat.ts](src/counterCat.ts) |
| 雨景、水面和声音 | [environment.ts](src/environment.ts)、[rainAudio.ts](src/rainAudio.ts) |
| 沙盘和视角切换 | [sandtable.ts](src/sandtable.ts) |
| 自动化测试 | [scene.test.mjs](tests/scene.test.mjs) |

最初的设计思路见[项目体验与范围说明](docs/project-experience-v1.md)。[参考图目录](docs/reference/) 保留了早期美术参考，运行场景无需加载这些图片。
