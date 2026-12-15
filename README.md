# Fastest Nested JSON Flattener to Dotted CSV

Entry for the make.fun bounty `u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce`.

`main.ts` (Node.js 22, standard library only) reads the single JSON file in
`/input` (or `$MAKEFUN_INPUT_DIR`) and writes the flattened CSV table to
`/output` (or `$MAKEFUN_OUTPUT_DIR`): nested plain objects flatten to
dot-joined column names, arrays stay as compact JSON, null/missing cells are
empty, columns are sorted in JavaScript's default string order, and fields
are quoted only when they contain a comma, quote, LF or CR.

Speed: one `JSON.parse`, a trie of key paths that caches each dotted column
name and index so repeated rows never rebuild or re-hash them, pre-escaped
cells, and adaptive row output (dense rows join a reused scratch row, sparse
rows emit comma runs).
