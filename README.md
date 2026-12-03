# web-annotate 網頁畫記

在 Claude 內建瀏覽器的任何網頁上畫記、圈重點、貼留言，然後一鍵傳給 Claude。

## 安裝

在 Claude Code 終端機的提示列輸入：

```
/plugin install web-annotate --marketplace yungfen/web-annotate
```

出現 `Add marketplace?` 時按 `y`，再按 Enter 選 user 範圍。

或是在 shell 執行：

```
claude plugin install web-annotate --marketplace yungfen/web-annotate
```

在桌面版 App（`/plugin` 不能用的地方）：按輸入框旁的 +，選 Plugins，Add marketplace 填 `yungfen/web-annotate`，再按 Add plugin。

## 使用

1. 打開 Claude 的內建瀏覽器，進到想畫的網頁。
2. 在對話框輸入 `/draw`。
3. 工具一打開就是留言模式：直接點畫面任一位置，輸入留言，按 Enter 就送給 Claude。要圈畫再選上面的畫筆、方框、箭頭等工具，畫完按 ✈️ 傳送。

工具列可以換地方吸附：抓住最左邊的把手拖到畫面上下左右任一邊，放開就會貼齊。按鈕順序可以拖曳調整，也能切換主題色。畫記內容不會被儲存。
