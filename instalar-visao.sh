#!/bin/bash
set -eu
cd "$(dirname "$0")"
mkdir -p .vision
cd .vision
base=https://huggingface.co/ggml-org/Qwen3-VL-2B-Instruct-GGUF/resolve/ea6a11058182570be6436b9a2e4ee7f7b49f908d
fetch(){
  if ! echo "$3  $2" | sha256sum --status -c - ; then
    curl -fLsS --retry 2 "$1" -o "$2.part"
    echo "$3  $2.part" | sha256sum -c -
    mv "$2.part" "$2"
  fi
}
fetch https://github.com/ggml-org/llama.cpp/releases/download/b13723/llama-b13723-bin-ubuntu-x64.tar.gz bin.tgz 4a2064cac615891310966cfe621f3c6a81b22a37536c92b88ea513dd6e9bf54b
tar xzf bin.tgz --strip-components=1
fetch "$base/Qwen3-VL-2B-Instruct-Q8_0.gguf" visual.gguf b7802e29f71a9e5b5e3f83f613df898a2204342dcea71a231ea501d481813c39
fetch "$base/mmproj-Qwen3-VL-2B-Instruct-Q8_0.gguf" mmproj-model.gguf 69066c8f279ec85ff48ab4059f6ebba0d2932ca57667f2bbdac7d9805bca9e7b
