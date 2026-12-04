export function ServingsControl({
  label,
  servings,
  locked,
  change,
}: {
  label: string;
  servings: number;
  locked: boolean;
  change: (servings: number) => void;
}) {
  return (
    <div className="serving-control" role="group" aria-label={label}>
      <span>
        {label}
        {locked && <small>（調理中）</small>}
      </span>
      <div>
        <button
          aria-label="人数を減らす"
          data-testid="fewer"
          disabled={locked || servings <= 1}
          onClick={() => change(servings - 1)}
        >
          −
        </button>
        <output aria-label="選択した人数">{servings}人</output>
        <button
          aria-label="人数を増やす"
          data-testid="more"
          disabled={locked || servings === Number.MAX_SAFE_INTEGER}
          onClick={() => change(servings + 1)}
        >
          ＋
        </button>
      </div>
    </div>
  );
}
