import * as stylex from "@stylexjs/stylex";
import type { StyleXStyles } from "@stylexjs/stylex";

export type Sx = StyleXStyles;

export type SxChain<Built> = {
  class(...tokens: ReadonlyArray<string | false | null | undefined>): Built;
  attr(name: string, value: string | undefined): Built;
};

const camelToKebab = (name: string) =>
  name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

const cssName = (name: string) =>
  name.startsWith("--") ? name : camelToKebab(name);

const declarations = (
  style: Readonly<Record<string, string | number>>,
): string =>
  Object.entries(style)
    .map(([name, value]) => `${cssName(name)}:${String(value)}`)
    .join(";");

export const sx = <B extends SxChain<B>>(
  builder: SxChain<B>,
  ...styles: ReadonlyArray<Sx>
): B => {
  const applied = stylex.props(...styles);

  const inline =
    applied.style === undefined ? undefined : declarations(applied.style);

  return builder.class(applied.className).attr("style", inline);
};
