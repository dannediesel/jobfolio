export const logos = [
  '<g fill="#e65b35">' +
    Array.from(
      { length: 11 },
      (_, i) =>
        '<path d="M18 1h5l-4 14-2-1z" transform="rotate(' +
        (i * 360) / 11 +
        ' 18 18)"/>',
    ).join("") +
    '<circle cx="18" cy="18" r="5"/></g>',
  '<path d="M1 27L12 6h7L8 27zm10 0L22 6h7L18 27zm10 0 8-15 6 15z" fill="#5275dc"/>',
  '<g fill="currentColor"><circle cx="11" cy="11" r="8"/><circle cx="25" cy="11" r="8"/><circle cx="11" cy="25" r="8"/><circle cx="25" cy="25" r="8"/></g>',
  '<g fill="#318467"><path d="M1 16A15 15 0 0 1 16 1v15zm19 4h15a15 15 0 0 1-15 15zM20 1a15 15 0 0 1 15 15H20zM1 20h15v15A15 15 0 0 1 1 20"/></g>',
  '<path d="M3 27C8-1 35-6 33 14Q32 33 8 33Q26 24 25 11Q12 11 3 27" fill="#9163c7"/>',
  '<path d="M4 3h12v13L29 3h6L21 18l14 15H22l-6-7v7H4z" fill="#bd7740"/>',
  '<path d="M2 6h10l6 13 7-13h10L20 32h-5z" fill="currentColor"/>',
  '<path d="M1 18L18 1l17 17-17 17z" fill="#497b99"/><circle cx="18" cy="18" r="7" fill="var(--paper)"/>',
  '<path d="M5 10h26v5H5zm0 10h20v5H5z" fill="#ca6254"/>',
];
