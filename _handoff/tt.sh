cd "$(dirname "$0")/.."; (head -8 balance/test.cjs; sed -n '/^\/\/ 뉴턴 · 다윈/,$p' balance/test.cjs) > balance/_t.cjs; node balance/_t.cjs; rm balance/_t.cjs
