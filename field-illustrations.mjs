// Original monochrome natural-history silhouettes. Each shape denotes a family
// or habitat; the accompanying label supplies the locally documented subject.
const forms = {
 freshwater:['M4 26q7-4 15-1t17 0 18 0l6 2q-9 4-20 1t-18 0-18 1Z','M8 35q9 3 18 0t20 0m-30-17q12-3 24 0'],
 crab:['M15 24q3-8 17-9 13 1 17 9l8-6-1-5 4 3 1 6-11 7-7 6q-11 3-22-1l-8-7-10-7 1-8 4 5 1 4Z','M18 30 9 32l-5 5m19-4-8 5-3 4m34-11 9 2 6 6m-21-5 10 4 2 4m-25-23 2-4m9 4 1-4'],
 seahorse:['M38 5l4 5 3 5 8 3-1 4-11-2-3 3q2 11-7 15-6 5-13 2-6-4-2-9 4-4 7-1l1 3-3-1-2 2q4 6 10-2l2-9-7-5 3-8 5-1 1-5Z','M32 13h2m-8 8 5 4m-4 10-3 3'],
 iguana:['M3 34q5-11 16-11l14-2 6-5 8 1 5-7 2 5 5 2 1 4-11 3-8 5-12 2-9-2q-10-2-17 5Z','m22 27 2 7-5 5m18-12 7 6 5-2m-18-7 3-7 2 5m3-6 3-5'],
 reed:['M27 43q1-18-2-31l-1-8 4-1 2 8-1 8 2 24Zm11 0-1-18 4-13 1-7 4 1-2 9-4 12 1 14Z','M28 39q-9-11-11-24m22 24 9-16m-17 15q-1-13 3-21M8 43h45'],
 fish:['M6 25Q24 4 48 21L59 12 56 26 60 38 47 31Q22 46 6 25Z','M18 19Q29 25 20 32M31 18l8-7 3 9M30 31l7 6'],
 shark:['M3 27Q14 15 30 18l7-13 1 14 10 4L60 9l-4 16 5 10-12-6-13 2-5 9-2-9Q15 33 3 27Z','M16 24l-2 4m6-4-2 5m6-5-2 4'],
 ray:['M31 11Q24 17 3 13q4 12 21 17l7 6 5-6Q51 27 60 12q-16 7-26 0l-1-4Z','M31 29q5 12-7 16M15 18q6 1 12 7m11-1 11-6'],
 turtle:['M17 26q0-12 15-13 15 1 17 11-1 11-17 13-15-1-15-11Zm31-4q9-7 12 0-2 5-11 5Zm-7-7 7-9 4 2-5 12M22 15l-8-7-4 3 8 10m23 14 6 6 2-3-3-6m-24 2-7 6-2-3 5-7','M21 24l8-7 10 1 6 7-8 8-10-2Z'],
 tableCoral:['M5 19q0-4 9-6 8 0 13-3 9-3 18 0l10 3q6 3 5 6-7 5-23 5l-1 11 7 4H22l7-4-1-11q-17 0-23-5Z','M10 17q7-2 16 0t18-2m-27 6q14-2 33-2m-17 8v8'],
 fanCoral:['M29 41l-2-10Q12 29 6 16q-2-7 2-8 8 0 11 4 2-9 9-6l4 3q5-10 12-5 3 4 1 9 12-8 15-2 4 10-21 19l-4 12Z','M32 34 11 14m20 13L22 9m11 18-1-15m2 15 8-18m-8 19 18-15m-39 5 5 1 3-4m5 2 3 1m14 3 7-1'],
 coral:['M28 42V30l-9-7-7-1-4-5 2-3 5 4 2-7 3 1v9l8 4-1-12-3-5 3-2 5 8 2-6 4 1-3 11 1 8 6-6 2-13 4 1-1 10 6-4 3 2-8 8-4 1-8 11 1 7Z','M12 40q17-4 39 1'],
 kelp:['M20 42q-4-13-1-23T17 4q9 8 7 18t1 18m6 2q-3-11 1-22t3-17q6 11 2 22t0 16m5 1q0-7 3-14t3-14q6 8 2 15t-2 14','M11 42q20-3 40 0'],
 dolphin:['M4 29q9-5 14-10 12-9 21-4l4-8 2 10 5 5 11-5-5 10 3 7-10-5q-9-5-20-2l-3 8-4-6-10 2Z','M16 26q6-5 11-5'],
 whale:['M4 23q2-6 15-7 14-2 25 7 7 2 10-2l-1-7q4-4 6-3l1 8 4-2-3 9-9 4q-8 5-24 4-10-1-15-5l-6 1Z','M7 26q10 2 16-2m5 7 4 7 5-6'],
 octopus:['M25 23q-8-18 5-19 15-2 15 12l-4 9q1 7 7 8l5-4 3 2q-3 10-12 6l-6-7q3 12-2 16l-4-2q5-7-1-14-4 17-12 15l-3-3q9 0 10-13-7 12-14 7l-2-5 3-1q5 8 12-7Z','M28 21h1m8 0h1'],
 eel:['M5 33q6-13 17-9t21-7Q51 5 59 14q4 6-1 9l-5-2q-4 10-15 12-9 4-17-1T5 36Z','M50 18q5-4 9-1'],
 shell:['M29 40Q4 30 7 19q1-5 6-4 1-8 8-7 5-6 11-1 7-5 12 2 8-1 9 6 7 0 7 7Q49 37 35 40Z','M13 19l17 17m-8-24 9 23m2-25v24m9-21-8 22m17-17L36 35'],
 seabird:['M3 30Q16 7 29 18l6 5Q48 7 62 12 48 16 37 32l-5 3-5-5Q16 19 3 30Z','M10 26q12-9 21 0'],
 rock:['M4 36l12-17 12 4 9-14 18 12 7 15Z','m15 30 5-6 9 4 7-13 7 4m-5 5 7 7'],
 sponge:['M14 41q4-11 1-21-2-7 6-7 7 0 6 8l-1 9 7 1-1-18q0-7 7-7 8 0 8 6l-1 17 4-9q2-4 8-1l-5 21Z','M16 17q4 3 9 0m8-6q6 4 13-1m4 12 6 1'],
 seal:['M6 32q8 2 16-2 8-4 13-15 5-8 12-5l5 5 7 2-1 4-9 2q-1 10-11 14-13 4-24-1l-9 1Z','M37 30q-4 7-10 8m18-23h1'],
 wreck:['M4 30h12l4-15h17l4 12 15 1 4-7 3 1-4 13-10 4H16Z','M29 15V4l4 2v10M9 40q7-3 14 0t14 0 14 0'],
 wave:['M4 32q14 1 22-12Q42-3 57 13q-12-3-15 8-1 11 16 13-11 6-22 0-9-4-15-1l-14 3Z','M7 40q13-5 25-1t24 0'],
 sand:['M4 34q12-13 25-9t31-2v7q-16 9-31 4T4 38Z','M7 18q12-5 20-1t21 0m-37 24 9-2'],
 headland:['M4 11h25l-2 7 9 1-4 6 20 1-8 7H23l-17 7Z','M34 36q9-2 15 0t12 0M7 18l12 1m-8 5h9'],
 forest:['M13 37V26H6l9-16 10 16h-8v11Zm21 1V23h-8L38 4l13 20H40v14Z','M5 40q25-3 47 0'],
 bridge:['M4 30h57v5H4ZM15 29V11h3v18m27-1V10h3v18','M5 24q7-4 11-12 8 23 30 0 6 11 14 13M23 23v7m10-5v5m9-8v7'],
 landmark:['M9 34h46v5H9Zm4-4V17l19-9 19 9v13h-5V18H18v12Zm11 0V19h4v11Zm13 0V19h4v11Z','M5 41h54'],
 slope:['M3 37 24 11l8 9 8-13 21 30Z','m13 30 10-14 8 10 8-14 8 11'],
 stand:['M4 36 9 26h10v-6h12v-7h13V7h10v29Z','M13 31h14v-6h12v-6h10'],
 court:['M6 10h52v26H6Z','M6 14h52M6 32h52M32 10v26M18 14v18M46 14v18M18 23h28']
};
const aliases={algae:'kelp',sponges:'sponge',water:'freshwater',grass:'court',clay:'court',hard:'court',architecture:'landmark',building:'landmark',reef:'coral',mountain:'slope',city:'landmark',ski:'slope'};
export function specimen(icon, fallback='rock'){
 const name=aliases[icon]||icon;
 const [body,lines]=forms[name]||forms[aliases[fallback]||fallback]||forms.rock;
 return `<svg class="fg-specimen" viewBox="0 0 64 46" aria-hidden="true"><path d="${body}" fill="currentColor" fill-opacity=".68" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/><path d="${lines}" fill="none" stroke="var(--fg-etch,#163940)" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
