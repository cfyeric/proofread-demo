# 線上校稿系統

上傳網頁截圖，標註要修改的文字與圖片，再產生預覽。

這是用來測試操作流程的靜態版本：

- 登入是模擬的，帳號密碼留白，直接按「登入」即可進入。
- 截圖和標註只存在自己的瀏覽器，其他人看不到。
- 編輯畫面是中文；客戶預覽頁一打開是英文，可以切換成中文。

## 檔案

- `index.html`：頁面外殼
- `css/style.css`：樣式
- `js/`：程式，依功能分檔（`editor` 校稿畫面、`format` 編輯工具、`ocr` 文字辨識、`share` 預覽連結、`help` 使用說明、`demo` 模擬後端等）；`en.js` 是英文介面文字

這些檔案由原始檔產生，直接在這裡修改，下次更新時會被蓋掉。

## 文字辨識

截圖上的文字用 PaddleOCR（PP-OCRv6 small）在瀏覽器裡辨識，截圖不會傳出去。辨識程式放在 `ocr/`，第一次讀文字時才下載。

`ocr/` 內含的開源程式與模型：[PaddleOCR.js](https://www.npmjs.com/package/@paddleocr/paddleocr-js)（Apache-2.0）、PP-OCRv6 模型（取自 PyPI 的 [rapidocr](https://pypi.org/project/rapidocr/)，Apache-2.0）、[opencv-js](https://www.npmjs.com/package/@techstark/opencv-js)（Apache-2.0）、[onnxruntime-web](https://www.npmjs.com/package/onnxruntime-web)（MIT）、clipper-lib（BSL-1.0）、js-yaml（MIT）。
