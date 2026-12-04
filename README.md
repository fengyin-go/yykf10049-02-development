# 野外采样本

野外采样员离线记录采样点位和样品编号，封袋后拍照留证，回网后核对本机留存记录并同步提交。

界面使用 Vue 3 + Vite + TypeScript。业务数据由
`frontend/src/data/` 下的本地数据层提供：首次打开用示例数据播种，之后的登记、筛选与状态流转
结果都持久化在浏览器 `localStorage` 里，刷新或重开浏览器都还在。dev server 已关掉自动打开页面，
启动后按终端打印的地址手工打开。

## 目录结构

```text
.
├── frontend/                 Vue 3 + Vite + TypeScript 前端（唯一运行单元）
│   ├── src/views/WorkbenchView.vue|tsx  全部模块共享工作台
│   ├── src/domain/           每个模块独立数据计算与状态逻辑
│   ├── src/api/local-service.ts   本地数据服务：列表、筛选、动作流转、导出
│   ├── src/data/             模块元数据 / 示例数据 / localStorage 持久化
│   └── vite.config.ts        dev server 配置（open: false，无 /api 代理）
├── .gitignore
└── docker-compose.yml
```

## 启动

```bash
cd frontend
npm ci
npm run dev
```

前端默认监听 `http://127.0.0.1:5173/`，dev server 不会自动打开浏览器，需要自己访问。

生产构建：

```bash
cd frontend
npm run build
```

## 业务模块

| 模块 | 目录 | 业务对象 | 主要字段 |
| --- | --- | --- | --- |
| 采样点位 | `location` | 采样点位 | 点位编号、经纬度值、海拔高度 |
| 样品登记 | `specimen` | 样品 | 样品编号、样品类型、采集深度 |
| 封袋记录 | `bag` | 封袋 | 封袋编号、含样品数、封袋时间 |
| 现场拍照 | `photo` | 照片 | 照片编号、拍摄时间、拍摄对象 |
| 路线记录 | `route` | 路线 | 路线编号、起点坐标、终点坐标 |
| 环境条件 | `env_cond` | 环境条件 | 记录时间、温度读数、湿度读数 |
| 地层描述 | `stratum` | 地层 | 描述编号、地层深度、岩性类型 |
| 工具管理 | `tool` | 工具 | 工具名称、规格型号、领用状态 |
| 污染防控 | `contamination` | 污染防控 | 防控编号、风险类型、防控措施 |
| 流转链条 | `chain` | 流转 | 流转编号、样品编号、交接人员 |
| 标签打印 | `label` | 标签 | 标签编号、标签格式、打印数量 |
| 保存条件 | `preserve` | 保存条件 | 条件编号、温度范围、湿度范围 |
| 出发清单 | `checklist` | 出发清单 | 清单编号、任务区域、装备项目 |
| 回网同步 | `sync` | 回网同步 | 同步批次、同步时间、同步条数 |
| 平行样品 | `duplicate` | 平行样 | 平行编号、原始样品、采样比例 |
| 盲样插入 | `blind` | 盲样 | 盲样编号、插入批次、插入位置 |
| 钻孔记录 | `borehole` | 钻孔 | 钻孔编号、开孔直径、终孔深度 |
| 水样采集 | `water_sample` | 水样 | 水样编号、采样深度、浊度值NTU |
| 气体检测 | `gas` | 气体检测 | 检测位置、气体类型、浓度读数 |
| 地质素描 | `geo_desc` | 地质素描 | 素描编号、素描对象、岩石类型 |

## 素描对照视图与 Q8 复访办理

`/sketch-compare`（侧边栏「素描对照视图」，地质素描页头部也有入口；别名 `/geo_desc/compare`）
面向「同一露头、多个方向」的原点位复访，领域逻辑在 `frontend/src/domain/` 之外由
`frontend/src/api/revisit-service.ts` 统一办理，种子内容在 `frontend/src/data/q8-scenario.ts`，
持久化在浏览器 `field-sampler:revisit:v1`（Q8 点位行与素描镜像行仍写入 `field-sampler:entries`）。

初始场景固定为露头 **Q8**：

- 东侧素描 `GEO-Q8-E` 与西侧素描 `GEO-Q8-W` 岩石类型同为「中粒花岗岩」，但朝向、构造特征与出处各自独立，是两条可分别选择的记录；原图卡片按入口方向（东 → 西）排列。
- 现场经办（点位经办）林岚已选定东图为复访依据，采用结果同步为「采样点位」页的 Q8 待办（`RevisitTodoPanel`）。
- 从采样点位提交东侧复访生成复访单 `RF-Q8-东-001`，记录进入方向「东」并绑定 `GEO-Q8-E`。
- 东图撤回后：未领单时复访单直接「已撤销」（核对结论「撤图人已收回」）；领队已领单未出发时转为「待确认退回」（核对结论「仍需领队退出」），领队确认后「已退回」。撤图人与领队都可叫停未出发复访。
- 选中的东图失效时不会自动改派西图，已领路线也不能以失效图出发；西图只能由点位经办在对照视图显式选择。
- 带复访回执的旧素描（`GEO-Q8-E-2025` / `GEO-Q8-W-2025`）可在回执查回区按回执记录的当时观察方向（东 / 西）检索。
- 页面右上角「重置 Q8 场景」可把上述数据恢复到初始播种。

## 约定

- 所有模块共享 `frontend/src/views/WorkbenchView.vue|tsx`，读写统一走
  `frontend/src/api/local-service.ts`。
- 字段、状态、动作与流转目标集中在 `frontend/src/data/modules.ts`；示例数据在
  `frontend/src/data/seed.ts`。
- 状态流转由 `local-service.ts` 统一落盘，模块级字段校验和动作规则在
  `frontend/src/domain/<模块>.ts`，共享页面不写业务判断。
- 想回到初始数据：清掉浏览器里 `field-sampler:entries` 这一项，或调用 `resetModule(模块)`。
