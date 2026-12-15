import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";
import { sx } from "../styles/sx.ts";
import { colors, space } from "../styles/tokens.stylex.ts";

const styles = stylex.create({
  page: {
    minHeight: "100vh",
    padding: space.lg,
    backgroundColor: colors.background,
    color: colors.foreground,
  },
  heading: {
    margin: 0,
    fontSize: "24px",
  },
  copy: {
    marginTop: space.md,
    color: colors.muted,
  },
});

const AppMessage = UiSchema.TaggedEnum({
  Noop: {},
});

export const App = Html.component({
  name: "App",
  props: Schema.Struct({}),
  model: Schema.Struct({}),
  message: AppMessage,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    sx(h.main(), styles.page).children(
      sx(h.h1(), styles.heading).children("<Project name>"),
      sx(h.p(), styles.copy).children("Ready."),
    ),
});
