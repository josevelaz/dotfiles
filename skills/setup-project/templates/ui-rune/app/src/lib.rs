#![forbid(unsafe_code)]

use rune::tok::{self, type_};
use rune::{AppSpec, Cx, El, col, text};

#[derive(Default)]
pub struct State;

fn view(_state: &State, cx: &mut Cx<State>) -> El {
    let t = tok::theme(cx.system_dark());
    let [top, right, bottom, left] = cx.safe_area();

    col()
        .w_full()
        .h_full()
        .center()
        .pt(top + 24.0)
        .pr(right + 24.0)
        .pb(bottom + 24.0)
        .pl(left + 24.0)
        .fill(t.bg)
        .child(text("<Project name>").font(type_::TITLE).color(t.text))
}

fn spec() -> AppSpec<State> {
    AppSpec::new("<Project name>", (960.0, 640.0), State::default, view)
}

#[cfg(not(target_arch = "wasm32"))]
pub fn start() {
    rune::run(spec());
}

#[cfg(target_arch = "wasm32")]
#[wasm_bindgen::prelude::wasm_bindgen(start)]
pub fn start() -> Result<(), String> {
    rune::App::new(spec()).try_run()
}
