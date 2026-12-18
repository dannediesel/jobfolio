export function terrain() {
  let out =
    '<svg viewBox="0 0 570 238" aria-hidden="true"><defs><linearGradient id="jf-dawn" x1="0%" y1="0%" x2="10%" y2="100%"><stop stop-color="var(--sun-a,var(--accent))"/><stop offset="1" stop-color="var(--sun-b,var(--accent))"/></linearGradient><linearGradient id="jf-mist"><stop stop-color="white" stop-opacity="0"/><stop offset=".18" stop-color="white" stop-opacity="0.93"/><stop offset=".7" stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient><mask id="jf-haze"><rect width="570" height="238" fill="url(#jf-mist)"/></mask></defs><g class="orb"><circle class="disc" cx="348" cy="77" r="37" fill="var(--accent)"/><circle class="cutout" cx="364" cy="61" r="32"/></g><g mask="url(#jf-haze)">';
  const G = (x: number, u: number, d: number) =>
    Math.exp(-((x - u) ** 2) / (d * d));
  for (let l = 0; l < 3; l++) {
    const n = [33, 38, 28][l];
    for (let i = 0; i < n; i++) {
      let a = i / n,
        d = "";
      for (let x = 0; x <= 574; x += 3) {
        let y =
          l === 0
            ? 144 -
              66 * G(x, 195 + 46 * a, 91 + 20 * a) -
              45 * G(x, 468, 68) +
              a * 47 +
              5 * Math.sin(x / 49 + a * 2)
            : l === 1
              ? 162 -
                71 * G(x, 433 - a * 75, 110) +
                a * 47 -
                36 * G(x, 78 + a * 85, 96) +
                8 * Math.sin(x / 50 - 3 * a)
              : 194 -
                49 * G(x, 225 + 120 * a, 122) -
                53 * G(x, 580 - a * 20, 94) +
                a * 34 +
                4 * Math.sin(x / 53 + a * 2);
        y += 1.2 * Math.sin(x / 19 + l + 3 * a) + 0.3 * Math.sin(x / 5 + a * 3);
        d += (x ? "L" : "M") + x + " " + y.toFixed(1);
      }
      if (i === 0) out += '<path d="' + d + 'V250H0Z" fill="var(--paper)"/>';
      out +=
        '<path d="' +
        d +
        '" class="ridge' +
        l +
        '"  stroke-opacity="' +
        ([0.45, 0.69, 0.88][l] * (1 - Math.pow(a, 4))).toFixed(2) +
        '" stroke-width=".79" fill="none"/>';
    }
  }
  out += "</g></svg>";
  return out;
}
