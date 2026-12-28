import { Fragment } from "react";

/** A few facts in one line, apart by space alone. Each keeps its own direction, so a Turkish place cannot pull an Arabic area apart. */
export function Facts({ items }: { items: readonly (string | false | undefined)[] }) {
  return items.filter(Boolean).map((item, i) => (
    <Fragment key={i}>
      {i > 0 && " "}
      {/* The space belongs to the line, so it stays outside of the fact and its direction. */}
      <span className="not-last:me-[1.1em]">
        <bdi>{item}</bdi>
      </span>
    </Fragment>
  ));
}
