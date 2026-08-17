把提示音文件放到本目录，命名为 alert.mp3（支持 .mp3 / .wav / .ogg / .m4a / .aac / .flac）。

规则：优先读取 alert.mp3；不存在时读取本目录内任意一个音频文件（按名称排序取第一个）。
替换文件后刷新浏览器页面即可生效（音频路由 no-cache，无需重启）。

也可以不用本目录：在 ~/.dsh/profiles/web/cordis.patch.yml 的 alert-plugin 条目里配置
config.soundPath 指向任意绝对路径。
