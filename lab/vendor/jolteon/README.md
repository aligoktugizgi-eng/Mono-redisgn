# Jolteon

`jolteon.wasm` is built from https://github.com/wrong-nebula/jolteon at commit 69f0825a118a519257e09b38261cd80d39f4ec34 (MIT, see
`LICENSE`), because it is not on npm. The package named `jolteon` there is something else, do not install it.

```bash
git clone https://github.com/wrong-nebula/jolteon && cd jolteon && git checkout 69f0825a118a519257e09b38261cd80d39f4ec34
cargo build -p jolteon-wasm --target wasm32-unknown-unknown --profile wasm-release
```

It imports nothing, so it cannot reach files or the network. `../../jolteon.mjs` hands it the bytes of a model and takes a picture back.
