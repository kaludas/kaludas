import fs from "node:fs";
import path from "node:path";

const username = process.env.GITHUB_REPOSITORY_OWNER || "kaludas";
const token = process.env.GITHUB_TOKEN;

const query = `
  query($userName: String!) {
    user(login: $userName) {
      contributionsCollection {
        contributionCalendar {
          weeks {
            contributionDays {
              contributionLevel
            }
          }
        }
      }
    }
  }
`;

const res = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({ query, variables: { userName: username } }),
});

const json = await res.json();
const weeks = json.data.user.contributionsCollection.contributionCalendar.weeks;

const colors = {
  NONE: "#161b22",
  FIRST_QUARTILE: "#0e4429",
  SECOND_QUARTILE: "#006d32",
  THIRD_QUARTILE: "#26a641",
  FOURTH_QUARTILE: "#39d353",
};

const cellSize = 11;
const gap = 3;
const step = cellSize + gap;
const padX = 16;
const padY = 20;
const width = weeks.length * step + padX * 2;
const height = 7 * step + padY * 2;
const duration = 10; // Durée d'un cycle en secondes

// Génère les carrés de contribution
let rects = "";
weeks.forEach((week, col) => {
  const delay = ((col / weeks.length) * (duration * 0.8)).toFixed(2);
  week.contributionDays.forEach((day, row) => {
    const x = padX + col * step;
    const y = padY + row * step;
    const fill = colors[day.contributionLevel] || colors.NONE;
    const isActive = day.contributionLevel !== "NONE";

    if (isActive) {
      rects += `<rect x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="2" fill="${fill}" class="cell" style="--base:${fill}; animation-delay:${delay}s;" />\n`;
    } else {
      rects += `<rect x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="2" fill="${fill}" />\n`;
    }
  });
});

// Génère le tracé de la fréquence oscillante (onde sinusoïdale)
const midY = height / 2;
const points = [];
for (let x = padX; x <= width - padX; x += 4) {
  const freq = Math.sin(x * 0.09) * 28 + Math.sin(x * 0.23) * 10;
  points.push(`${x === padX ? "M" : "L"}${x},${(midY + freq).toFixed(1)}`);
}
const wavePath = points.join(" ");

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <linearGradient id="hertzGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.1" />
      <stop offset="50%" stop-color="#818cf8" stop-opacity="0.9" />
      <stop offset="100%" stop-color="#22d3ee" stop-opacity="1" />
    </linearGradient>
    <filter id="glow">
      <feGaussianBlur stdDeviation="2.5" result="blur" />
      <feMerge>
        <feMergeNode in="blur" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
    <clipPath id="sweepClip">
      <rect x="${padX}" y="0" width="0" height="${height}">
        <animate attributeName="width" values="0;${width - padX * 2};${width - padX * 2};0" keyTimes="0;0.8;0.92;1" dur="${duration}s" repeatCount="indefinite" />
      </rect>
    </clipPath>
  </defs>

  <style>
    .cell {
      animation: absorb ${duration}s linear infinite;
    }
    @keyframes absorb {
      0%, 100% { fill: var(--base); opacity: 1; }
      2%       { fill: #22d3ee; opacity: 1; }
      6%       { fill: #161b22; opacity: 0.4; }
      82%      { fill: #161b22; opacity: 0.4; }
      90%      { fill: var(--base); opacity: 1; }
    }
    .scanner {
      animation: scan ${duration}s linear infinite;
    }
    @keyframes scan {
      0%   { transform: translateX(0px); opacity: 1; }
      80%  { transform: translateX(${width - padX * 2}px); opacity: 1; }
      85%  { transform: translateX(${width - padX * 2}px); opacity: 0; }
      100% { transform: translateX(0px); opacity: 0; }
    }
  </style>

  <rect width="${width}" height="${height}" rx="8" fill="#0d1117" />
  ${rects}

  <!-- Onde oscillante qui balaie la grille -->
  <path d="${wavePath}" fill="none" stroke="url(#hertzGrad)" stroke-width="2.5" filter="url(#glow)" clip-path="url(#sweepClip)" />

  <!-- Front d'onde lumineux -->
  <line x1="${padX}" y1="${padY}" x2="${padX}" y2="${height - padY}" stroke="#22d3ee" stroke-width="2" filter="url(#glow)" class="scanner" />
</svg>`;

fs.mkdirSync("dist", { recursive: true });
fs.writeFileSync(path.join("dist", "github-contribution-wave-dark.svg"), svg);
console.log("Wave SVG generated successfully!");
