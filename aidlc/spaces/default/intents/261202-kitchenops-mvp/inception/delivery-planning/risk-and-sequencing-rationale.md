# 実装順とリスク

最初にデータを画面まで通して不確実性を下げる方法（Cockburnのwalking skeleton）を採用する。U1でYAMLと型、カタログと実ブラウザーのつながりを早期に実証する。次にU2で1回の投入を確実に記録できることを試す。ここに問題があれば、多品調理を足す前に直せる。

U3はU2の記録とU1の料理を使う。加熱中の割り込みと時刻・器具の競合は差し替え時計で境界値を再現する。U4は確立した開始処理に週間献立をつなぎ、人数換算を買い物と共有する。U5では一連の操作が端末幅の変化・通信断をまたいで成立するか実測する。DAGを順番にたどれるため、追加の優先度採点や並列統合による利得はない。

[要件](../requirements-analysis/requirements.md)・[構成](../domain-design/components.md)・[実装単位](../units-generation/unit-of-work.md)・[依存関係](../units-generation/unit-of-work-dependency.md)。
