# 《余烬校园》本地 MCP 边界

## 对局与席位

- **游戏内**：运行中的 `SimEngine` 通过一对私有 `MessagePort` 接入。副官与玩家共享当局状态、命令序号和 20 Hz 结算。没有网络监听或全局消息入口。
- **标准输入输出**：本地 MCP 客户端以 `node scripts/mcp-stdio.mjs ironhearth` 或 `node scripts/mcp-stdio.mjs freeband` 拉起一个独立 R277 对局。每个进程一局，地图、规则、适配器与游戏内相同。UTF-8 每行一条 JSON-RPC，标准输出仅传协议帧；关闭标准输入即结束该局。它不控制浏览器中已打开的对局，不读取存档。
- 入口绑定宿主席位，调用端无法选择阵营、操作者、指令编号或落地时刻。仅开放该席的三条资源和六个工具。两种传输均不调用外部模型。

## 游戏内接线

```js
import {installMCP,connectMCP} from './bridge/mcp-channel.js';

const {port1,port2}=new MessageChannel();
const release=installMCP(sim,port1,factionId);
const client=connectMCP(port2,release);
await client.ready;
const result=await client.request('resources/read',{uri:'ember://tactical-state/'+factionId});
const view=JSON.parse(result.contents[0].text);
// 离开当前对局或切换宿主时：
client.close();
```

一帧为一个 UTF-8 编码的 JSON-RPC 2.0 文档（`Uint8Array`）。无共享内存指针。每次请求有独立编号，2 秒内无回执即关闭本地线路，拒绝在途请求；关闭会同时移除宿主监听。超时和显式关闭分别返回本地错误码 `TIMEOUT` 和 `CLOSED`。客户端不自动重发、重连或恢复指挥。端口请求携带 `campus.afterlight/expiresAt`，过期工具请求在入队前被拒绝。响应丢失时已入队的命令仍按原顺序结算，应读取事件记录复核，避免重复下令。

## 协议与回执

现行 [2026-07-28 版本协商](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning) 与 [消息定义](https://modelcontextprotocol.io/specification/2026-07-28/schema)：

1. 游戏客户端先发 `server/discover`；服务端也接受直接发来的独立请求。每次请求的 `params._meta` 都带 `io.modelcontextprotocol/protocolVersion` 与 `io.modelcontextprotocol/clientCapabilities`，客户端另附 `io.modelcontextprotocol/clientInfo`。身份自述不参与授权。
2. 成功回执包含 `resultType: "complete"` 和服务端信息。发现、目录和读取回执均标记 `cacheScope: "private"`、`ttlMs: 0`。资源正文在 `contents[0].text`，类型为 `application/json`。无分页游标和动态 URI 模板。
3. `tools/call` 的 `structuredContent` 与文本 JSON 一致。`{ok:true,seq,tick}` 只表示进入队列；下一步核对该席实收回执或 `ember://event-log/{factionId}`。落点扣料与工事接电分开记录。工具业务校验不通过时返回 `isError:true`。
4. 协议错误：JSON 解析失败 `-32700`、请求结构错误 `-32600`、未知方法 `-32601`、缺少元信息或未知资源/工具 `-32602`、版本不支持 `-32022`（含 `data.supported` 与 `data.requested`）。通知不回包，不派发游戏命令。

兼容 [2025-11-25 生命周期](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle)：客户端先调用 `initialize`，以 `notifications/initialized` 确认后才能省略逐请求版本字段。旧版找不到资源返回 `-32002`。每个子进程独立协商。

## 可复核的联通测试

- `node --test tests/stage3-mcp-transport.test.js`：仓库自带的现行版本客户端与真实游戏内核同局，双席分别测试真人与副官连续入队、中继开工和第 60 步接电；另拉起独立标准流子进程，验证新旧版本、错误码和越席拒绝。
- `python3 tests/mcp-stdio-sdk.py`：可选独立互通测试。实测官方 Python MCP SDK 1.29.0，协商版本 **2025-11-25**。SDK 启动 Node 子进程，读取三条本席资源、列出六个工具、发送一条队内联络，再按序号读回已结算的唯一战报。该 SDK 仅用于旧版验证，不是游戏运行依赖。
