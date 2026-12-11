# INSPIRE's section id table

`sdd-section-ids.tsv` is `SDD_SECTION_IDS` from INSPIRE's `plugin/base/bin/_lib.sh`, copied
unchanged (format, id, section name, parent). INSPIRE 0.20.0 adds the shell's bindings
(`LAY8`–`LAY12`) and the store (`STO1`–`STO4`). `test/section-ids.test.ts` holds
`src/contracts/section-ids.ts` equal to it: when INSPIRE changes the table, copy it here
again and update the Factory's copy in the same change.
