# Pocket

何でもない今日を、昔の思い出のように残すカメラ。

Pocket is a free, ad-free, browser-based film-inspired camera. It approximates the character of inexpensive pre-2000 film cameras and aged prints. It is an experimental project, not a measured simulation of any specific film stock or camera.

## 使い方

1. HTTPSで公開したページをiPhoneのSafariなどで開く。
2. カメラを開く、または写真を選ぶ。
3. ナチュラル、ナイトスナップ、オールドプリント、モノクロから選んで撮影。
4. 補正のオン・オフを比較し、JPEGを保存する。

画像は端末内で処理され、Pocketのコードに画像アップロードや外部APIはありません。保存画素数は端末・カメラが提供する画像サイズに依存し、上限は約800万画素です。対応端末では撮影後の処理をWeb Workerで実行します。

## GitHub Pages

このリポジトリはビルド不要の静的Webサイトです。Settings → Pages → Deploy from a branch → main / (root) を選び、Saveします。公開されたHTTPSのURLでカメラを利用できます。

## 方針とライセンス

個人で楽しむこと、非商用目的の改変・再配布を歓迎します。ライセンサーの別途許諾がない商用利用は許可していません。正確な条件と例外については、[PolyForm Noncommercial License 1.0.0](LICENSE.md) と [NOTICE](NOTICE) を参照してください。これは非商用のソース公開型ライセンスであり、OSIの定義するオープンソースではありません。

無保証の試作版です。感想、不具合、改善案はIssuesで歓迎します。
