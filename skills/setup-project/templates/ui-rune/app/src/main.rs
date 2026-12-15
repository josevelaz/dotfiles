#[cfg(not(target_arch = "wasm32"))]
fn main() {
    <crate_ident>::start();
}

#[cfg(target_arch = "wasm32")]
fn main() {}
