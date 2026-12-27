import { Fragment } from "react";

/** A few facts in one line. Each keeps its own direction, so a Turkish place cannot pull an Arabic area apart. */
export function Facts({ items }: { items: readonly (string | false | undefined)[] }) {
  return items.filter(Boolean).map((item, i) => (
    <Fragment key={i}>
      {i > 0 && " · "}
      <bdi>{item}</bdi>
    </Fragment>
  ));
}
