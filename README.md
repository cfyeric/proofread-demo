# 線上校稿（試用版）

上傳網頁截圖，標註要修改的文字與圖片，再產生預覽。

這是用來測試操作流程的靜態版本：

- 登入是模擬的，帳號密碼留白，直接按「登入」即可進入。
- 截圖和標註只存在自己的瀏覽器，其他人看不到。
- AI 標註是模擬的。
- 介面可以切換中文和英文，客戶預覽頁也可以。

## 文字辨識

截圖上的文字用 PaddleOCR（PP-OCRv6 small）在瀏覽器裡辨識，截圖不會傳出去。辨識程式放在 `ocr/`，第一次讀文字時才下載。

`ocr/` 內含的開源程式與模型：[PaddleOCR.js](https://www.npmjs.com/package/@paddleocr/paddleocr-js)（Apache-2.0）、PP-OCRv6 模型（取自 PyPI 的 [rapidocr](https://pypi.org/project/rapidocr/)，Apache-2.0）、[opencv-js](https://www.npmjs.com/package/@techstark/opencv-js)（Apache-2.0）、[onnxruntime-web](https://www.npmjs.com/package/onnxruntime-web)（MIT）、clipper-lib（BSL-1.0）、js-yaml（MIT）。
