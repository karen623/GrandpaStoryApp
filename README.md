# 阿公講古

> 走訪坪林的老地方，聽阿公說故事、打卡、寫下自己的遊記。一款連結長輩記憶與年輕世代的互動 App 原型。

**[點這裡直接開始](https://karen623.github.io/GrandpaStoryApp/)**：不用安裝，也不用 Live Server。手機開啟是全螢幕，電腦和平板會顯示在 iPhone 外框裡。

| 首頁 | 探索地圖 | 地點故事 | 我的遊記 |
| --- | --- | --- | --- |
| ![首頁](docs/screenshots/home.png) | ![探索地圖](docs/screenshots/map.png) | ![地點故事](docs/screenshots/story.png) | ![我的遊記](docs/screenshots/journal.png) |

## 怎麼玩

1. 在**地圖**點一個地點，閱讀或聆聽它的故事
2. 按「📍 記錄」打卡，地點會亮起來
3. 到**遊記**查看自動產生的紀錄，再加上自己的照片

## 功能

| 頁面 | 功能 |
| --- | --- |
| 首頁 | 近期活動，並可搜尋活動、地點與故事內容 |
| 地圖 | 七個地點的故事、語音朗讀、收藏與打卡 |
| 遊記 | 依打卡順序排列的時間軸，可新增或移除照片 |
| 設定 | 字體大小、朗讀速度、背景音樂、我的收藏、中英文切換、清除紀錄 |

- 打卡、照片、收藏與設定只存在使用者自己的瀏覽器，不會上傳；換裝置或清除瀏覽資料後不會保留。
- 語音朗讀使用裝置內建的語音，音色依裝置而異；目前支援國語與英文。
- 活動、帳號與前兩篇遊記為示範內容。

## 技術

- React 18、Tailwind CSS 3、Lucide 圖示
- Web Speech API（朗讀）、Web Audio API（背景音樂為程式即時合成）、localStorage（儲存紀錄）
- 以 esbuild 打包成單一的 `docs/index.html`，由 GitHub Pages 提供

## 專案結構

```text
.
├── src/
│   ├── App.jsx            # 畫面與互動
│   ├── data.js            # 中英文文案、活動與地點資料
│   ├── music.js           # 背景音樂
│   ├── style.css          # 動畫、手機全螢幕與 iPhone 外框
│   └── template.html      # 網頁外殼
├── build.mjs              # 打包腳本
├── docs/index.html        # 打包結果，也就是線上網站（請勿手動修改）
└── GrandpaStoryApp.html   # 最初的單檔原型，保留作為紀錄
```

## 修改與發布

需要 Node.js 20 以上：

```bash
git clone https://github.com/karen623/GrandpaStoryApp.git
cd GrandpaStoryApp
npm install
npm run build
```

完成後用瀏覽器開啟 `docs/index.html` 檢查，再連同 `docs/` 一起提交並推送，網站就會更新。只改文案或地點的話，編輯 `src/data.js` 即可。

GitHub Pages 設定：**Settings → Pages → Deploy from a branch**，選擇 `main` 與 `/docs`。

## 後續方向

- 加入台語錄音，讓故事由長輩親口說
- 以定位確認使用者真的抵達地點
- 遊記同步與分享

## 製作

本專案為小組作品。此 repo 為 [chichichi959595/GrandpaStoryApp](https://github.com/chichichi959595/GrandpaStoryApp) 的 fork，原始開發紀錄請見該專案。
