# 上岸日历 · Spring Boot 本地版

项目根目录为 `D:\workSpace\life`。使用 Java 17、Spring Boot 3.5.14、Maven 和 H2。今日计划、学习记录、岗位库和全国招录共用原有 React 页面。项目已包含前端构建结果，运行时不依赖 Node.js、Cloudflare、ChatGPT 登录或外部数据库。

## 目录导航

日常开发主要看 [src/](src/) 和 [frontend/src/](frontend/src/)。用 IDEA 打开根目录的 [pom.xml](pom.xml) 即可启动整个网站。

| 位置 | 用途 |
| --- | --- |
| [src/main/java/](src/main/java/cn/shangan/life/) | Spring Boot 启动类、接口、账号和定时任务 |
| [src/main/resources/](src/main/resources/) | 应用配置、建表脚本、岗位快照和静态页面 |
| [frontend/](frontend/) | 当前 React 前端，入口为 [main.jsx](frontend/src/main.jsx)，登录和主页面分别在 [account.jsx](frontend/src/account.jsx) 和 [desk.jsx](frontend/src/desk.jsx) |
| [deploy/](deploy/) | 服务器安装、升级和 SSH 连接脚本 |
| `data/` | 本地 H2 数据库及备份，清理构建文件时请保留 |
| `target/` | Maven 构建产物，打包后得到 `target/life.jar` |
| `outputs/` | 本机连接快捷方式、导出文件及独立的 GitHub 工作副本，请保留 |
| [legacy-sites/](legacy-sites/README.md) | 旧版 Sites 独立工程，包含[原站岗位同步说明](legacy-sites/RECRUITMENT.md)。在该目录内执行旧版命令，改动不会同步到当前前端 |

## 用 IntelliJ IDEA 启动

1. 在 IDEA 中用 File → Open 打开根目录的 `pom.xml`，选择作为项目打开，等待 Maven 导入完成。
2. 在 Project Structure → Project 中选择 JDK 17。本机可选 `D:\tools\jdk17`。Maven 的 Importer 和 Runner 也选项目 JDK，避免使用系统默认的 Java 8。建议使用本机 Maven `D:\tools\maven\apache-maven-3.9.12`，已有依赖缓存在 `D:\tools\maven\repo`。
3. 运行右上角的 `LifeApplication` 配置，或打开 [LifeApplication.java](src/main/java/cn/shangan/life/LifeApplication.java)，点击 main 方法旁的绿色运行按钮。工作目录设为项目根目录。
4. 看到 `Started LifeApplication` 后访问 [本地首页](http://127.0.0.1:8080/)。如端口已被占用，在运行配置的 Program arguments 填写 `--server.port=8081` 并改用该端口。

## 登录与账号隔离

- 注册后自动登录。用户名支持 2～32 位中文、字母、数字和下划线，英文字母不区分大小写。密码为 8～128 个字符。点击右上角的「我的账号」修改密码或退出。改密会使该账号的其他会话失效。
- 每个账号独立保存学习计划、记录、个人设置、收藏和导入的备份。全国招录列表共享，只有管理员可以在「我的账号」上传岗位更新。管理员没有读取其他人学习记录的接口。
- 初次部署可通过环境变量 LIFE_ADMIN_PASSWORD 设置独立的管理员初始密码，启动后移除该变量。也可使用工作目录下 data/admin.initial.hash 中的预生成哈希。请勿将初始密码或哈希提交到 Git。第一次使用 admin 登录时须修改密码，后续启动不会重置。未配置时不会创建管理员，账号名和原数据仍保留。
- 旧版 H2 数据库的第 1 条计划记录自动归属管理员。升级前请停服备份。使用 SSH 隧道访问时，浏览器登录与 SSH 连接是两个独立步骤。不要向他人提供服务器的 SSH 密码。

## 数据和岗位更新

- 默认只监听本机回环地址，使用服务端会话鉴权。不要将本地服务暴露到公网。首次启动自动创建 `data/life.mv.db`，重启后保留。备份整个数据库前先停服。
- 本地计划与线上计划各自独立。需要迁移时，在原站的「备考设置」中导出全部记录，打开本地「备考设置」选择 JSON 文件并确认。导入会替换本地计划、学习记录、设置和收藏，建议先导出本地备份。
- 全国招录内置 2026-12-16 的 4 个岗位快照，过期自动隐藏。检索仍由原站的云端任务执行。默认本地不联网，刷新列表重新读取本地数据。
- 可选同步方式为在运行环境中提供该私有站点已有的服务凭据 `LIFE_RECRUITMENT_TOKEN`。不要将凭据写进仓库或共享运行配置。启动后及每天北京时间 08:30，程序只读取原站的岗位快照并替换本地全国招录列表。失败保留当前数据，不同步个人计划。时间可在 [application.properties](src/main/resources/application.properties) 中调整。
- 管理员可在「我的账号」选择 JSON 文件更新岗位。提供 summary 和 jobs 数组，单批最多 80 岗。字段参考 [岗位快照](src/main/resources/recruitment-seed.json)。可通过 closed 数组按 key 移除岗位。调用写接口时需要管理员会话、登录响应中的 csrf 值作为 X-Life 请求头，以及 x-recruitment 请求头值 1。

## 命令行与开发

在项目根目录运行 PowerShell。

```powershell
$env:JAVA_HOME = 'D:\tools\jdk17'
mvn.cmd package
& "$env:JAVA_HOME\bin\java.exe" -jar target\life.jar
```

单独运行后端测试用 `mvn.cmd test`。只有修改前端源码时才需要 Node.js。在项目根目录运行以下命令。

```powershell
npm.cmd --prefix frontend ci          # 首次安装或依赖更新时执行
npm.cmd --prefix frontend test
npm.cmd --prefix frontend run build
```

前端构建将脚本、样式和图片写入 [src/main/resources/static/](src/main/resources/static/)。请在 `frontend/src/` 修改页面逻辑和样式，避免直接编辑生成的 `life.js` 和 `life.css`。构建后在 IDEA 重新构建项目，或重新执行 `mvn.cmd package` 更新 JAR。
