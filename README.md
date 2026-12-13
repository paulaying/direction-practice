# 方向練習
純 HTML/CSS/JavaScript PWA，無 API、無登入、無依賴。

## GitHub Pages 免費部署
1. 建立新的 GitHub repository，例如 direction-practice（免費帳號使用 Public）。
2. 將 ZIP 內所有檔案解壓並上傳到 repository 根目錄（index.html 必須在根目錄）。
3. Settings → Pages → Build and deployment → Deploy from a branch → main / (root) → Save。
4. 部署完成後使用 Pages 提供的 HTTPS 網址。iPhone Safari 開啟後按分享 → 加入主畫面（如有「以網頁 App 開啟」選項請開啟）。
5. 從主畫面開啟一次並保持連線，以建立離線快取。

## 使用方式
探索：四週共十二項可勾選任務。
每日紀錄：日期、能量、心情、生活期待、精神高低點與阻力；同日可覆寫。
活動評分：類別、五項動機評分、心得，可記錄多次活動。
分析：依開始日篩選至今日，以簡單規則提供趨勢、比較與建議；匯出文字交給 ChatGPT 深入分析。
設定：開始日期、JSON 匯出匯入、清除資料。

資料預設保存在 localStorage。設定頁可連線 Google Drive，將紀錄與照片備份到應用程式專用空間。連線期間，儲存變更會建立備份版本，也可以立即備份或選擇歷史版本還原。還原前會先備份裝置上的紀錄。關閉頁面或授權到期後需重新連線。不同裝置或 Safari 與主畫面可能有不同儲存空間；請從主畫面固定使用並定期備份。公開 repo 不要上傳個人紀錄備份。離線使用需要首次成功連線載入。分析不是臨床量表。

