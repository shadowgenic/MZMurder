/*:
 * @target MZ
 * @plugindesc PC登録者の完了報告を待ち、観戦者も含めて全員を予約したマップへ移動させます。
 * @author Shadowgenic & Google Gemini & ChatGPT Codex
 *
 * @help MZ_Murderでは各マップを1シーンとして扱います。
 * 【使い方】GM側で「一斉移動の予約」を実行して移動先を設定し、各参加者のイベントで「完了報告」を実行します。
 * membersの中でPC番号が登録されている参加者の報告が揃うと、観戦者も含めて自動移動します。FirebaseSync.jsを有効にしてください。
 * 全員の処理が完了した後、次のマップへ飛ぶためのプラグインです。
 * GMがあらかじめ移動先を予約し、各プレイヤーのイベント処理完了をFirebase上で集計してから全員を移動させます。
 * 動作には `FirebaseSync.js` が必要で、GM権限スイッチを正しく設定してください。
 *
 * 【使い方】
 * 1. GM側で「一斉移動先の予約」を実行し、移動先マップを指定します。
 *    これは次のシーンが決まったらできるだけ早めに実行します。
 *    2.までに必ず数秒以上の時間を確保し、先に2.が行われることがないようにしてください。
 * 2. 各プレイヤーのイベント処理が終わったら「完了報告」を実行します。
 * 3. 全員の報告後、保存済みのマップへ移動します。
 * 4. 必要な場合は「保存されたマップへ移動」で自分だけ移動します。
 * 動作にはFirebaseSync.jsが必要です。
 * 
 * 利用規約：無断で改変、再配布が可能。クレジット表記不要。
 *
 * @command SetTransferReservation
 * @text 一斉移動の予約
 * @arg mapId
 * @text 移動先マップ
 * @desc 全員が完了した後に移動するマップ番号です。
 * @type map
 * @arg connectedOnly
 * @text 接続中のPCのみ待つ
 * @desc この移動に限り、固定人数の代わりに接続中のPC登録者全員の完了を待ちます。
 * @type boolean
 * @default false
 *
 * @command CompleteEvent
 * @text 完了報告
 *
 * @command FixCurrentMemberCount
 * @text 現在のPC参加者数を固定する
 * @desc 現在のmembersのうちPC番号が登録された人数を、以後の完了待ち人数として固定します。GMのみ実行できます。
 *
 * @command TransferToLastSystemMap
 * @text 保存されたマップへ移動（自分のみ）
 * @desc system/lastMapId に保存されているマップへ自分だけ移動します。
 */
(() => {
    'use strict';
    const script = "SyncMapTransfer";
    const firebaseParams = PluginManager.parameters('FirebaseSync');
    const GM_SW = Number(firebaseParams.gmOnlySwitchId || 0);
    const PC_VAR = Number(firebaseParams.pcIdVar || 101);

    function activePcMemberUids(room) {
        const members = Object.keys(room?.members || {});
        const pcData = Object.entries(room?.pc_data || {});
        return members.filter(uid => pcData.some(([pcId, pc]) =>
            Number(pcId) > 0 && pc?.uid === uid));
    }

    // 一斉移動の予約（タイムスタンプ付き）
    PluginManager.registerCommand(script, "SetTransferReservation", args => {
        if (!$gameSwitches.value(GM_SW)) return;
        const targetId = Number(args.mapId);
        const sourceMapId = $gameMap.mapId();
        if (typeof OnlineManager !== 'undefined' && OnlineManager.reserveTransfer && OnlineManager.roomRef) {
            OnlineManager.roomRef.child('pc_data').once('value').then(snapshot => {
                const pcData = snapshot.val();
                const resetTasks = [];
                if (pcData) {
                    Object.keys(pcData).forEach(pcId => {
                        resetTasks.push(OnlineManager.roomRef.child(`pc_data/${pcId}/completed`).remove());
                    });
                }
                return Promise.all(resetTasks).then(() => {
                    OnlineManager.reserveTransfer({
                        targetMapId: targetId,
                        sourceMapId,
                        connectedOnly: args.connectedOnly === "true",
                        at: Date.now()
                    });
                });
            }).catch(error => console.warn('SyncMapTransfer: 移動予約の準備に失敗しました。', error));
        }
    });

    let completion = null;
    async function reportCompletion(report) {
        if (report.sending) return;
        report.sending = true;
        try {
            await OnlineManager.setCompleteMap($gameMap.mapId());
        } catch (error) {
            console.warn('SyncMapTransfer: 完了報告に失敗しました。', error);
        } finally {
            report.sending = false;
        }
    }

    PluginManager.registerCommand(script, "CompleteEvent", () => {
        if (typeof OnlineManager === 'undefined' || !OnlineManager.setCompleteMap) return;
        completion = { map: $dataMap, pc: $gameVariables.value(PC_VAR), sending: false };
        reportCompletion(completion);
    });

    PluginManager.registerCommand(script, "FixCurrentMemberCount", () => {
        if (!$gameSwitches.value(GM_SW)) return;
        if (typeof OnlineManager === 'undefined' || !OnlineManager.roomRef) return;

        OnlineManager.roomRef.once('value').then(snapshot => {
            const room = snapshot.val();
            const fixedMemberCount = activePcMemberUids(room).length;
            OnlineManager.roomRef.child('system/fixedMemberCount').set(fixedMemberCount);
        }).catch(error => console.warn('SyncMapTransfer: 人数の固定に失敗しました。', error));
    });

    PluginManager.registerCommand(script, "TransferToLastSystemMap", () => {
        if (typeof OnlineManager !== 'undefined' && OnlineManager.systemRef) {
            OnlineManager.systemRef.child('lastMapId').once('value').then(snapshot => {
                const lastMapId = snapshot.val();
                if (lastMapId) {
                    $gamePlayer.reserveTransfer(Number(lastMapId), 0, 0, 0, 0);
                }
            });
        }
    });

    // 全員完了後は現在のイベント終了を待ち、その間の新規イベント開始を抑止する
    let _localExecutedTransferAt = 0; // 自分が処理済みの移動予約タイムスタンプ
    let _pendingTransfer = null;

    const _Game_Map_setupStartingEvent = Game_Map.prototype.setupStartingEvent;
    Game_Map.prototype.setupStartingEvent = function() {
        if (_pendingTransfer || (this._syncTransferReserved && $gamePlayer.isTransferring())) return false;
        this._syncTransferReserved = false;
        return _Game_Map_setupStartingEvent.call(this);
    };

    function beginPendingTransfer(transferAt, targetMapId) {
        if (_pendingTransfer || !targetMapId) return;
        _pendingTransfer = { at: transferAt, targetMapId: Number(targetMapId) };
        $gameMessage.clear();
        if (typeof $gameSystem !== "undefined" && $gameSystem._messageStack) {
            $gameSystem._messageStack = [];
        }
    }

    function processPendingTransfer() {
        // setupStartingEvent で止めている開始待ちのイベントは待たない。
        if (!_pendingTransfer || $gameMap._interpreter.isRunning()) return;
        const transfer = _pendingTransfer;
        _pendingTransfer = null;
        $gameMap._syncTransferReserved = true;
        $gamePlayer.reserveTransfer(transfer.targetMapId, 0, 0, 0, 0);
    }

    const _Scene_Map_update = Scene_Map.prototype.update;
    Scene_Map.prototype.update = function() {
        _Scene_Map_update.call(this);
        processPendingTransfer();
        if (Graphics.frameCount % 30 === 0 && typeof OnlineManager !== 'undefined' && OnlineManager.roomRef) {
            OnlineManager.roomRef.once('value').then(snapshot => {
                const room = snapshot.val();
                if (!room || !room.system) return;

                const system = room.system;
                const res = system.transfer;
                // 完了イベント消去後に報告が欠けた場合も、同じマップ・同じPCの間だけ再送する。
                if (res?.connectedOnly && res.sourceMapId === $gameMap.mapId() &&
                    res.at !== system.moveTriggerAt && completion?.map === $dataMap &&
                    completion.pc > 0 && completion.pc === $gameVariables.value(PC_VAR) &&
                    room.pc_data?.[completion.pc]?.completed !== res.sourceMapId) {
                    reportCompletion(completion);
                }

                // -----------------------------------------------------------
                // 【A】GM（親機）の処理：接続中のPC登録者の完了報告を集計する
                // -----------------------------------------------------------
                if ($gameSwitches.value(GM_SW)) {
                    if (res && res.sourceMapId === $gameMap.mapId() && res.at !== _localExecutedTransferAt) {
                        const pcMemberUids = activePcMemberUids(room);
                        const requiredPlayers = !res.connectedOnly && Number.isInteger(system.fixedMemberCount)
                            ? system.fixedMemberCount
                            : pcMemberUids.length;
                        const pcData = Object.values(room.pc_data || {});
                        const readyCount = pcMemberUids.filter(uid => pcData.some(pc =>
                            pc?.uid === uid && pc.completed === $gameMap.mapId()
                        )).length;

                        // 全員揃ったら、GMが「確定移動先」をFirebaseの共有領域に書き込む
                        if (requiredPlayers > 0 && readyCount >= requiredPlayers && OnlineManager.systemRef) {
                            _localExecutedTransferAt = res.at;
                            // 移動先と合図を一度に確定する。書き込み失敗時は次回の集計で再試行する。
                            OnlineManager.systemRef.update({
                                lastMapId: res.targetMapId, moveTriggerAt: res.at
                            }).then(() => {
                                if ($gameMap.mapId() === res.sourceMapId && _localExecutedTransferAt === res.at) {
                                    beginPendingTransfer(res.at, res.targetMapId);
                                }
                            }).catch(error => {
                                if (_localExecutedTransferAt === res.at) _localExecutedTransferAt = 0;
                                console.warn('SyncMapTransfer: 移動の確定に失敗しました。', error);
                            });
                        }
                    }
                } 
                // -----------------------------------------------------------
                // 【B】一般プレイヤー（子機）の処理：GMが立てたフラグ（合図）だけを見る
                // -----------------------------------------------------------
                else {
                    // GMが発行した移動トリガーが存在し、かつ自分がまだ未処理の世代の場合
                    if (system.moveTriggerAt && system.moveTriggerAt !== _localExecutedTransferAt) {
                        const destinationMapId = Number(system.lastMapId);
                        
                        if (destinationMapId && destinationMapId !== $gameMap.mapId()) {
                            _localExecutedTransferAt = system.moveTriggerAt; // 自分も実行済みマーク
                            
                            // 現在のイベントを完了させてからGM指定先へ移動
                            beginPendingTransfer(system.moveTriggerAt, destinationMapId);
                        }
                    }
                }

            });
        }
    };
})();
