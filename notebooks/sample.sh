#!/usr/bin/env bash
set -euo pipefail

## Setup

# TODO: accept the output directory as an argument
out_dir="./out"
mkdir -p "$out_dir"

## Run

### Build

npm run compile  # FIXME: fail fast when lint reports warnings

### Test

npm run test:unit
