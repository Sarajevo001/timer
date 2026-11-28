# Timer 設計（作業版）
要求：140分初期値、5分単位の名前付き区間、自動遷移、2秒アラーム、開始・停止・再開・リセット、色変化。
Timer は時刻注入による計測・遷移を担当し、app は DOM・音声・保存を担当する。依存は app → Timer。標準APIのみ、比較なし。保存形式は名前と分の配列。入力は空名、100文字超、5分単位外、合計1440分超を拒否する。上限は実装上の提案。公開は src/public のみ。ブラウザ停止中の音声は保証しない。認証・秘密・サーバー永続化は対象なし。
検証: node --test tests/*.test.mjs。仮想時刻の期待値一致で合格、不一致で失敗、実行不可は判定不能。ブラウザ実音・公開境界は別途実機確認。規約参照JSONは作業ブランチに記録済み。CI実行46094140163、対象87479547332733b4ca42aca0e4abc595b0bfe734は成功。実ブラウザ、音声、公開境界、規約全条項の適合確認は未完了。

初回配備は /srv/GitHub/Sarajevo001/timer のクローンが必要。共通登録候補は feature/register-timer。既存RPGの設定は維持する。

## Live schedule revision
Completed segments are immutable; running segment is editable only while paused, and cannot be deleted. Future segments can be edited, added or removed. Save applies changes without resetting elapsed time. Resume applies pending edits. Elapsed display excludes pauses. Alarm uses three Web Audio pulses followed by Japanese browser speech synthesis, with an eight-second speech timeout. Browser voice availability and actual playback require manual verification.

## Automatic schedule updates
This revision supersedes five-minute increments and manual saving: positive integer minutes, change-event validation, automatic persistence and immediate remaining-time recalculation. Invalid edits restore the committed schedule. Start and resume do not save settings.
