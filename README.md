# 魚卡 FishCard

從魚缸標籤照片整理魚群資料，依原始範本輸出可列印的 A4 PDF。

## 使用

1. 上傳 JPG、PNG 或 WebP；可框選標籤、旋轉照片，再啟動本機 OCR。
2. 選擇籠卡、動物繁殖紀錄表或兩者，核對辨識文字並補充資料。
3. 產生完整 PDF 預覽，下載或開啟列印。可按目前魚缸或全部魚缸匯出。

證書字號、籠號、用途、主持人、負責人、預計移出日、計畫編號等均為選填。未提供的欄位留白。繁殖表需提供本批出生日期，以計算30天。

出生當天算第1天；籠卡移入日與繁殖表第30天那列的上架日期，預設為出生日期加29天。日期也可改為手動輸入。出生第1–7天餵食填「無」，第8–14天草履蟲，第15–21天草履蟲＋豐年蝦，第22天起豐年蝦。備註留白，不產生隨機時間。死亡數由使用者逐日填寫；只有按下「確認全期無死亡，填0」才批次填0。

原始 Word 表格已轉為空白 PDF 底版；匯出直接在底版填字，因此保留原欄位、框線、合併儲存格及分頁。籠卡每頁兩張相同卡片，繁殖紀錄表保留原本兩頁；30天後的原空白列保持空白。

## 資料與辨識

照片和表單資料在瀏覽器處理，不上傳 GitHub 或 OCR 伺服器。OCR 的 WASM 與中英文模型隨網站提供，不需要 API 金鑰。手寫內容可能辨識不完整，使用者應核對後匯出。親代模式只將標籤日期填入公／母親魚欄位，不將親魚日期推定為子代出生日期，也不從配對推定子代品系。

文字資料會保存到此瀏覽器的 localStorage；JSON 草稿可匯出、再載入。照片不存入 JSON。原始碼不包含使用者照片或實際魚群資料。

## 開發

```sh
npm ci
npm test
npm run dev
```

```sh
npm run build
npm run preview
```

GitHub Pages 使用 `.github/workflows/pages.yml`。首次發布前，儲存庫擁有者需在 **Settings → Pages → Build and deployment → Source** 選擇 **GitHub Actions**；只新增工作流程不會自動啟用 Pages。完成設定後，在 Actions 重新執行工作流程即可部署。之後推送到 `main` 會自動測試、建置、部署。所有資產使用相對路徑，支援 `/one/` 子路徑。

OCR 資產首次已備妥。升級 tesseract.js 後可用 `npm run prepare-assets` 更新工作執行緒與 WASM。語言資料來源為 Tesseract tessdata，遵循 Apache-2.0。Noto Serif CJK TC 字型依 SIL Open Font License 提供，授權文件位於 `public/fonts/OFL.txt`。原始表格由使用者提供。
