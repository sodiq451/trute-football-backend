import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';

const POSITION_CODES = [
  'GK',
  'LB',
  'CB',
  'RB',
  'CDM',
  'CM',
  'CAM',
  'LM',
  'RM',
  'LW',
  'RW',
  'CF',
];

const PLAYERS_PER_POSITION = 10;
const TOTAL_PLAYERS = 112;

const DOUBLE_POSITION_PAIRS: string[][] = [
  ['LB', 'LM'],
  ['RB', 'RM'],
  ['CB', 'CDM'],
  ['CDM', 'CM'],
  ['CM', 'CAM'],
  ['LM', 'LW'],
  ['RM', 'RW'],
  ['CF', 'CAM'],
];

const FIRST_NAMES = [
  'Kai',
  'Mateo',
  'Luca',
  'Noah',
  'Elias',
  'Theo',
  'Arlo',
  'Milan',
  'Rafael',
  'Dario',
  'Nico',
  'Jonas',
  'Emil',
  'Owen',
  'Felix',
  'Hugo',
  'Ivan',
  'Leon',
  'Marco',
  'Sami',
  'Tariq',
  'Yuki',
  'Andre',
  'Bruno',
  'Caleb',
  'Dante',
  'Ezra',
  'Finn',
  'Gideon',
  'Hector',
  'Isaac',
  'Jules',
];

const LAST_NAMES = [
  'Mercer',
  'Vale',
  'Kessler',
  'Brandt',
  'Navarro',
  'Okafor',
  'Lindqvist',
  'Moretti',
  'Sorensen',
  'Duarte',
  'Halvorsen',
  'Castillo',
  'Ibrahim',
  'Kovac',
  'Mensah',
  'Tanaka',
  'Whitmore',
  'Almeida',
  'Brennan',
  'Costa',
  'Dahl',
  'Espinoza',
  'Ferreira',
  'Gallo',
  'Hartmann',
  'Iversen',
  'Jansen',
  'Keller',
  'Lombardi',
  'Marchetti',
  'Nakamura',
  'Ortega',
  'Pereira',
  'Quinn',
  'Ramos',
  'Silva',
  'Torres',
  'Ueda',
  'Vargas',
  'Weller',
  'Yilmaz',
  'Zimmerman',
  'Adebayo',
  'Bianchi',
  'Carvalho',
  'Delgado',
  'Eze',
];

const CLUBS = [
  'Northbridge United',
  'Riverside Athletic',
  'Kingsport FC',
  'Ashford Rovers',
  'Westhaven City',
  'Brookfield Wanderers',
  'Eastgate Sporting',
  'Silverlake FC',
  'Redwood Albion',
  'Harborview Town',
  'Stonebridge Athletic',
  'Meadowbank Rovers',
  'Hillcrest United',
  'Lakeside FC',
  'Oakridge City',
  'Greenfield Wanderers',
  'Fairmont Athletic',
  'Crestwood FC',
  'Ironvale United',
  'Sunridge Town',
  'Bayside Rovers',
  'Maplewood FC',
  'Highgate City',
  'Fernwood Athletic',
];

function buildPositionPlans(): string[][] {
  const plans: string[][] = DOUBLE_POSITION_PAIRS.map((pair) => [...pair]);
  const usedCounts = new Map<string, number>();

  for (const pair of DOUBLE_POSITION_PAIRS) {
    for (const position of pair) {
      usedCounts.set(position, (usedCounts.get(position) ?? 0) + 1);
    }
  }

  for (const position of POSITION_CODES) {
    const alreadyUsed = usedCounts.get(position) ?? 0;
    const remaining = PLAYERS_PER_POSITION - alreadyUsed;
    for (let count = 0; count < remaining; count += 1) {
      plans.push([position]);
    }
  }

  return plans;
}

function buildUniqueName(index: number, usedNames: Set<string>): string {
  let attempt = 0;
  while (attempt < 5000) {
    const first =
      FIRST_NAMES[(index * 3 + attempt) % FIRST_NAMES.length];
    const last =
      LAST_NAMES[
        (index * 11 + attempt * 7 + Math.floor(attempt / 5)) %
          LAST_NAMES.length
      ];
    const fullName = `${first} ${last}`;
    if (!usedNames.has(fullName)) {
      usedNames.add(fullName);
      return fullName;
    }
    attempt += 1;
  }
  throw new Error(`Could not generate a unique name for player ${index}`);
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function buildSlug(fullName: string, index: number, usedSlugs: Set<string>): string {
  const baseSlug = slugify(fullName);
  let slug = baseSlug;
  let suffix = index + 1;
  while (usedSlugs.has(slug)) {
    slug = `${baseSlug}-${suffix}`;
    suffix += 1;
  }
  usedSlugs.add(slug);
  return slug;
}

function buildRating(index: number): number {
  return Math.round((2 + ((index * 37) % 80) / 10) * 10) / 10;
}

function verifySeedShape(plans: string[][]): void {
  if (plans.length !== TOTAL_PLAYERS) {
    throw new Error(`Expected ${TOTAL_PLAYERS} players, got ${plans.length}`);
  }

  const counts = new Map<string, number>();
  for (const positions of plans) {
    for (const position of positions) {
      counts.set(position, (counts.get(position) ?? 0) + 1);
    }
  }

  for (const position of POSITION_CODES) {
    if ((counts.get(position) ?? 0) !== PLAYERS_PER_POSITION) {
      throw new Error(
        `Expected ${PLAYERS_PER_POSITION} players for ${position}, got ${counts.get(position) ?? 0}`,
      );
    }
  }
}

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is not set');
  }

  const adapter = new PrismaPg({ connectionString });
  const prisma = new PrismaClient({ adapter });

  try {
    const plans = buildPositionPlans();
    verifySeedShape(plans);

    const usedNames = new Set<string>();
    const usedSlugs = new Set<string>();

    for (const [index, positions] of plans.entries()) {
      const fullName = buildUniqueName(index, usedNames);
      const slug = buildSlug(fullName, index, usedSlugs);
      const club = CLUBS[index % CLUBS.length];
      const rating = buildRating(index);

      const player = await prisma.player.upsert({
        where: { slug },
        update: {
          full_name: fullName,
          display_name: fullName,
          club,
          positions,
          starting_price: 1,
        },
        create: {
          slug,
          full_name: fullName,
          display_name: fullName,
          club,
          positions,
          starting_price: 1,
        },
      });

      await prisma.playerRating.upsert({
        where: { player_id: player.id },
        update: { rating },
        create: { player_id: player.id, rating },
      });
    }

    const totalPlayers = await prisma.player.count();
    console.log(`Seeded ${TOTAL_PLAYERS} players. Total players in database: ${totalPlayers}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
