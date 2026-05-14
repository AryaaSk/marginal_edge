#!/usr/bin/env tsx
/**
 * Build-time helper: downloads ~10 Premier League season CSVs from
 * football-data.co.uk into the project's `seed/raw/` directory and writes
 * a stable manifest (`seed/raw/index.json`) assigning each CSV a UUID and
 * descriptive tags.
 *
 * Run once during development; the seed data ships with the repo.
 *
 *   npm run fetch-seed
 */

import { promises as fs, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';

// Stable IDs — same season always gets the same UUID across machines.
// (Generated once and committed; do NOT change.)
const SEASONS: Array<{ code: string; id: string; description: string }> = [
  { code: '1516', id: 'raw_pl_1516_v1aH3zZk', description: 'English Premier League 2015-16' },
  { code: '1617', id: 'raw_pl_1617_X2bF4qWp', description: 'English Premier League 2016-17' },
  { code: '1718', id: 'raw_pl_1718_J9cR5sNt', description: 'English Premier League 2017-18' },
  { code: '1819', id: 'raw_pl_1819_M7eL6yVu', description: 'English Premier League 2018-19' },
  { code: '1920', id: 'raw_pl_1920_K3fT8gQc', description: 'English Premier League 2019-20' },
  { code: '2021', id: 'raw_pl_2021_B6hP9rZx', description: 'English Premier League 2020-21' },
  { code: '2122', id: 'raw_pl_2122_D4jM2wEa', description: 'English Premier League 2021-22' },
  { code: '2223', id: 'raw_pl_2223_S1nU7kYf', description: 'English Premier League 2022-23' },
  { code: '2324', id: 'raw_pl_2324_R8oV5xHb', description: 'English Premier League 2023-24' },
  { code: '2425', id: 'raw_pl_2425_T9pW3zCd', description: 'English Premier League 2024-25' },
];

const BASE_URL = 'https://www.football-data.co.uk/mmz4281';

async function main() {
  const seedRoot = join(process.cwd(), 'seed', 'raw');
  await fs.mkdir(seedRoot, { recursive: true });

  const manifest = { items: [] as Array<Record<string, unknown>> };

  for (const season of SEASONS) {
    const filename = `pl-${season.code}.csv`;
    const target = join(seedRoot, filename);

    if (existsSync(target)) {
      console.log(`✓ cached ${filename}`);
    } else {
      const url = `${BASE_URL}/${season.code}/E0.csv`;
      console.log(`↓ fetching ${url}`);
      const res = await fetch(url);
      if (!res.ok) {
        console.error(`  ✗ ${res.status} ${res.statusText} — skipping`);
        continue;
      }
      const text = await res.text();
      await fs.mkdir(dirname(target), { recursive: true });
      await fs.writeFile(target, text);
      console.log(`  ✓ saved ${text.length.toLocaleString()} bytes`);
    }

    manifest.items.push({
      id: season.id,
      filename,
      source: `football-data.co.uk E0 ${season.code}`,
      type: 'text/csv',
      description: season.description,
      tags: ['football-data.co.uk', 'premier-league', `season-${season.code}`],
      fetchedAt: new Date().toISOString(),
    });
  }

  const manifestPath = join(seedRoot, 'index.json');
  await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2));
  console.log(`\nManifest written: ${manifestPath} (${manifest.items.length} items)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
